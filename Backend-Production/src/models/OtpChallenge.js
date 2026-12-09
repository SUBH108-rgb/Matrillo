// Pending phone checks expire automatically, so old OTP challenges do not pile up.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Phone number being checked and the flow this code belongs to.
  phone: { type: String, required: true, index: true },
  purpose: { type: String, enum: ["signup", "password-reset", "phone-update"], required: true },
  // Temporary signup or reset details; removed when verified or expired.
  payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  // MongoDB's TTL index deletes the challenge after this time.
  expiresAt: { type: Date, required: true, expires: 0 }
}, { timestamps: true });
module.exports = mongoose.model("OtpChallenge", schema);
