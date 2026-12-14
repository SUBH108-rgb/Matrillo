// Patient-owned checklist and report image for one pregnancy test.
const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  // Each test and its report stay with the patient who entered them.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  stage: { type: String, default: "As advised", trim: true, maxlength: 80 },
  testDate: { type: String, default: "", maxlength: 10 },
  status: { type: String, enum: ["planned", "completed"], default: "planned" },
  notes: { type: String, default: "", maxlength: 2000 },
  photoName: { type: String, default: "", maxlength: 140 },
  photoType: { type: String, default: "", maxlength: 80 },
  // Keep image bytes out of list responses and return them through the protected photo route.
  photoData: { type: Buffer, select: false }
}, { timestamps: true });

schema.index({ patient: 1, testDate: 1, createdAt: -1 });
module.exports = mongoose.model("PregnancyTest", schema);
