// Dashboard par backend mein save hui jaankari dikhate hain.
const messageBox = document.querySelector("#messageBox");
const symptomModal = document.querySelector("#symptomModal");
const symptomForm = document.querySelector("#symptomForm");
const symptomNameInput = document.querySelector("#symptomName");
const customSymptomField = document.querySelector("#customSymptomField");
const customSymptomInput = document.querySelector("#customSymptomName");
const startTimeInput = document.querySelector("#startedAt");
const profileModal = document.querySelector("#profileModal");
const quickProfileForm = document.querySelector("#quickProfileForm");

let medicines = [];
let symptoms = [];
let currentProfilePhoto = "";
let currentLanguage = localStorage.getItem("bloom-language") || "en";
let languageChoiceMade = false;

const translations = {
  hi: { menu:"मेन्यू", dashboard:"डैशबोर्ड", medicines:"दवा का शेड्यूल", symptoms:"लक्षण डायरी", food:"आहार गाइड", doctor:"डॉक्टर के साथ साझा करें", family:"परिवार के साथ साझा करें", settings:"सेटिंग्स", smallSteps:"छोटे कदम,", bigLove:"ढेर सारा प्यार।", tipText:"आप जितना सोचती हैं, उससे बेहतर कर रही हैं।", welcomeSub:"आपकी खूबसूरत यात्रा का एक और प्यारा दिन।", journey:"आपकी गर्भावस्था का सफर", everyWeek:"हर हफ्ता कुछ खास लेकर आता है।", journeySub:"अपनी प्रगति और हर छोटे पड़ाव को संजोएं।", profilePrompt:"अपनी प्रोफ़ाइल में गर्भावस्था की जानकारी जोड़ें।", dailyCare:"रोज़ की देखभाल", todaysMeds:"आज की दवाइयाँ", viewSchedule:"पूरा शेड्यूल ↗", loadingMeds:"आपकी दवाइयों की जानकारी लोड हो रही है…", listenToBody:"अपने शरीर की सुनें", recentSymptoms:"हाल के लक्षण", viewHistory:"पुरानी जानकारी ↗", logSymptom:"लक्षण दर्ज करें", littleReminder:"एक छोटा सा सुझाव", nourishYou:"अपना ख्याल रखें", foodMessage:"अलग-अलग पौष्टिक भोजन आपकी बदलती ज़रूरतों में मदद कर सकता है। सही सलाह के लिए अपनी स्वास्थ्य टीम से बात करें।", generalInfo:"सामान्य जानकारी", exploreFood:"आहार गाइड देखें ↗", yourSupport:"आपकी सहायता", careTeam:"आपकी स्वास्थ्य टीम", manage:"मैनेज करें", contactClinic:"क्लिनिक से संपर्क करें", emergencyNote:"आपात स्थिति में स्थानीय आपातकालीन सेवाओं से संपर्क करें।", dailyCheckin:"आज का हाल", howFeeling:"आज आप कैसा महसूस कर रही हैं?", checkinSub:"अपने लिए थोड़ा समय निकालें।", good:"अच्छा", needLog:"कुछ दर्ज करें", disclaimer:"Matrillo आपकी गर्भावस्था की जानकारी रखने में मदद करता है। यह डॉक्टर या मिडवाइफ की सलाह का विकल्प नहीं है।", home:"होम", medsShort:"दवाइयाँ", symptomsShort:"लक्षण", foodShort:"आहार", contactsShort:"संपर्क", whatNotice:"आपने क्या महसूस किया?", whenStart:"कब शुरू हुआ?", intensity:"कितना तेज़ था?", notesOptional:"नोट्स (ज़रूरी नहीं)", saveSymptom:"लक्षण सेव करें", symptomDisclaimer:"यह डायरी जानकारी रखने के लिए है, लक्षणों का निदान नहीं करती।", pregnancyDetails:"गर्भावस्था की जानकारी", yourName:"आपका नाम", pregnancyWeek:"गर्भावस्था का सप्ताह", dueDate:"प्रसव की अनुमानित तारीख", saveDetails:"जानकारी सेव करें", moreSettings:"और प्रोफ़ाइल सेटिंग्स →" },
  en: {}
};

