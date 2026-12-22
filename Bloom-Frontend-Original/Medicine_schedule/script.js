// Har medicine ke reminder time ko alag dose ki tarah save karte hain.
const medicineList = document.querySelector("#medicineList");
const medicineModal = document.querySelector("#medicineModal");
const medicineForm = document.querySelector("#medicineForm");
const toast = document.querySelector("#toast");
const photoInput = document.querySelector("#medicinePhoto");
const photoPreviewWrap = document.querySelector("#photoPreviewWrap");
const photoPreview = document.querySelector("#photoPreview");
let medicines = [];
let selectedPhoto = "";
let editingMedicineId = null;
let alarmAudio;
let alarmInterval;
let savedSongUrl = "";
let activeReminderAudio = null;
let activeReminderMedicineId = null;
let doseSoundPreview = null;
let doseSoundPreviewUrl = "";
let selectedDoseSounds = {};
const alarmSongInput = document.querySelector("#alarmSong");
const songPreview = document.querySelector("#songPreview");

function getMedicineId(medicine) {
  return medicine.id || medicine._id;
}

function fileToDataUrl(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = function () { reject(new Error("Audio file read nahi ho payi.")); };
    reader.readAsDataURL(file);
  });
}

async function saveReminderSong(file) {
  if (file.size > 8 * 1024 * 1024) throw new Error("Audio file 8 MB se chhoti honi chahiye.");
  const response = await fetch("/api/preferences/reminder-sound", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_name: file.name, data_url: await fileToDataUrl(file) })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Reminder sound database mein save nahi hui.");
}

async function loadLegacyReminderSong() {
  return new Promise(function (resolve) {
    try {
      const request = indexedDB.open("bloom-reminder-sounds", 1);
      request.onerror = function () { resolve(null); };
      request.onsuccess = function () {
        const database = request.result;
        if (!database.objectStoreNames.contains("sounds")) { database.close(); resolve(null); return; }
        const read = database.transaction("sounds").objectStore("sounds").get("chosen-song");
        read.onsuccess = function () { database.close(); resolve(read.result || null); };
        read.onerror = function () { database.close(); resolve(null); };
      };
    } catch (_) { resolve(null); }
  });
}

