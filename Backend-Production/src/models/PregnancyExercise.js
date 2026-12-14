// One patient's exercise reminder and its optional, exercise-specific alarm sound.
const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  duration: { type: String, required: true, trim: true, maxlength: 60 },
  reminderTime: { type: String, default: "", maxlength: 5 },
  reminderEnabled: { type: Boolean, default: true },
  soundName: { type: String, default: "", maxlength: 180 },
  soundType: { type: String, default: "", maxlength: 100 },
  // Audio is excluded from normal list requests and streamed by the protected sound endpoint.
  soundData: { type: Buffer, select: false }
}, { timestamps: true });

schema.index({ patient: 1, reminderTime: 1, createdAt: -1 });
module.exports = mongoose.model("PregnancyExercise", schema);
