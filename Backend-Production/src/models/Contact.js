// A patient can keep one emergency contact and one doctor contact.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Account that owns this contact; used to keep records private per patient.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // The patient can store one emergency contact and one doctor contact.
  contact_type: { type: String, enum: ["emergency", "doctor"], required: true },
  // Name and relationship are shown beside the phone number in the app.
  name: { type: String, required: true, trim: true, maxlength: 100 },
  relationship: { type: String, default: "", maxlength: 80 },
  phone: { type: String, required: true, trim: true, maxlength: 20 }
}, { timestamps: true });

// Prevent duplicate emergency or doctor entries for the same patient.
schema.index({ patient: 1, contact_type: 1 }, { unique: true });
module.exports = mongoose.model("Contact", schema);
