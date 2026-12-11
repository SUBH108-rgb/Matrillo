// Prescriptions and care messages are stored with the patient who receives or uploads them.
const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  senderRole: { type: String, enum: ["patient", "family", "doctor"], required: true },
  kind: { type: String, enum: ["prescription", "message"], required: true },
  text: { type: String, default: "", trim: true, maxlength: 1000 },
  fileName: { type: String, default: "", maxlength: 140 },
  contentType: { type: String, default: "", maxlength: 80 },
  // Keep file bytes out of normal list queries; routes select them only for an authorized file request.
  attachmentData: { type: Buffer, select: false }
}, { timestamps: true });

schema.index({ patient: 1, createdAt: -1 });
schema.index({ patient: 1, sender: 1, createdAt: -1 });
module.exports = mongoose.model("CareMessage", schema);