async function loadReminderSong() {
  const response = await fetch("/api/preferences/reminder-sound");
  if (response.status === 404) {
    const oldFile = await loadLegacyReminderSong();
    if (oldFile) {
      await saveReminderSong(oldFile);
      setReminderSong(oldFile);
      showMessage("Purana reminder sound database mein transfer ho gaya.");
    }
    return;
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Reminder sound load nahi hui.");
  const encoded = result.data_url.split(",")[1] || "";
  const raw = atob(encoded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  setReminderSong(new File([bytes], result.file_name, { type: result.content_type }));
}

function setReminderSong(file) {
  if (savedSongUrl) URL.revokeObjectURL(savedSongUrl);
  savedSongUrl = URL.createObjectURL(file);
  songPreview.src = savedSongUrl;
  songPreview.classList.remove("hidden");
  document.querySelector("#soundStatus").textContent = "Selected: " + file.name;
}

function todayKey() {
  const date = new Date();
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function showMessage(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(function () { toast.classList.remove("show"); }, 3000);
}

function makeAlarmTone() {
  if (!alarmAudio) return;
  const oscillator = alarmAudio.createOscillator();
  const volume = alarmAudio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(880, alarmAudio.currentTime);
  volume.gain.setValueAtTime(0.0001, alarmAudio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.16, alarmAudio.currentTime + 0.03);
  volume.gain.exponentialRampToValueAtTime(0.0001, alarmAudio.currentTime + 0.45);
  oscillator.connect(volume);
  volume.connect(alarmAudio.destination);
  oscillator.start();
  oscillator.stop(alarmAudio.currentTime + 0.46);
}

function stopDoseSoundPreview() {
  if (doseSoundPreview) {
    doseSoundPreview.pause();
    doseSoundPreview.currentTime = 0;
    doseSoundPreview = null;
  }
  if (doseSoundPreviewUrl) {
    URL.revokeObjectURL(doseSoundPreviewUrl);
    doseSoundPreviewUrl = "";
  }
}

function stopAlarmSound() {
  window.clearInterval(alarmInterval);
  alarmInterval = null;
  activeReminderMedicineId = null;
  if (activeReminderAudio) {
    activeReminderAudio.pause();
    activeReminderAudio.currentTime = 0;
    activeReminderAudio = null;
  }
  stopDoseSoundPreview();
  if (songPreview) {
    songPreview.pause();
    songPreview.currentTime = 0;
  }
}

function startAlarmSound(medicine, time) {
  stopAlarmSound();
  activeReminderMedicineId = getMedicineId(medicine) ? String(getMedicineId(medicine)) : null;
  const customSound = (medicine.dose_sounds || []).find(function (sound) {
    return sound.dose_time === time && sound.data_url;
  });
  if (customSound) {
    activeReminderAudio = new Audio(customSound.data_url);
    activeReminderAudio.loop = true;
    activeReminderAudio.play().catch(function () {
      showMessage("Sound ke liye Enable alarm sound button ek baar dabao.");
    });
    return;
  }
  if (savedSongUrl) {
    songPreview.loop = true;
    songPreview.currentTime = 0;
    songPreview.play().catch(function () {
      showMessage("Sound ke liye Preview sound button ek baar dabao.");
    });
    return;
  }
  if (!alarmAudio) return;
  makeAlarmTone();
  alarmInterval = window.setInterval(makeAlarmTone, 1100);
}

function showTime(time) {
  if (!time) return "Time not set";
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

function createTimePickers() {
  document.querySelectorAll("[data-time-fields]").forEach(function (container) {
    container.innerHTML = "";
    const number = container.dataset.timeFields;
    const isRequired = number === "1";
    const hour = document.createElement("select");
    const minute = document.createElement("select");
    const period = document.createElement("select");
    hour.id = "doseHour" + number;
    minute.id = "doseMinute" + number;
    period.id = "dosePeriod" + number;
    hour.setAttribute("aria-label", "Hour for reminder " + number);
    minute.setAttribute("aria-label", "Minute for reminder " + number);
    period.setAttribute("aria-label", "AM or PM for reminder " + number);
    hour.required = isRequired;
    minute.required = isRequired;
    period.required = isRequired;

    function addOption(select, value, label) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.append(option);
    }

    addOption(hour, "", "Hour");
    for (let value = 1; value <= 12; value++) addOption(hour, String(value), String(value));
    addOption(minute, "", "Min");
    for (let value = 0; value < 60; value++) {
      const minuteText = String(value).padStart(2, "0");
      addOption(minute, minuteText, minuteText);
    }
    addOption(period, "", "AM/PM");
    addOption(period, "AM", "AM");
    addOption(period, "PM", "PM");
    container.append(hour, minute, period);
  });
}

function refreshTimeSlotButtons() {
  const second = document.querySelector("#reminderSlot2");
  const third = document.querySelector("#reminderSlot3");
  const addButton = document.querySelector("#addReminderTime");
  addButton.classList.toggle("hidden", !second.classList.contains("hidden") && !third.classList.contains("hidden"));
}

document.querySelector("#addReminderTime").addEventListener("click", function () {
  const second = document.querySelector("#reminderSlot2");
  const third = document.querySelector("#reminderSlot3");
  if (second.classList.contains("hidden")) second.classList.remove("hidden");
  else if (third.classList.contains("hidden")) third.classList.remove("hidden");
  refreshTimeSlotButtons();
});

document.querySelectorAll("[data-remove-time]").forEach(function (button) {
  button.addEventListener("click", function () {
    const number = button.dataset.removeTime;
    ["doseHour", "doseMinute", "dosePeriod"].forEach(function (prefix) {
      document.querySelector("#" + prefix + number).value = "";
    });
    clearDoseSound(number);
    document.querySelector("#reminderSlot" + number).classList.add("hidden");
    refreshTimeSlotButtons();
  });
});

function selectedTime(slot) {
  const hour = document.querySelector("#doseHour" + slot).value;
  const minute = document.querySelector("#doseMinute" + slot).value;
  const period = document.querySelector("#dosePeriod" + slot).value;
  if (!hour && !minute && !period) return "";
  if (!hour || !minute || !period) return null;

  let hour24 = Number(hour) % 12;
  if (period === "PM") hour24 += 12;
  return String(hour24).padStart(2, "0") + ":" + minute;
}

function setDoseSoundStatus(slot, message) {
  document.querySelector("#doseSoundStatus" + slot).textContent = message;
}

function clearDoseSound(slot) {
  delete selectedDoseSounds[String(slot)];
  const input = document.querySelector("#doseSound" + slot);
  if (input) input.value = "";
  setDoseSoundStatus(slot, "Default sound will play.");
}

document.querySelectorAll("[data-dose-sound-file]").forEach(function (input) {
  input.addEventListener("change", async function () {
    const slot = input.dataset.doseSoundFile;
    const file = input.files && input.files[0];
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      input.value = "";
      return showMessage("Audio file chuno, jaise MP3 ya WAV.");
    }
    if (file.size >= 2 * 1024 * 1024) {
      input.value = "";
      return showMessage("Har reminder ka audio 2 MB se chhota rakhein.");
    }
    selectedDoseSounds[slot] = { file: file, file_name: file.name, content_type: file.type };
    setDoseSoundStatus(slot, "Selected: " + file.name + " · Save changes to keep it.");
  });
});

document.querySelectorAll("[data-clear-dose-sound]").forEach(function (button) {
  button.addEventListener("click", function () { clearDoseSound(button.dataset.clearDoseSound); });
});

document.querySelectorAll("[data-preview-dose-sound]").forEach(function (button) {
  button.addEventListener("click", function () {
    const sound = selectedDoseSounds[button.dataset.previewDoseSound];
    if (!sound) return showMessage("Pehle is reminder ke liye audio chunein.");
    stopDoseSoundPreview();
    const source = sound.file ? URL.createObjectURL(sound.file) : sound.data_url;
    doseSoundPreviewUrl = sound.file ? source : "";
    doseSoundPreview = new Audio(source);
    if (sound.file) doseSoundPreview.addEventListener("ended", stopDoseSoundPreview);
    doseSoundPreview.play().catch(function () { showMessage("Audio preview start nahi hua."); });
  });
});

function getTimes(medicine) {
  if (Array.isArray(medicine.dose_times) && medicine.dose_times.length) return medicine.dose_times;
  return medicine.dose_time ? [medicine.dose_time] : [];
}

function getMedicineDays(medicine) {
  return Array.isArray(medicine.days_of_week) && medicine.days_of_week.length
    ? medicine.days_of_week
    : [0, 1, 2, 3, 4, 5, 6];
}

function isScheduledToday(medicine) {
  return getMedicineDays(medicine).includes(new Date().getDay());
}

function describeMedicineDays(medicine) {
  const english = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hindi = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
  const names = localStorage.getItem("bloom-language") === "hi" ? hindi : english;
  return getMedicineDays(medicine).slice().sort(function (a, b) { return a - b; }).map(function (day) { return names[day]; }).join(", ");
}

function getDoseStatus(medicine, time) {
  const history = Array.isArray(medicine.dose_history) ? medicine.dose_history : [];
  const record = history.find(function (entry) { return entry.date === todayKey() && entry.dose_time === time; });
  return record ? record.status : "";
}

function getFinishDate(medicine) {
  let remaining = Number(medicine.stock_remaining ?? medicine.stock_initial ?? 0);
  const units = Number(medicine.units_per_dose || 1);
  const times = getTimes(medicine).slice().sort();
  if (remaining <= 0 || units <= 0 || !times.length) return "No tablets left";

  const date = new Date();
  date.setHours(0, 0, 0, 0);
  for (let day = 0; day < 370; day++) {
    const dateKey = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    if (!getMedicineDays(medicine).includes(date.getDay())) {
      date.setDate(date.getDate() + 1);
      continue;
    }
    for (const time of times) {
      if (dateKey === todayKey() && getDoseStatus(medicine, time)) continue;
      if (remaining < units) {
        return "Estimated finish: " + date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
      }
      remaining -= units;
      if (remaining === 0) {
        return "Estimated finish: " + date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
      }
    }
    date.setDate(date.getDate() + 1);
  }
  return "Finish date unavailable";
}

function updateSummary() {
  const slots = [];
  medicines.forEach(function (medicine) {
    if (!isScheduledToday(medicine)) return;
    getTimes(medicine).forEach(function (time) {
      slots.push({ medicine: medicine, time: time, status: getDoseStatus(medicine, time) });
    });
  });
  document.querySelector("#scheduledCount").textContent = slots.length;
  document.querySelector("#takenCount").textContent = slots.filter(function (slot) { return slot.status; }).length;
  const pending = slots.filter(function (slot) { return !slot.status; }).sort(function (a, b) { return a.time.localeCompare(b.time); })[0];
  const isHindi = localStorage.getItem("bloom-language") === "hi";
  document.querySelector("#nextDose").textContent = pending
    ? showTime(pending.time)
    : slots.length ? (isHindi ? "सब दर्ज हैं" : "All recorded")
      : (isHindi ? "आज दवा लेने का दिन नहीं है" : "No doses scheduled today");
}

function doseButton(text, className, medicine, time, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.addEventListener("click", function () { recordDose(medicine, time, action); });
  return button;
}

function displayMedicines() {
  medicineList.innerHTML = "";
  if (!medicines.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "Abhi koi medicine add nahi hai. Add medicine button dabao.";
    medicineList.append(empty);
    updateSummary();
    return;
  }

  medicines.forEach(function (medicine) {
    const card = document.createElement("article");
    card.className = "medicine-card";
    const top = document.createElement("div");
    top.className = "medicine-top";
    if (medicine.photo_data) {
      const photo = document.createElement("img");
      photo.className = "medicine-photo";
      photo.src = medicine.photo_data;
      photo.alt = medicine.name + " photo";
      top.append(photo);
    } else {
      const icon = document.createElement("span");
      icon.className = "medicine-symbol";
      icon.textContent = "💊";
      top.append(icon);
    }
    const info = document.createElement("div");
    info.className = "medicine-info";
    const name = document.createElement("h3");
    name.textContent = medicine.name;
    const nameRow = document.createElement("div");
    nameRow.className = "medicine-title-row";
    nameRow.append(name);
    if (activeReminderMedicineId && activeReminderMedicineId === String(getMedicineId(medicine))) {
      const stopButton = document.createElement("button");
      stopButton.type = "button";
      stopButton.className = "inline-stop-alarm";
      stopButton.textContent = localStorage.getItem("bloom-language") === "hi" ? "अलार्म बंद करें" : "Stop alarm";
      stopButton.setAttribute("aria-label", stopButton.textContent);
      stopButton.addEventListener("click", function () {
        stopAlarmSound();
        displayMedicines();
      });
      nameRow.append(stopButton);
    }
    const dose = document.createElement("p");
    dose.textContent = medicine.dose;
    const stock = document.createElement("p");
    stock.className = "stock-line";
    stock.textContent = Number(medicine.stock_remaining ?? medicine.stock_initial ?? 0) + " tablet(s) left · " + getFinishDate(medicine);
    const days = document.createElement("p");
    days.className = "stock-line";
    days.textContent = (localStorage.getItem("bloom-language") === "hi" ? "दिन: " : "Days: ") + describeMedicineDays(medicine);
    info.append(nameRow, dose, stock, days);
    if (medicine.note) {
      const note = document.createElement("p");
      note.textContent = medicine.note;
      info.append(note);
    }
    top.append(info);
    card.append(top);

    const doseList = document.createElement("div");
    doseList.className = "dose-list";
    if (!isScheduledToday(medicine)) {
      const offDay = document.createElement("p");
      offDay.className = "field-help";
      offDay.textContent = localStorage.getItem("bloom-language") === "hi" ? "आज दवा लेने का दिन नहीं है।" : "No doses scheduled today";
      doseList.append(offDay);
    } else getTimes(medicine).slice().sort().forEach(function (time) {
      const doseRow = document.createElement("div");
      doseRow.className = "dose-row";
      const timeLabel = document.createElement("strong");
      timeLabel.textContent = showTime(time);
      doseRow.append(timeLabel);
      const status = getDoseStatus(medicine, time);
      if (status) {
        const saved = document.createElement("span");
        saved.className = "recorded-status " + status;
        saved.textContent = status === "taken" ? "✓ Taken" : "Skipped";
        doseRow.append(saved);
      } else {
        doseRow.append(
          doseButton("Taken", "status-button taken-button", medicine, time, "taken"),
          doseButton("Skip", "status-button skip-button", medicine, time, "skip")
        );
      }
      doseList.append(doseRow);
    });
    card.append(doseList);
    const actions = document.createElement("div");
    actions.className = "medicine-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "secondary-button";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", function () { openEditMedicine(medicine); });
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "text-button";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", function () { deleteMedicine(medicine); });
    actions.append(editButton, deleteButton);
    card.append(actions);
    medicineList.append(card);
  });
  updateSummary();
}

async function loadMedicines() {
  try {
    const response = await fetch("/api/medicines");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Medicines load nahi hui.");
    medicines = Array.isArray(result) ? result : [];
    displayMedicines();
  } catch (error) {
    medicineList.textContent = "Medicines load nahi hui. Page refresh karke phir try karein.";
    showMessage(error.message);
  }
}

async function recordDose(medicine, time, action) {
  try {
    const response = await fetch("/api/medicines/" + encodeURIComponent(getMedicineId(medicine)), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: action, date: todayKey(), dose_time: time })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Dose save nahi hui.");
    const index = medicines.findIndex(function (entry) { return String(getMedicineId(entry)) === String(getMedicineId(medicine)); });
    if (index !== -1) medicines[index] = result;
    displayMedicines();
    showMessage(action === "taken" ? showTime(time) + " wali dose taken record hui." : showTime(time) + " wali dose skip record hui.");
  } catch (error) {
    showMessage(error.message);
  }
}

