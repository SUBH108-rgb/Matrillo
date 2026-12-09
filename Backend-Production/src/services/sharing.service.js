// Return only the sections a patient has chosen to share.
const Sharing = require("../models/SharingPreference");
const Profile = require("../models/PregnancyProfile");
const Medicine = require("../models/Medicine");
const Symptom = require("../models/Symptom");
const Contact = require("../models/Contact");

exports.getSharedData = async (patientId) => {
  // Start with the patient's opt-in switches; disabled sections stay out.
  const preferences = await Sharing.findOne({ patient: patientId }).lean() || {};
  const shared = {};
  const profile = await Profile.findOne({ patient: patientId }).lean();

  if (preferences.profile || preferences.pregnancy) {
    shared.patientName = profile?.name || "Patient";
  }
  if (preferences.pregnancy && profile) {
    shared.pregnancyWeek = profile.pregnancy_week;
  }

  if (preferences.medicines) {
    // Share the schedule and recorded dose history only when the patient opts in.
    const medicines = await Medicine.find({ patient: patientId }).lean();
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: process.env.APP_TIME_ZONE || "Asia/Kolkata",
      year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
    const items = medicines.map((medicine) => {
      const times = medicine.dose_times?.length
        ? medicine.dose_times
        : [medicine.dose_time].filter(Boolean);
      const todayHistory = (medicine.dose_history || []).filter((dose) => dose.date === today);

      return {
        name: medicine.name,
        dose: medicine.dose,
        doses: times.map((time) => {
          const record = todayHistory.find((dose) => dose.dose_time === time);
          return { time, status: record?.status || "pending" };
        }),
        // Only saved entries can confirm that a dose was taken or skipped.
        history: (medicine.dose_history || [])
          .filter((dose) => dose.date < today)
          .sort((a, b) => b.date.localeCompare(a.date) || a.dose_time.localeCompare(b.dose_time))
          .slice(0, 90)
          .map((dose) => ({ date: dose.date, time: dose.dose_time, status: dose.status }))
      };
    });
    shared.medicines = {
      count: medicines.length,
      dosesToday: medicines.reduce((count, medicine) => count + (medicine.dose_times?.length || 1), 0),
      takenToday: medicines.reduce((count, medicine) => {
        const taken = (medicine.dose_history || []).filter(
          (dose) => dose.date === today && dose.status === "taken"
        ).length;
        return count + taken;
      }, 0),
      items
    };
  }

  if (preferences.symptoms) {
    // Limit shared symptom detail to the three newest entries.
    const recentSymptoms = await Symptom.find({ patient: patientId })
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();
    shared.symptoms = recentSymptoms.map((symptom) => ({
      name: symptom.name,
      intensity: symptom.intensity,
      started_at: symptom.started_at
    }));
  }

  if (preferences.contacts) {
    // Read contacts only after the patient enables this sharing switch.
    const contacts = await Contact.find({ patient: patientId }).lean();
    const doctor = contacts.find((contact) => contact.contact_type === "doctor");
    shared.doctor = doctor
      ? { name: doctor.name, phone: doctor.phone, relationship: doctor.relationship }
      : null;
    shared.contacts = contacts.map((contact) => ({
      contact_type: contact.contact_type,
      name: contact.name,
      phone: contact.phone
    }));
  }

  return shared;
};
