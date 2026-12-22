// Manage family/doctor invites and return only the sections the patient has shared.
const crypto = require("crypto");
const mongoose = require("mongoose");
const Invite = require("../models/Invite");
const Sharing = require("../models/SharingPreference");
const Profile = require("../models/PregnancyProfile");
const CareMessage = require("../models/CareMessage");
const { getSharedData } = require("../services/sharing.service");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Invite codes are random for the user; only their SHA-256 hash goes in MongoDB.
function hashInviteCode(code) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

// Read both audiences separately. Old saved fields are treated as family choices only.
function normalizedChoices(saved, audience) {
  const nested = saved[audience] || {};
  const legacy = audience === "family";
  return {
    pregnancy: typeof nested.pregnancy === "boolean" ? nested.pregnancy : (legacy && saved.pregnancy === true),
    medicines: typeof nested.medicines === "boolean" ? nested.medicines : (legacy && saved.medicines === true),
    symptoms: typeof nested.symptoms === "boolean" ? nested.symptoms : (legacy && saved.symptoms === true),
    contacts: typeof nested.contacts === "boolean" ? nested.contacts : (legacy && saved.contacts === true)
  };
}

exports.preferencesGet = asyncHandler(async (req, res) => {
  const saved = await Sharing.findOne({ patient: req.user.id }).lean() || {};
  const family = normalizedChoices(saved, "family");
  const doctor = normalizedChoices(saved, "doctor");
  res.json({
    family: { ...family, week: family.pregnancy, medicine: family.medicines, doctor: family.contacts },
    doctor: { ...doctor, week: doctor.pregnancy, medicine: doctor.medicines, doctor: doctor.contacts }
  });
});

// Save one audience's switches without changing the other audience's choices.
exports.preferencesSave = asyncHandler(async (req, res) => {
  const audience = req.body.audience;
  if (!["family", "doctor"].includes(audience)) throw new AppError("Choose family or doctor sharing settings.", 400);
  const aliases = { week: "pregnancy", medicine: "medicines", doctor: "contacts" };
  const fields = ["pregnancy", "medicines", "symptoms", "contacts", ...Object.keys(aliases)];
  const changes = {};
  for (const field of fields) {
    if (req.body[field] === undefined) continue;
    if (typeof req.body[field] !== "boolean") throw new AppError(`The ${field} sharing permission must be true or false.`, 400);
    changes[`${audience}.${aliases[field] || field}`] = req.body[field];
  }
  if (!Object.keys(changes).length) throw new AppError("No sharing choices were provided.", 400);

  const saved = await Sharing.findOneAndUpdate(
    { patient: req.user.id },
    { $set: changes, $setOnInsert: { patient: req.user.id } },
    { upsert: true, returnDocument: "after", runValidators: true }
  ).lean();
  res.json({ saved: true, audience, preferences: normalizedChoices(saved, audience) });
});

// Create a short-lived code for one family member or doctor.
exports.createInvite = (kind) => asyncHandler(async (req, res) => {
  const code = crypto.randomBytes(8).toString("hex").toUpperCase();

  // Replace any unused code of the same type; only its hash is stored in MongoDB.
  await Invite.deleteMany({ patient: req.user.id, kind, redeemedBy: null });
  await Invite.create({
    codeHash: hashInviteCode(code),
    patient: req.user.id,
    kind,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
  });

  res.status(201).json({ code, expiresInHours: 24 });
});

// Connect the signed-in account to the patient who created the invite.
exports.redeemInvite = (kind) => asyncHandler(async (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  if (!code) throw new AppError("Invite code is required.", 400);
  if (!/^[A-F0-9]{16}$/.test(code)) {
    throw new AppError("Invite code poora 16-character ka copy karein.", 400);
  }

  const invite = await Invite.findOne({ codeHash: hashInviteCode(code) });
  if (!invite) throw new AppError("Code match nahi hua. Patient se naya doctor invite code banwayein.", 400);
  if (invite.kind !== kind) throw new AppError("Yeh doosre account type ka invite code hai.", 400);
  if (invite.expiresAt <= new Date()) throw new AppError("Invite code expire ho gaya. Patient se naya code banwayein.", 400);
  if (invite.redeemedBy) throw new AppError("Invite code pehle hi use ho chuka hai. Naya code banwayein.", 400);
  if (String(invite.patient) === String(req.user.id)) {
    throw new AppError("You cannot connect your own account.", 400);
  }

  invite.redeemedBy = req.user.id;
  invite.redeemedAt = new Date();
  await invite.save();
  res.json({ connected: true });
});