function applyLanguage() {
  document.documentElement.lang = currentLanguage === "hi" ? "hi" : "en";
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (currentLanguage === "hi" && translations.hi[key]) element.textContent = translations.hi[key];
    else if (element.dataset.originalText) element.textContent = element.dataset.originalText;
    else element.dataset.originalText = element.textContent;
  });
  document.querySelectorAll(".language-option").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.language === currentLanguage));
  });
  displayMedicines();
}

async function saveLanguage(language, showStatus) {
  languageChoiceMade = languageChoiceMade || showStatus;
  currentLanguage = language;
  localStorage.setItem("bloom-language", currentLanguage);
  applyLanguage();
  try {
    const response = await fetch("/api/preferences", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: currentLanguage })
    });
    if (!response.ok) throw new Error("Language preference save failed.");
    if (showStatus) showMessage("Language database mein save ho gayi.");
  } catch (error) {
    if (showStatus) showMessage("Language database mein save nahi hui. Dobara sign in karke try karein.");
  }
}

document.querySelector("#languageEnglish").addEventListener("click", () => saveLanguage("en", true));
document.querySelector("#languageHindi").addEventListener("click", () => saveLanguage("hi", true));

function showMessage(message) {
  messageBox.textContent = message;
  messageBox.classList.add("show");

  setTimeout(function () {
    messageBox.classList.remove("show");
  }, 2500);
}

async function getData(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Data load nahi hua.");
  }

  return response.json();
}

function showTime(value) {
  if (!value) return "";

  return new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

function localDateKey() {
  const date = new Date();
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function getMedicineId(medicine) {
  return medicine.id || medicine._id;
}

function getMedicineTimes(medicine) {
  return Array.isArray(medicine.dose_times) && medicine.dose_times.length
    ? medicine.dose_times
    : medicine.dose_time ? [medicine.dose_time] : [];
}

function getMedicineDays(medicine) {
  return Array.isArray(medicine.days_of_week) && medicine.days_of_week.length
    ? medicine.days_of_week
    : [0, 1, 2, 3, 4, 5, 6];
}

function describeMedicineDays(medicine) {
  const english = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hindi = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
  const names = currentLanguage === "hi" ? hindi : english;
  return getMedicineDays(medicine).slice().sort(function (a, b) { return a - b; }).map(function (day) { return names[day]; }).join(", ");
}

function showDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleDateString([], {
    month: "short",
    day: "numeric"
  });
}

// Saved profile ki details dashboard par dikhate hain.
function displayProfile(profile, accountName) {
  profile = profile || {};
  const displayName = (profile.name || accountName || "Mummy").trim();
  const greetingName = document.querySelector("#dashboardGreeting");
  const nameLink = document.querySelector("#dashboardName");
  const avatarLetter = document.querySelector("#dashboardAvatarLetter");
  const avatarPhoto = document.querySelector("#dashboardAvatarPhoto");
  const weekBox = document.querySelector(".week-number");
  const progress = document.querySelector(".progress span");
  const dueDateText = document.querySelector(".pregnancy-note");

  if (greetingName) {
    greetingName.textContent = displayName;
  }

  if (nameLink) {
    nameLink.textContent = displayName;
  }

  avatarLetter.textContent = displayName.charAt(0).toUpperCase();
  if (Object.prototype.hasOwnProperty.call(profile, "photo_data")) {
    currentProfilePhoto = profile.photo_data || "";
  }
  if (currentProfilePhoto) {
    avatarPhoto.src = currentProfilePhoto;
    avatarPhoto.classList.remove("hidden");
    avatarLetter.classList.add("hidden");
  } else {
    avatarPhoto.removeAttribute("src");
    avatarPhoto.classList.add("hidden");
    avatarLetter.classList.remove("hidden");
  }
  document.querySelector("#quickName").value = profile.name || accountName || "";
  document.querySelector("#quickWeek").value = profile.pregnancy_week || "";
  document.querySelector("#quickDueDate").value = profile.due_date || "";

  const week = Number(profile.pregnancy_week || 0);

  if (weekBox) {
    weekBox.textContent = "";
    if (week) {
      const number = document.createTextNode(week + " ");
      const label = document.createElement("span");
      label.textContent = currentLanguage === "hi" ? "सप्ताह" : "weeks";
      weekBox.append(number, label);
    } else {
      weekBox.textContent = "—";
    }
  }

  if (progress) {
    progress.style.width = week ? Math.min((week / 40) * 100, 100) + "%" : "0%";
  }

  if (dueDateText && profile.due_date) {
    const dueDate = new Date(profile.due_date + "T12:00:00");

    dueDateText.textContent =
      (currentLanguage === "hi" ? "लगभग " : "About ") +
      Math.max(0, 40 - week) +
      (currentLanguage === "hi" ? " सप्ताह शेष · अनुमानित तारीख " : " weeks to go · Due date ") +
      dueDate.toLocaleDateString([], {
        month: "long",
        day: "numeric"
      });
  } else if (dueDateText) {
    dueDateText.textContent = "Tap your profile photo to update your pregnancy details.";
  }
}

// Profile photo dabane par basic details yahin edit ho sakti hain.
document.querySelector("#profileButton").addEventListener("click", function () {
  profileModal.classList.add("open");
});
document.querySelector("#closeProfile").addEventListener("click", function () {
  profileModal.classList.remove("open");
});
profileModal.addEventListener("click", function (event) {
  if (event.target === profileModal) profileModal.classList.remove("open");
});
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") profileModal.classList.remove("open");
});
quickProfileForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  try {
    const updatedProfile = {
      name: document.querySelector("#quickName").value.trim(),
      pregnancy_week: Number(document.querySelector("#quickWeek").value) || null,
      due_date: document.querySelector("#quickDueDate").value
    };
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedProfile)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Profile save nahi hua.");
    const account = await getData("/api/auth/me");
    updatedProfile.pregnancy_week = result.pregnancy_week;
    updatedProfile.photo_data = currentProfilePhoto;
    displayProfile(updatedProfile, account.user ? account.user.name : "");
    profileModal.classList.remove("open");
    showMessage("Pregnancy details save ho gayi.");
  } catch (error) {
    showMessage(error.message || "Profile save nahi hua. Dobara try karein.");
  }
});