function resizePhoto(file) {
  return new Promise(function (resolve, reject) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = function () {
      const scale = Math.min(1, 900 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Photo khul nahi payi.")); };
    image.src = url;
  });
}

photoInput.addEventListener("change", async function () {
  const file = photoInput.files && photoInput.files[0];
  if (!file) return;
  try {
    selectedPhoto = await resizePhoto(file);
    photoPreview.src = selectedPhoto;
    photoPreviewWrap.classList.remove("hidden");
  } catch (error) { showMessage(error.message); }
});

document.querySelector("#removePhoto").addEventListener("click", function () {
  selectedPhoto = "";
  photoInput.value = "";
  photoPreview.src = "";
  photoPreviewWrap.classList.add("hidden");
});

function setFormTime(slot, value) {
  const [hour24, minute] = value.split(":").map(Number);
  document.querySelector("#doseHour" + slot).value = String(hour24 % 12 || 12);
  document.querySelector("#doseMinute" + slot).value = String(minute).padStart(2, "0");
  document.querySelector("#dosePeriod" + slot).value = hour24 >= 12 ? "PM" : "AM";
}

function resetMedicineForm() {
  editingMedicineId = null;
  selectedDoseSounds = {};
  stopDoseSoundPreview();
  medicineForm.reset();
  [1, 2, 3].forEach(function (slot) {
    setDoseSoundStatus(slot, "Default sound will play.");
  });
  document.querySelector("#medicineDose").value = "1 tablet";
  selectedPhoto = "";
  photoPreview.src = "";
  photoPreviewWrap.classList.add("hidden");
  createTimePickers();
  document.querySelector("#reminderSlot2").classList.add("hidden");
  document.querySelector("#reminderSlot3").classList.add("hidden");
  document.querySelector("#medicineModalTitle").textContent = "Add a medicine";
  document.querySelector("#saveMedicineButton").textContent = "Save medicine and times";
  document.querySelector("#stockCount").min = "1";
  refreshTimeSlotButtons();
}

function openEditMedicine(medicine) {
  resetMedicineForm();
  editingMedicineId = getMedicineId(medicine);
  document.querySelector("#medicineModalTitle").textContent = "Edit medicine";
  document.querySelector("#saveMedicineButton").textContent = "Save changes";
  document.querySelector("#stockCount").min = "0";
  document.querySelector("#medicineName").value = medicine.name || "";
  document.querySelector("#medicineDose").value = medicine.dose || "1 tablet";
  document.querySelector("#medicineNote").value = medicine.note || "";
  document.querySelector("#stockCount").value = String(medicine.stock_remaining ?? medicine.stock_initial ?? 0);
  const scheduledDays = getMedicineDays(medicine);
  document.querySelectorAll("[data-dose-day]").forEach(function (checkbox) {
    checkbox.checked = scheduledDays.includes(Number(checkbox.value));
  });
  getTimes(medicine).forEach(function (time, index) {
    const slot = index + 1;
    if (slot > 1) document.querySelector("#reminderSlot" + slot).classList.remove("hidden");
    setFormTime(slot, time);
    const sound = (medicine.dose_sounds || []).find(function (entry) { return entry.dose_time === time; });
    if (sound) {
      selectedDoseSounds[String(slot)] = sound;
      setDoseSoundStatus(slot, "Saved: " + sound.file_name);
    }
  });
  selectedPhoto = medicine.photo_data || "";
  if (selectedPhoto) {
    photoPreview.src = selectedPhoto;
    photoPreviewWrap.classList.remove("hidden");
  }
  refreshTimeSlotButtons();
  medicineModal.classList.add("open");
}

async function deleteMedicine(medicine) {
  if (!window.confirm("Delete " + medicine.name + " and its dose history?")) return;
  try {
    const response = await fetch("/api/medicines/" + encodeURIComponent(getMedicineId(medicine)), { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Medicine delete nahi hui.");
    await loadMedicines();
    showMessage("Medicine aur uski dose history delete ho gayi.");
  } catch (error) { showMessage(error.message); }
}

document.querySelector("#addMedicine").addEventListener("click", function () {
  resetMedicineForm();
  medicineModal.classList.add("open");
});
document.querySelector("#closeModal").addEventListener("click", function () {
  medicineModal.classList.remove("open");
  resetMedicineForm();
});
medicineModal.addEventListener("click", function (event) {
  if (event.target === medicineModal) {
    medicineModal.classList.remove("open");
    resetMedicineForm();
  }
});

medicineForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const chosenTimes = [1, 2, 3].map(selectedTime);
  if (chosenTimes.some(function (time) { return time === null; })) {
    return showMessage("Har reminder ke hour, minute aur AM/PM tino chuno.");
  }
  const doseTimes = chosenTimes.filter(Boolean);
  if (!doseTimes.length) return showMessage("Kam se kam ek reminder time chuno.");
  if (new Set(doseTimes).size !== doseTimes.length) return showMessage("Har reminder ka time alag rakho.");
  const daysOfWeek = Array.from(document.querySelectorAll("[data-dose-day]:checked"), function (checkbox) { return Number(checkbox.value); });
  if (!daysOfWeek.length) return showMessage("Kam se kam ek din chuno.");

  try {
    const doseSounds = [];
    for (let slot = 1; slot <= 3; slot += 1) {
      const time = selectedTime(slot);
      const sound = selectedDoseSounds[String(slot)];
      if (!time || !sound) continue;
      doseSounds.push({
        dose_time: time,
        file_name: sound.file_name,
        content_type: sound.content_type,
        data_url: sound.file ? await fileToDataUrl(sound.file) : sound.data_url
      });
    }

    const medicineData = {
      name: document.querySelector("#medicineName").value.trim(),
      dose: document.querySelector("#medicineDose").value.trim(),
      dose_times: doseTimes,
      days_of_week: daysOfWeek,
      dose_sounds: doseSounds,
      stock_count: Number(document.querySelector("#stockCount").value),
      units_per_dose: 1,
      photo_data: selectedPhoto,
      note: document.querySelector("#medicineNote").value.trim()
    };

    if (!editingMedicineId && medicineData.stock_count < 1) return showMessage("Add karte waqt stock kam se kam 1 hona chahiye.");
    const response = await fetch(editingMedicineId
      ? "/api/medicines/" + encodeURIComponent(editingMedicineId)
      : "/api/medicines", {
      method: editingMedicineId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(medicineData)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Medicine save nahi hui.");
    const wasEditing = Boolean(editingMedicineId);
    medicineModal.classList.remove("open");
    resetMedicineForm();
    await loadMedicines();
    showMessage(wasEditing ? "Medicine changes database mein save ho gaye." : "Medicine aur reminder times database mein save ho gaye.");
  } catch (error) { showMessage(error.message); }
});

function showDueReminder(medicine, time) {
  const alertCard = document.querySelector("#dueAlert");
  document.querySelector("#alertName").textContent = medicine.name + " is due";
  document.querySelector("#alertDetails").textContent = medicine.dose + " · " + showTime(time);
  const photo = document.querySelector("#alertPhoto");
  if (medicine.photo_data) { photo.src = medicine.photo_data; photo.classList.remove("hidden"); }
  else photo.classList.add("hidden");
  alertCard.classList.remove("hidden");
  startAlarmSound(medicine, time);
  displayMedicines();
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("Matrillo medicine reminder", { body: medicine.name + " · " + showTime(time), icon: medicine.photo_data || undefined });
  }
}

function checkReminders() {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  medicines.forEach(function (medicine) {
    if (!isScheduledToday(medicine)) return;
    getTimes(medicine).forEach(function (time) {
      if (getDoseStatus(medicine, time)) return;
      const [hour, minute] = time.split(":").map(Number);
      const reminderMinutes = hour * 60 + minute;
      const key = "bloom-dose-reminder-" + getMedicineId(medicine) + "-" + time + "-" + todayKey();
      if (currentMinutes > reminderMinutes) {
        if (!localStorage.getItem(key)) localStorage.setItem(key, "expired");
        return;
      }
      if (currentMinutes < reminderMinutes) return;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "shown");
        showDueReminder(medicine, time);
      }
    });
  });
}

