// One medicine document keeps its schedule, stock and dose history together.
const mongoose = require("mongoose");
// One entry in the schedule: when it was due and whether it was taken or skipped.
const doseSchema = new mongoose.Schema({
  // Calendar day and scheduled time for this dose record.
  date: { type: String, required: true },
  dose_time: { type: String, required: true },
  // Whether the patient took the dose or skipped it.
  status: { type: String, enum: ["taken", "skip"], required: true }
}, { _id: false });

// Optional audio chosen for one scheduled time, stored with its medicine.
const doseSoundSchema = new mongoose.Schema({
  dose_time: { type: String, required: true },
  file_name: { type: String, required: true, maxlength: 200 },
  content_type: { type: String, required: true, maxlength: 100 },
  data_url: { type: String, required: true, maxlength: 2801000 }
}, { _id: false });

const schema = new mongoose.Schema({
  // Patient who owns the medicine record.
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // Medicine name, dose amount and the reminder times selected in the form.
  name: { type: String, required: true, trim: true, maxlength: 120 },
  dose: { type: String, required: true, trim: true, maxlength: 120 },
  dose_time: { type: String, required: true },
  dose_times: [{ type: String }],
  // Weekdays when this prescription is scheduled (Sunday is 0, Saturday is 6).
  days_of_week: { type: [{ type: Number, min: 0, max: 6 }], default: [0, 1, 2, 3, 4, 5, 6] },
  // A custom sound can be set for each reminder time; an empty list uses the default.
  dose_sounds: [doseSoundSchema],
  // Optional note and image attached to the medicine.
  note: { type: String, default: "", maxlength: 1000 },
  photo_data: { type: String, default: "", maxlength: 1200000 },
  // Starting and current stock; units_per_dose controls how much one dose uses.
  stock_initial: { type: Number, required: true, min: 1 },
  stock_remaining: { type: Number, required: true, min: 0 },
  units_per_dose: { type: Number, default: 1, min: 0.01 },
  // Skipped count and dated history are used to rebuild the dose schedule.
  skipped_doses: { type: Number, default: 0, min: 0 },
  dose_history: [doseSchema],
  // True when every scheduled dose for the day has been taken.
  taken: { type: Boolean, default: false }
}, { timestamps: true });
module.exports = mongoose.model("Medicine", schema);