function showToday() {
  const now = new Date();
  const locale = currentLanguage === "hi" ? "hi-IN" : "en-US";
  const dateText = now.toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  const shortDate = now.toLocaleDateString(locale, {
    month: "short",
    day: "numeric"
  });
  const hour = now.getHours();
  const greeting = currentLanguage === "hi"
    ? (hour < 12 ? "सुप्रभात" : hour < 17 ? "नमस्कार" : "शुभ संध्या")
    : (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

  document.querySelector("#todayDateLabel").textContent = dateText.toUpperCase();
  document.querySelector("#todayButton").textContent = (currentLanguage === "hi" ? "आज · " : "Today · ") + shortDate;
  document.querySelector("#dayGreeting").textContent = greeting;
}

// Backend se aayi medicines ki list banate hain.
function displayMedicines() {
  const list = document.querySelector(".medicine-list");
  list.innerHTML = "";

  if (medicines.length === 0) {
    list.textContent = currentLanguage === "hi" ? "अभी कोई दवा नहीं जोड़ी गई है।" : "No medicines have been added yet.";
    return;
  }

  medicines.forEach(function (medicine, index) {
    const row = document.createElement("article");
    row.className = "medicine";

    const icon = document.createElement("span");
    icon.className =
      "medicine-icon " + ["peach", "lilac", "yellow"][index % 3];
    icon.textContent = "💊";

    const info = document.createElement("div");
    info.className = "medicine-info";

    const name = document.createElement("h3");
    name.textContent = medicine.name;

    const dose = document.createElement("p");
    dose.textContent = medicine.dose;

    info.append(name, dose);
    const days = document.createElement("p");
    days.textContent = (currentLanguage === "hi" ? "दिन: " : "Days: ") + describeMedicineDays(medicine);
    info.append(days);
    const timeRows = document.createElement("div");
    timeRows.className = "medicine-dose-times";
    const times = getMedicineTimes(medicine);
    if (!getMedicineDays(medicine).includes(new Date().getDay())) {
      const offDay = document.createElement("p");
      offDay.textContent = currentLanguage === "hi" ? "आज दवा लेने का दिन नहीं है।" : "No doses scheduled today.";
      info.append(offDay);
      row.append(icon, info);
      list.append(row);
      return;
    }
    times.forEach(function (doseTime) {
      const doseRow = document.createElement("div");
      doseRow.className = "medicine-dose-time";
      const time = document.createElement("span");
      time.textContent = showTime("2000-01-01T" + doseTime + ":00");
      const saved = (medicine.dose_history || []).find(function (entry) {
        return entry.date === localDateKey() && entry.dose_time === doseTime;
      });
      if (saved) {
        const status = document.createElement("span");
        status.className = "dose-button is-done";
        status.textContent = saved.status === "taken" ? (currentLanguage === "hi" ? "✓ ली गई" : "✓ Taken") : (currentLanguage === "hi" ? "छोड़ी गई" : "Skipped");
        doseRow.append(time, status);
      } else {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "dose-button";
        button.textContent = currentLanguage === "hi" ? "ली गई ✓" : "Mark taken";
        button.addEventListener("click", async function () {
          button.disabled = true;
          try {
            const response = await fetch("/api/medicines/" + encodeURIComponent(getMedicineId(medicine)), {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "taken", date: localDateKey(), dose_time: doseTime })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Dose update nahi hui.");
            const index = medicines.findIndex(function (item) { return String(getMedicineId(item)) === String(getMedicineId(medicine)); });
            if (index >= 0) medicines[index] = result;
            displayMedicines();
            showMessage(currentLanguage === "hi" ? "Dose aur stock database mein save hue." : "Dose and stock saved to the database.");
          } catch (error) {
            button.disabled = false;
            showMessage(error.message || "Dose update nahi hui. Dobara try karein.");
          }
        });
        doseRow.append(time, button);
      }
      timeRows.append(doseRow);
    });
    info.append(timeRows);
    row.append(icon, info);
    list.append(row);
  });
}

// Latest symptom dashboard par dikhate hain.
function displayLatestSymptom() {
  const row = document.querySelector("#latestSymptom");
  const entry = symptoms[0];

  if (!entry) {
    row.querySelector("h3").textContent = currentLanguage === "hi" ? "अभी कोई लक्षण दर्ज नहीं हैं" : "No symptoms logged yet";
    row.querySelector("p").textContent =
      (currentLanguage === "hi" ? "आपके लक्षणों की जानकारी यहाँ दिखेगी।" : "Your symptom notes will appear here.");
    row.querySelector("time").textContent = "";
    return;
  }

  row.querySelector("h3").textContent = entry.name;
  row.querySelector("p").textContent =
    (entry.intensity || "Intensity not noted") +
    (entry.duration ? " · " + entry.duration : "");

  row.querySelector("time").textContent =
    showDate(entry.started_at) + " " + showTime(entry.started_at);
}

// Doctor ya clinic ka contact card dikhate hain.
function displayDoctor(contacts) {
  const list = document.querySelector("#dashboardContacts");
  const entries = [
    { key: "doctor", label: "Doctor or clinic", icon: "✚", call: "Call clinic" },
    { key: "emergency", label: "Trusted person", icon: "♡", call: "Call trusted person" }
  ].filter((entry) => contacts && contacts[entry.key]);

  list.replaceChildren();

  if (!entries.length) {
    const row = document.createElement("div");
    row.className = "doctor";
    row.innerHTML = '<span class="doctor-icon">✚</span><div><h3>No contacts added</h3><p>Add a doctor, clinic, or trusted person in Contacts.</p></div>';
    list.append(row);
    return;
  }

  entries.forEach((entry) => {
    const contact = contacts[entry.key];
    const row = document.createElement("div");
    row.className = "doctor";

    const icon = document.createElement("span");
    icon.className = "doctor-icon";
    icon.textContent = entry.icon;

    const details = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = contact.name;
    const description = document.createElement("p");
    description.textContent = [contact.relationship || entry.label, contact.phone].filter(Boolean).join(" · ");
    const call = document.createElement("a");
    call.className = "doctor-contact-call";
    call.href = "tel:" + String(contact.phone || "").replace(/[^\d+]/g, "");
    call.textContent = "☎ " + entry.call;

    details.append(name, description, call);
    row.append(icon, details);
    list.append(row);
  });
}
// Symptom form kholte waqt abhi ka time bhar dete hain.
function syncCustomSymptomField() {
  const isOther = symptomNameInput.value === "Other";
  customSymptomField.classList.toggle("hidden", !isOther);
  customSymptomInput.required = isOther;
  if (!isOther) {
    customSymptomInput.value = "";
    customSymptomInput.setCustomValidity("");
  }
}

function openSymptomForm() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());

  startTimeInput.value = now.toISOString().slice(0, 16);
  syncCustomSymptomField();
  symptomModal.classList.add("open");
}

