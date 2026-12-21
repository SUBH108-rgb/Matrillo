// A patient has one profile; updating it replaces the saved details for that account.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // The unique patient id makes this a one-profile-per-account record.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  // Name and pregnancy timing used by profile and dashboard pages.
  name: { type: String, required: true, trim: true, maxlength: 80 },
  // Keep the birth date; calculate age when it is requested so it never goes stale.
  date_of_birth: { type: String, default: "", match: /^$|^\d{4}-\d{2}-\d{2}$/ },
  pregnancy_week: { type: Number, min: 1, max: 42, default: null },
  due_date: { type: String, default: "" },
  // Optional profile picture, stored as an image data URL.
  photo_data: { type: String, default: "", maxlength: 600000 },
  // Lets the app hide an old profile without deleting its saved details.
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
module.exports = mongoose.model("PregnancyProfile", schema);
