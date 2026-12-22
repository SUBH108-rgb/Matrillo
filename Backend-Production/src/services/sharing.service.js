// Return only the sections a patient has chosen to share.
const Sharing = require("../models/SharingPreference");
const Profile = require("../models/PregnancyProfile");
const Medicine = require("../models/Medicine");
const Symptom = require("../models/Symptom");
const Contact = require("../models/Contact");

exports.getSharedData = async (patientId, audience = "family") => {
  // A patient's family choices never grant a doctor the same access, or vice versa.
  const stored = await Sharing.findOne({ patient: patientId }).lean() || {};
  const nested = stored[audience] || {};
  const legacyFamily = audience === "family";
  const preferences = {
    pregnancy: typeof nested.pregnancy === "boolean" ? nested.pregnancy : (legacyFamily && stored.pregnancy === true),
    medicines: typeof nested.medicines === "boolean" ? nested.medicines : (legacyFamily && stored.medicines === true),
    symptoms: typeof nested.symptoms === "boolean" ? nested.symptoms : (legacyFamily && stored.symptoms === true),
    contacts: typeof nested.contacts === "boolean" ? nested.contacts : (legacyFamily && stored.contacts === true)
  };
  const shared = {};
  const profile = await Profile.findOne({ patient: patientId }).lean();

  if (Object.values(preferences).some(Boolean) || (legacyFamily && stored.profile === true)) {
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
    const todayDate = new Date(`${today}T00:00:00.000Z`);
    const todayDay = todayDate.getUTCDay();
    const historyStartDate = new Date(`${today}T00:00:00.000Z`);
    historyStartDate.setUTCDate(historyStartDate.getUTCDate() - 90);
    const historyStart = historyStartDate.toISOString().slice(0, 10);
    const items = medicines.map((medicine) => {
      const times = medicine.dose_times?.length
        ? medicine.dose_times
        : [medicine.dose_time].filter(Boolean);
      const days = Array.isArray(medicine.days_of_week) && medicine.days_of_week.length
        ? medicine.days_of_week
        : [0, 1, 2, 3, 4, 5, 6];
      const scheduledToday = days.includes(todayDay);
      const todayHistory = (medicine.dose_history || []).filter((dose) => dose.date === today);

      return {
        name: medicine.name,
        ...(audience === "family" ? { days_of_week: days } : {}),
        ...(audience === "family" ? { dose: medicine.dose } : {}),
        ...(audience === "family" ? {
          scheduledToday,
          doses: (scheduledToday ? times : []).map((time) => {
            const record = todayHistory.find((dose) => dose.dose_time === time);
            return { time, status: record?.status || "pending" };
          })
        } : {}),
        // Only saved entries can confirm that a dose was taken or skipped.
        history: (medicine.dose_history || [])
          .filter((dose) => dose.date >= historyStart && dose.date < today)
          .sort((a, b) => b.date.localeCompare(a.date) || a.dose_time.localeCompare(b.dose_time))
          .map((dose) => ({ date: dose.date, time: dose.dose_time, status: dose.status }))
      };
    }).filter((medicine) => audience === "family" || medicine.history.length > 0);
    shared.medicines = {
      count: items.length,
      historyDays: 90,
      ...(audience === "family" ? {
        dosesToday: medicines.reduce((count, medicine) => {
          const days = Array.isArray(medicine.days_of_week) && medicine.days_of_week.length
            ? medicine.days_of_week
            : [0, 1, 2, 3, 4, 5, 6];
          return count + (days.includes(todayDay)
            ? (medicine.dose_times?.length || (medicine.dose_time ? 1 : 0))
            : 0);
        }, 0),
        takenToday: medicines.reduce((count, medicine) => {
          const days = Array.isArray(medicine.days_of_week) && medicine.days_of_week.length
            ? medicine.days_of_week
            : [0, 1, 2, 3, 4, 5, 6];
          if (!days.includes(todayDay)) return count;
          const taken = (medicine.dose_history || []).filter(
            (dose) => dose.date === today && dose.status === "taken"
          ).length;
          return count + taken;
        }, 0)
      } : { historyOnly: true }),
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