document
  .querySelector("#openSymptom")
  .addEventListener("click", openSymptomForm);

document
  .querySelector("#openSymptomAgain")
  .addEventListener("click", openSymptomForm);

document.querySelector("#closeModal").addEventListener("click", function () {
  symptomModal.classList.remove("open");
});

symptomModal.addEventListener("click", function (event) {
  if (event.target === symptomModal) {
    symptomModal.classList.remove("open");
  }
});

symptomNameInput.addEventListener("change", syncCustomSymptomField);
customSymptomInput.addEventListener("input", function () {
  customSymptomInput.setCustomValidity("");
});
symptomForm.addEventListener("reset", function () {
  customSymptomInput.required = false;
  customSymptomInput.setCustomValidity("");
  customSymptomField.classList.add("hidden");
});

// Dashboard ke symptom form se entry backend mein save hoti hai.
symptomForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const selectedSymptom = symptomNameInput.value;
  const customSymptom = customSymptomInput.value.trim().slice(0, 120);
  const symptomName = selectedSymptom === "Other" ? customSymptom : selectedSymptom;

  if (selectedSymptom === "Other" && !symptomName) {
    customSymptomInput.setCustomValidity("Enter the symptom.");
    customSymptomInput.reportValidity();
    return;
  }
  customSymptomInput.setCustomValidity("");

  const newEntry = {
    name: symptomName,
    started_at: startTimeInput.value,
    intensity: document.querySelector("#intensity").value,
    notes: document.querySelector("#symptomNotes").value.trim()
  };

  try {
    const response = await fetch("/api/symptoms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newEntry)
    });

    const savedEntry = await response.json();

    if (!response.ok) {
      throw new Error(savedEntry.error || "Entry save nahi hui.");
    }

    symptoms.unshift(savedEntry);
    displayLatestSymptom();
    symptomForm.reset();
    syncCustomSymptomField();
    symptomModal.classList.remove("open");

    showMessage("Symptom save ho gaya.");
  } catch (error) {
    showMessage(error.message || "Symptom save nahi hua.");
  }
});

