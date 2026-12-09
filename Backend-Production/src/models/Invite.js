// Short-lived codes connect a patient with a family member or verified doctor.
// Stores only the invite hash so a leaked database does not reveal usable codes.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Hashed code only; the original invite code is never stored here.
  codeHash: { type: String, required: true, unique: true },
  // Patient who created the invite and the kind of account allowed to use it.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  kind: { type: String, enum: ["family", "doctor"], required: true },
  // Expiry and redemption details prevent a code being reused.
  expiresAt: { type: Date, required: true },
  // Account that used the invite, and when it was redeemed.
  redeemedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  redeemedAt: { type: Date, default: null }
}, { timestamps: true });
module.exports = mongoose.model("Invite", schema);
