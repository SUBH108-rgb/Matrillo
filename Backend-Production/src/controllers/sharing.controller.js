// Manage family/doctor invites and return only the sections the patient has shared.
const crypto = require("crypto");
const Invite = require("../models/Invite");
const Sharing = require("../models/SharingPreference");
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
    { upsert: true, new: true, runValidators: true }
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

// Return only data that the patient has enabled for this kind of account.
exports.shared = (kind) => asyncHandler(async (req, res) => {
  const invite = await Invite.findOne({ kind, redeemedBy: req.user.id })
    .sort({ redeemedAt: -1 });
  if (!invite) throw new AppError("No patient account is connected.", 404);

  res.json(await getSharedData(invite.patient, kind));
});

// Revoke only the selected audience's connection; family and doctor access stay independent.
exports.revoke = (kind) => asyncHandler(async (req, res) => {
  await Invite.deleteMany({ patient: req.user.id, kind });
  res.json({ revoked: true, kind });
});
