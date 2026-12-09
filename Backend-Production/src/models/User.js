// Account identity, login status and access role are stored here.
// Password hashes are excluded from normal queries; auth code opts in only when needed.
const mongoose = require("mongoose");
const userSchema = new mongoose.Schema({
  // Basic identity and login details; email is normalized to lowercase.
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  phone: { type: String, default: "", trim: true, index: true, sparse: true },
  phoneVerified: { type: Boolean, default: false },
  // Only the password hash is stored, and it is hidden from regular queries.
  passwordHash: { type: String, required: true, select: false },
  // Role controls which patient, family or doctor routes the account can use.
  role: { type: String, enum: ["patient", "family", "doctor"], default: "patient", index: true },
  // Disabled accounts cannot sign in; tokenVersion invalidates old sessions.
  status: { type: String, enum: ["active", "disabled"], default: "active" },
  tokenVersion: { type: Number, default: 0 }
}, { timestamps: true });
module.exports = mongoose.model("User", userSchema);