// Demo check-in button ka message.
document.querySelectorAll("[data-message]").forEach(function (button) {
  button.addEventListener("click", function () {
    showMessage(button.dataset.message);
  });
});

// Sab data backend se laakar dashboard update karte hain.
async function loadDashboard() {
  try {
    // Static pages can open without a session, so check login before loading patient data.
    const account = await getData("/api/auth/me");
    if (!account.loggedIn || !account.user) {
      window.location.replace("../login/index.html?next=../Dashboard/index.html");
      return;
    }
    if (account.user.role !== "patient") {
      const rolePage = {
        family: "../family/index.html",
        doctor: "../doctor/index.html"
      }[account.user.role];
      if (rolePage) window.location.replace(rolePage);
      else window.location.replace("../login/index.html");
      return;
    }

    const results = await Promise.all([
      getData("/api/profile"),
      getData("/api/medicines"),
      getData("/api/symptoms"),
      getData("/api/contacts")
    ]);

    displayProfile(results[0], account.user.name);
    medicines = results[1];
    symptoms = results[2];

    displayMedicines();
    displayLatestSymptom();
    displayDoctor(results[3]);
  } catch (error) {
    showMessage(
      "Dashboard data load nahi hua. Page refresh karke phir try karein."
    );
  }
}

showToday();
applyLanguage();
fetch("/api/preferences", { credentials: "same-origin" }).then(response => response.ok ? response.json() : null).then(result => {
  if (!result || languageChoiceMade) return;
  if (result?.configured?.language && ["en", "hi"].includes(result.language)) {
    currentLanguage = result.language;
    localStorage.setItem("bloom-language", currentLanguage);
    applyLanguage();
  } else {
    saveLanguage(currentLanguage, false);
  }
}).catch(() => {});
loadDashboard();

// Neeche ke menu buttons ko unke pages se jodte hain.
const mobilePageLinks = [
  "../Dashboard/index.html",
  "../Medicine_schedule/index.html",
  "../syptoms/index.html",
  "../food_guide/index.html",
  "../contacts/index.html"
];

document.querySelectorAll(".mobile-nav button").forEach(function (button, index) {
  button.addEventListener("click", function () {
    window.location.href = mobilePageLinks[index];
  });
});
