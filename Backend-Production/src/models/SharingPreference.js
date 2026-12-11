// Each sharing category defaults to off for both family and doctor accounts.
const mongoose = require("mongoose");
const choices = {
  pregnancy: { type: Boolean, default: false },
  medicines: { type: Boolean, default: false },
  symptoms: { type: Boolean, default: false },
  contacts: { type: Boolean, default: false }
};
const schema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  family: { type: new mongoose.Schema(choices, { _id: false }), default: () => ({}) },
  doctor: { type: new mongoose.Schema(choices, { _id: false }), default: () => ({}) },
  // Legacy fields remain readable so existing family choices are preserved during upgrade.
  profile: { type: Boolean, default: false },
  pregnancy: { type: Boolean, default: false },
  medicines: { type: Boolean, default: false },
  symptoms: { type: Boolean, default: false },
  contacts: { type: Boolean, default: false }
}, { timestamps: true });
module.exports = mongoose.model("SharingPreference", schema);
