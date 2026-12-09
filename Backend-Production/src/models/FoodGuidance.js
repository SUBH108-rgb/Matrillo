// A food guide entry belongs to one patient and is limited to a pregnancy month.
const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  // Patient who owns this guide entry.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // Pregnancy month used to group advice in the guide.
  pregnancy_month: { type: Number, required: true, min: 1, max: 9 },
  // Category, heading and full guidance shown on the food guide page.
  category: { type: String, required: true, trim: true, maxlength: 80 },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  details: { type: String, required: true, maxlength: 3000 },
  // Optional source text for where the guidance came from.
  source: { type: String, default: "", maxlength: 300 }
}, { timestamps: true });
module.exports = mongoose.model("FoodGuidance", schema);
