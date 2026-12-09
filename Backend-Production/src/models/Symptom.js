// Symptom notes stay attached to the account that recorded them.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Patient who recorded this symptom.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // Symptom label and when it started.
  name: { type: String, required: true, trim: true, maxlength: 120 },
  started_at: { type: String, required: true },
  // Optional details the patient entered about the symptom.
  duration: { type: String, default: "", maxlength: 100 },
  intensity: { type: String, default: "", maxlength: 60 },
  notes: { type: String, default: "", maxlength: 2000 }
}, { timestamps: true });
module.exports = mongoose.model("Symptom", schema);
