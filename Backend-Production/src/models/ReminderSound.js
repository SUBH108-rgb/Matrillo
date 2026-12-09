// The selected sound is stored per account; the API limits files to 8 MB.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Each account has at most one custom reminder sound.
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  // Original file name and MIME type help the browser play the stored audio.
  fileName: { type: String, required: true, maxlength: 180 },
  contentType: { type: String, required: true, maxlength: 100 },
  // Raw file bytes; upload route enforces the 8 MB size limit.
  data: { type: Buffer, required: true, maxlength: 8388608 }
}, { timestamps: true });
module.exports = mongoose.model("ReminderSound", schema);
