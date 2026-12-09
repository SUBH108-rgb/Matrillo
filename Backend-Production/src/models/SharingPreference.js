// Each sharing category defaults to off until the patient chooses otherwise.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Patient whose information can be shared with connected accounts.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  // These switches separately allow sharing the profile, pregnancy, medicines,
  // symptoms and contacts sections with a connected family member or doctor.
  profile: { type: Boolean, default: false },
  pregnancy: { type: Boolean, default: false },
  medicines: { type: Boolean, default: false },
  symptoms: { type: Boolean, default: false },
  contacts: { type: Boolean, default: false }
}, { timestamps: true });
module.exports = mongoose.model("SharingPreference", schema);
