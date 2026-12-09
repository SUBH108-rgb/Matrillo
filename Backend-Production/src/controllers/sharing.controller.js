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

// Keep the older field names in the response because the existing family page uses them.
// Return the patient's current family-sharing switches.
exports.preferencesGet = asyncHandler(async (req, res) => {
  const preferences = await Sharing.findOne({ patient: req.user.id }).lean();
  const saved = preferences || {};

  res.json({
    profile: saved.profile === true,
    pregnancy: saved.pregnancy === true,
    medicines: saved.medicines === true,
    symptoms: saved.symptoms === true,
    contacts: saved.contacts === true,
    week: saved.pregnancy === true,
    medicine: saved.medicines === true,
    doctor: saved.contacts === true
  });
});

// Save the patient's choices, leaving every unselected section off.
exports.preferencesSave = asyncHandler(async (req, res) => {
  const fields = ["profile", "pregnancy", "medicines", "symptoms", "contacts"];
  const update = {};

  for (const field of fields) {
    if (req.body[field] === undefined) continue;
    if (typeof req.body[field] !== "boolean") {
      throw new AppError(`The ${field} sharing permission must be true or false.`, 400);
    }
    update[field] = req.body[field];
  }

  // Accept the old frontend names while storing the current field names.
  const aliases = [
    ["week", "pregnancy"],
    ["medicine", "medicines"],
    ["doctor", "contacts"]
  ];
  for (const [alias, field] of aliases) {
    if (req.body[alias] === undefined || update[field] !== undefined) continue;
    if (typeof req.body[alias] !== "boolean") {
      throw new AppError(`The ${alias} sharing permission must be true or false.`, 400);
    }
    update[field] = req.body[alias];
  }

  const preferences = await Sharing.findOneAndUpdate(
    { patient: req.user.id },
    { $set: update, $setOnInsert: { patient: req.user.id } },
    { upsert: true, new: true, runValidators: true }
  );

  res.json({
    saved: true,
    preferences: {
      profile: preferences.profile,
      pregnancy: preferences.pregnancy,
      medicines: preferences.medicines,
      symptoms: preferences.symptoms,
      contacts: preferences.contacts
    }
  });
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

  res.json(await getSharedData(invite.patient));
});

// Remove the current family account's connection to the patient.
exports.revoke = asyncHandler(async (req, res) => {
  await Invite.deleteMany({ patient: req.user.id });
  res.json({ revoked: true });
});
