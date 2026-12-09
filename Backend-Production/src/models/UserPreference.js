// Small per-account choices that should follow the user across browsers.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // One preference record per account.
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  // Language and reminder switches used to initialize the frontend.
  language: { type: String, enum: ["en", "hi"], default: "en" },
  // These flags let the frontend import a preference saved by an older local-only version.
  languageConfigured: { type: Boolean, default: false },
  settingsConfigured: { type: Boolean, default: false },
  settings: {
    medicine: { type: Boolean, default: false },
    medicineNames: { type: Boolean, default: false },
    weeklyNote: { type: Boolean, default: false }
  }
}, { timestamps: true });
module.exports = mongoose.model("UserPreference", schema);