document.querySelector("#enableNotifications").addEventListener("click", async function () {
  if (!("Notification" in window)) return showMessage("Is browser mein notifications available nahi hain.");
  const permission = await Notification.requestPermission();
  showMessage(permission === "granted" ? "Browser notifications allow ho gaye." : "Browser settings mein notifications allow karo.");
});
document.querySelector("#enableAlarmSound").addEventListener("click", async function () {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error("Is browser mein alarm sound support nahi hai.");
    alarmAudio = alarmAudio || new AudioContext();
    await alarmAudio.resume();
    makeAlarmTone();
    showMessage("Alarm sound enabled. Reminder aane par sound bajega.");
  } catch (error) {
    showMessage(error.message || "Sound enable nahi hua. Browser volume check karo.");
  }
});
alarmSongInput.addEventListener("change", async function () {
  const file = alarmSongInput.files && alarmSongInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("audio/")) return showMessage("Audio file chuno, jaise MP3 ya WAV.");
  try {
    await saveReminderSong(file);
    setReminderSong(file);
    songPreview.loop = false;
    showMessage("Aapka reminder song database mein save ho gaya.");
  } catch (error) {
    showMessage(error.message || "Audio save nahi hua.");
  }
});
document.querySelector("#previewSong").addEventListener("click", async function () {
  if (savedSongUrl) {
    songPreview.loop = false;
    songPreview.currentTime = 0;
    songPreview.play().catch(function () { showMessage("Audio preview start nahi hua."); });
    return;
  }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return showMessage("Is browser mein audio supported nahi hai.");
  alarmAudio = alarmAudio || new AudioContext();
  await alarmAudio.resume();
  makeAlarmTone();
});
document.querySelector("#testReminder").addEventListener("click", async function () {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (AudioContext) {
    alarmAudio = alarmAudio || new AudioContext();
    try { await alarmAudio.resume(); } catch (_) {}
  }
  const medicine = medicines[0] || { name: "Test medicine", dose: "Reminder test" };
  showDueReminder(medicine, getTimes(medicine)[0] || "09:00");
  showMessage("Reminder test: alert, sound aur allowed notification check karein.");
});
document.querySelector("#resetSong").addEventListener("click", async function () {
  try {
    const response = await fetch("/api/preferences/reminder-sound", { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Sound setting reset nahi hui.");
    if (savedSongUrl) URL.revokeObjectURL(savedSongUrl);
    savedSongUrl = "";
    songPreview.pause();
    songPreview.removeAttribute("src");
    songPreview.classList.add("hidden");
    alarmSongInput.value = "";
    document.querySelector("#soundStatus").textContent = "Default Matrillo tone selected.";
    showMessage("Default tone wapas select ho gaya.");
  } catch (error) { showMessage(error.message || "Sound setting reset nahi hui."); }
});
document.querySelector("#closeAlert").addEventListener("click", function () {
  stopAlarmSound();
  document.querySelector("#dueAlert").classList.add("hidden");
  displayMedicines();
});
document.querySelector("#todayLabel").textContent = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
createTimePickers();
refreshTimeSlotButtons();
loadReminderSong().catch(function () { showMessage("Saved reminder sound load nahi hua."); });
loadMedicines().then(function () { checkReminders(); setInterval(checkReminders, 15000); });
