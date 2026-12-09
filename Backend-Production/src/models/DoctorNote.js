// Notes belong to a doctor's own account; they are not written into a patient's record.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Doctor account that wrote the note.
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // Short private note saved for the doctor's own reference.
  note: { type: String, required: true, trim: true, maxlength: 300 }
}, { timestamps: true });
schema.index({ doctor: 1, createdAt: -1 });
module.exports = mongoose.model("DoctorNote", schema);