// Return every patient linked to this doctor so the doctor can choose whose view to open.
exports.doctorPatients = asyncHandler(async (req, res) => {
  const invites = await Invite.find({ kind: "doctor", redeemedBy: req.user.id })
    .sort({ redeemedAt: -1 })
    .populate("patient", "name status")
    .lean();
  const unique = new Map();
  for (const invite of invites) {
    const patient = invite.patient;
    if (!patient || patient.status !== "active") continue;
    const id = String(patient._id);
    if (!unique.has(id)) unique.set(id, { id, name: patient.name, connectedAt: invite.redeemedAt || invite.updatedAt });
  }

  const patients = [...unique.values()];
  const profiles = patients.length
    ? await Profile.find({ patient: { $in: patients.map((patient) => patient.id) } }).select("patient name").lean()
    : [];
  const profileNames = new Map(profiles.map((profile) => [String(profile.patient), profile.name]));
  res.json(patients.map((patient) => ({ ...patient, name: profileNames.get(patient.id) || patient.name || "Patient" })));
});

// Return only a patient's selected sections; a doctor may choose among many connections.
exports.shared = (kind) => asyncHandler(async (req, res) => {
  const filter = { kind, redeemedBy: req.user.id };
  if (req.query.patientId) {
    if (!mongoose.isValidObjectId(req.query.patientId)) throw new AppError("Patient selection is invalid.", 400);
    filter.patient = req.query.patientId;
  }
  const invite = await Invite.findOne(filter).sort({ redeemedAt: -1 });
  if (!invite) throw new AppError("No connected patient was found.", 404);
  res.json(await getSharedData(invite.patient, kind));
});

// List this patient's connected accounts without exposing phone numbers or email addresses.
exports.connections = (kind) => asyncHandler(async (req, res) => {
  const invites = await Invite.find({ patient: req.user.id, kind, redeemedBy: { $ne: null } })
    .sort({ redeemedAt: -1 })
    .populate("redeemedBy", "name status")
    .lean();
  const unique = new Map();
  for (const invite of invites) {
    const account = invite.redeemedBy;
    if (!account || account.status !== "active") continue;
    const id = String(account._id);
    if (!unique.has(id)) unique.set(id, {
      id,
      name: account.name || (kind === "doctor" ? "Doctor" : "Family member"),
      connectedAt: invite.redeemedAt || invite.updatedAt
    });
  }
  res.json([...unique.values()]);
});

// Remove one linked account from this patient and remove that account's messages to them.
exports.disconnect = (kind) => asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) throw new AppError("Account selection is invalid.", 400);
  const filter = { patient: req.user.id, kind, redeemedBy: req.params.userId };
  if (!(await Invite.exists(filter))) throw new AppError("That account is not connected.", 404);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Invite.deleteMany(filter).session(session);
      await CareMessage.deleteMany({
        patient: req.user.id,
        sender: req.params.userId,
        senderRole: kind,
        kind: "message"
      }).session(session);
    });
  } finally {
    await session.endSession();
  }
  res.json({ disconnected: true, kind });
});

// Revoke all links for one audience while leaving the other audience untouched.
exports.revoke = (kind) => asyncHandler(async (req, res) => {
  const filter = { patient: req.user.id, kind };
  const connectedIds = await Invite.distinct("redeemedBy", { ...filter, redeemedBy: { $ne: null } });
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Invite.deleteMany(filter).session(session);
      if (connectedIds.length) {
        await CareMessage.deleteMany({
          patient: req.user.id,
          sender: { $in: connectedIds },
          senderRole: kind,
          kind: "message"
        }).session(session);
      }
    });
  } finally {
    await session.endSession();
  }
  res.json({ revoked: true, kind });
});
