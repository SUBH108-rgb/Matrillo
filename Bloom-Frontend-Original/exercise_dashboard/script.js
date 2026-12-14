// Each activity has its own daily time, notification and optional alarm file.
const exerciseList = document.querySelector("#exerciseList");
const starterList = document.querySelector("#starterList");
const modal = document.querySelector("#exerciseModal");
const form = document.querySelector("#exerciseForm");
const soundInput = document.querySelector("#exerciseSound");
const soundStatus = document.querySelector("#soundStatus");
const formStatus = document.querySelector("#formStatus");
const pageStatus = document.querySelector("#pageStatus");
const alertList = document.querySelector("#activeAlerts");

const starterExercises = [
  { name: "Gentle Walking", duration: "10–15 minutes" },
  { name: "Pregnancy Yoga", duration: "10 minutes" },
  { name: "Deep Breathing", duration: "5 minutes" },
  { name: "Gentle Stretching", duration: "5 minutes" }
];

let exercises = [];
let editingExercise = null;
let selectedSoundFile = null;
let removeSavedSound = false;
let alarmContext = null;
let previewAudio = null;
let previewObjectUrl = "";
const activeAlarms = new Map();

function showPageStatus(message, isError) {
  pageStatus.textContent = message || "";
  pageStatus.classList.toggle("error", Boolean(isError));
}

async function apiRequest(url, options) {
  const response = await fetch(url, Object.assign({ credentials: "same-origin" }, options || {}));
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Request could not be completed.");
  return result;
}

function formatTime(value) {
  if (!value) return "No time set";
  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function syncLanguage() {
  try {
    if (window.applyBloomLanguage) window.applyBloomLanguage(localStorage.getItem("bloom-language") || "en");
  } catch (_) {}
}

function updateCounts() {
  document.querySelector("#exerciseCount").textContent = String(exercises.length);
  document.querySelector("#reminderCount").textContent = String(exercises.filter(item => item.reminderEnabled).length);
}

function renderExercises() {
  exerciseList.replaceChildren();
  if (!exercises.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No activities added yet. Add one from the starter list or make your own.";
    exerciseList.append(empty);
    updateCounts();
    syncLanguage();
    return;
  }

  exercises.forEach(exercise => {
    const card = document.createElement("article");
    card.className = "exercise-card";
    const top = document.createElement("div");
    top.className = "exercise-card-top";
    const heading = document.createElement("h3");
    heading.textContent = exercise.name;
    const duration = document.createElement("p");
    duration.textContent = exercise.duration;
    const details = document.createElement("div");
    details.append(heading, duration);
    const reminder = document.createElement("span");
    reminder.className = "pill" + (exercise.reminderEnabled ? "" : " off");
    reminder.textContent = exercise.reminderEnabled ? "Daily · " + formatTime(exercise.reminderTime) : "Reminder off";
    top.append(details, reminder);
    card.append(top);

    const sound = document.createElement("p");
    sound.textContent = exercise.hasSound ? "Alarm: " + exercise.soundName : "Alarm: default tone";
    card.append(sound);
    const actions = document.createElement("div");
    actions.className = "exercise-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openEdit(exercise));
    const test = document.createElement("button");
    test.type = "button";
    test.textContent = "Test alarm";
    test.addEventListener("click", () => triggerAlarm(exercise));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteExercise(exercise));
    actions.append(edit, test, remove);
    card.append(actions);
    exerciseList.append(card);
  });
  updateCounts();
  syncLanguage();
}

function renderStarters() {
  starterList.replaceChildren();
  starterExercises.forEach(item => {
    const row = document.createElement("div");
    row.className = "starter-row";
    const name = document.createElement("strong");
    name.textContent = item.name;
    const duration = document.createElement("span");
    duration.textContent = item.duration;
    const add = document.createElement("button");
    add.type = "button";
    add.textContent = "Add to plan";
    add.addEventListener("click", () => openNew(item.name, item.duration));
    row.append(name, duration, add);
    starterList.append(row);
  });
  syncLanguage();
}

async function loadExercises() {
  try {
    exercises = await apiRequest("/api/pregnancy-exercises");
    exercises = Array.isArray(exercises) ? exercises : [];
    renderExercises();
    showPageStatus("");
  } catch (error) {
    exerciseList.replaceChildren();
    const message = document.createElement("p");
    message.className = "empty-state";
    message.textContent = error.message || "Exercise plan could not be loaded.";
    exerciseList.append(message);
    showPageStatus("Exercise plan load nahi hua. Server connection check karein.", true);
  }
}

function stopPreview() {
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.currentTime = 0;
    previewAudio = null;
  }
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = "";
  }
}

function stopAlarm(id) {
  const active = activeAlarms.get(String(id));
  if (active) {
    if (active.audio) {
      active.audio.pause();
      active.audio.currentTime = 0;
    }
    if (active.interval) window.clearInterval(active.interval);
    if (active.objectUrl) URL.revokeObjectURL(active.objectUrl);
    activeAlarms.delete(String(id));
  }
  const alert = alertList.querySelector('[data-alarm-id="' + String(id) + '"]');
  if (alert) alert.remove();
}

function playDefaultBeep() {
  if (!alarmContext || alarmContext.state !== "running") return;
  const oscillator = alarmContext.createOscillator();
  const volume = alarmContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(740, alarmContext.currentTime);
  volume.gain.setValueAtTime(0.0001, alarmContext.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.12, alarmContext.currentTime + 0.03);
  volume.gain.exponentialRampToValueAtTime(0.0001, alarmContext.currentTime + 0.38);
  oscillator.connect(volume);
  volume.connect(alarmContext.destination);
  oscillator.start();
  oscillator.stop(alarmContext.currentTime + 0.4);
}

function showAlarmCard(exercise, alarmId) {
  const card = document.createElement("article");
  card.className = "alarm-alert";
  card.dataset.alarmId = String(alarmId);
  const details = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = exercise.name + " reminder";
  const info = document.createElement("span");
  info.textContent = exercise.duration + " · " + formatTime(exercise.reminderTime);
  details.append(name, info);
  const stop = document.createElement("button");
  stop.type = "button";
  stop.textContent = "Stop alarm";
  stop.addEventListener("click", () => stopAlarm(alarmId));
  card.append(details, stop);
  alertList.append(card);
}

function triggerAlarm(exercise, options = {}) {
  const alarmId = options.alarmId || exercise.id || "exercise-preview";
  stopAlarm(alarmId);
  stopPreview();
  const active = { audio: null, interval: null, objectUrl: options.objectUrl || "" };
  const soundUrl = options.soundUrl || (exercise.hasSound
    ? "/api/pregnancy-exercises/" + encodeURIComponent(exercise.id) + "/sound"
    : "");
  if (soundUrl) {
    active.audio = new Audio(soundUrl);
    active.audio.loop = true;
    active.audio.play().catch(() => {
      document.querySelector("#notificationStatus").textContent = "Sound play nahi hua—Enable alarm sound dabayein.";
    });
  } else if (alarmContext && alarmContext.state === "running") {
    playDefaultBeep();
    active.interval = window.setInterval(playDefaultBeep, 1100);
  }
  activeAlarms.set(String(alarmId), active);
  showAlarmCard(exercise, alarmId);
  if ("Notification" in window && Notification.permission === "granted" && options.notify !== false) {
    new Notification("Matrillo · Exercise reminder", {
      body: exercise.name + " · " + exercise.duration + (exercise.reminderTime ? " · " + formatTime(exercise.reminderTime) : ""),
      tag: "exercise-" + String(alarmId)
    });
  }
}

function localDayKey() {
  const date = new Date();
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function checkExerciseReminders() {
  const now = new Date();
  const currentTime = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  exercises.forEach(exercise => {
    if (!exercise.reminderEnabled || !exercise.reminderTime || exercise.reminderTime !== currentTime) return;
    const key = "matrillo-exercise-reminder-" + exercise.id + "-" + localDayKey();
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "shown");
    } catch (_) {}
    triggerAlarm(exercise);
  });
}

function resetForm() {
  stopPreview();
  form.reset();
  editingExercise = null;
  selectedSoundFile = null;
  removeSavedSound = false;
  formStatus.textContent = "";
  formStatus.classList.remove("error");
  soundStatus.textContent = "Default alarm tone will play. Custom audio must be under 2 MB.";
  document.querySelector("#modalTitle").textContent = "Add exercise";
  document.querySelector("#saveExercise").textContent = "Save exercise";
  document.querySelector("#reminderEnabled").checked = true;
}

function openNew(name, duration) {
  resetForm();
  if (name) document.querySelector("#exerciseName").value = name;
  if (duration) document.querySelector("#exerciseDuration").value = duration;
  modal.classList.add("open");
}

function openEdit(exercise) {
  resetForm();
  editingExercise = exercise;
  document.querySelector("#modalTitle").textContent = "Edit exercise";
  document.querySelector("#saveExercise").textContent = "Save changes";
  document.querySelector("#exerciseName").value = exercise.name;
  document.querySelector("#exerciseDuration").value = exercise.duration;
  document.querySelector("#exerciseTime").value = exercise.reminderTime || "";
  document.querySelector("#reminderEnabled").checked = exercise.reminderEnabled;
  soundStatus.textContent = exercise.hasSound ? "Saved alarm: " + exercise.soundName : "Default alarm tone will play.";
  modal.classList.add("open");
}

async function deleteExercise(exercise) {
  if (!window.confirm("Delete this exercise reminder and its alarm sound?")) return;
  try {
    stopAlarm(exercise.id);
    await apiRequest("/api/pregnancy-exercises/" + encodeURIComponent(exercise.id), { method: "DELETE" });
    await loadExercises();
  } catch (error) {
    showPageStatus(error.message || "Exercise could not be deleted.", true);
  }
}

document.querySelector("#addExercise").addEventListener("click", () => openNew());
document.querySelector("#closeModal").addEventListener("click", () => { modal.classList.remove("open"); resetForm(); });
modal.addEventListener("click", event => {
  if (event.target === modal) { modal.classList.remove("open"); resetForm(); }
});

soundInput.addEventListener("change", () => {
  const file = soundInput.files && soundInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("audio/")) {
    soundInput.value = "";
    formStatus.classList.add("error");
    return formStatus.textContent = "Audio file chunein, jaise MP3 ya WAV.";
  }
  if (file.size >= 2 * 1024 * 1024) {
    soundInput.value = "";
    formStatus.classList.add("error");
    return formStatus.textContent = "Custom alarm 2 MB se chhota hona chahiye.";
  }
  selectedSoundFile = file;
  removeSavedSound = false;
  soundStatus.textContent = "Selected: " + file.name + " · Save changes to keep it.";
  formStatus.textContent = "";
  formStatus.classList.remove("error");
});

document.querySelector("#defaultSound").addEventListener("click", () => {
  selectedSoundFile = null;
  soundInput.value = "";
  removeSavedSound = Boolean(editingExercise && editingExercise.hasSound);
  soundStatus.textContent = "Default alarm tone will play after you save.";
});

document.querySelector("#previewSound").addEventListener("click", () => {
  stopPreview();
  if (selectedSoundFile) {
    previewObjectUrl = URL.createObjectURL(selectedSoundFile);
    previewAudio = new Audio(previewObjectUrl);
  } else if (editingExercise && editingExercise.hasSound && !removeSavedSound) {
    previewAudio = new Audio("/api/pregnancy-exercises/" + encodeURIComponent(editingExercise.id) + "/sound");
  } else {
    if (!alarmContext) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      alarmContext = new AudioContext();
    }
    alarmContext.resume().then(playDefaultBeep).catch(() => {});
    return;
  }
  previewAudio.play().catch(() => { formStatus.textContent = "Sound preview start nahi hua."; });
});

document.querySelector("#testAlarm").addEventListener("click", () => {
  const exercise = {
    id: editingExercise ? editingExercise.id : "exercise-form-preview",
    name: document.querySelector("#exerciseName").value.trim() || "Exercise",
    duration: document.querySelector("#exerciseDuration").value.trim() || "Reminder test",
    reminderTime: document.querySelector("#exerciseTime").value,
    hasSound: selectedSoundFile ? false : Boolean(editingExercise && editingExercise.hasSound && !removeSavedSound)
  };
  let soundUrl = "";
  if (selectedSoundFile) soundUrl = URL.createObjectURL(selectedSoundFile);
  triggerAlarm(exercise, { alarmId: "exercise-form-test", soundUrl: soundUrl || undefined, objectUrl: soundUrl });
});

document.querySelector("#reminderEnabled").addEventListener("change", event => {
  document.querySelector("#exerciseTime").required = event.target.checked;
});

document.querySelector("#allowNotifications").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    document.querySelector("#notificationStatus").textContent = "Is browser mein notifications available nahi hain.";
    return;
  }
  const permission = await Notification.requestPermission();
  document.querySelector("#notificationStatus").textContent = permission === "granted"
    ? "Exercise notifications allowed."
    : "Browser settings mein notifications allow karein.";
});

document.querySelector("#enableAlarms").addEventListener("click", async () => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    document.querySelector("#notificationStatus").textContent = "Is browser mein alarm audio supported nahi hai.";
    return;
  }
  alarmContext = alarmContext || new AudioContext();
  try {
    await alarmContext.resume();
    playDefaultBeep();
    document.querySelector("#notificationStatus").textContent = "Alarm sound enabled.";
  } catch (_) {
    document.querySelector("#notificationStatus").textContent = "Alarm enable nahi hua. Browser audio settings check karein.";
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const reminderEnabled = document.querySelector("#reminderEnabled").checked;
  const reminderTime = document.querySelector("#exerciseTime").value;
  if (reminderEnabled && !reminderTime) {
    formStatus.classList.add("error");
    formStatus.textContent = "Reminder on hai—pehle daily time chunein.";
    return;
  }

  const saveButton = document.querySelector("#saveExercise");
  saveButton.disabled = true;
  formStatus.classList.remove("error");
  formStatus.textContent = "Saving…";
  try {
    const payload = {
      name: document.querySelector("#exerciseName").value.trim(),
      duration: document.querySelector("#exerciseDuration").value.trim(),
      reminderTime,
      reminderEnabled,
      removeSound: removeSavedSound
    };
    if (selectedSoundFile) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Audio file read nahi ho payi."));
        reader.readAsDataURL(selectedSoundFile);
      });
      payload.sound = {
        fileName: selectedSoundFile.name,
        contentType: selectedSoundFile.type,
        data: dataUrl.split(",")[1]
      };
    }
    await apiRequest(editingExercise
      ? "/api/pregnancy-exercises/" + encodeURIComponent(editingExercise.id)
      : "/api/pregnancy-exercises", {
      method: editingExercise ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    modal.classList.remove("open");
    resetForm();
    await loadExercises();
    showPageStatus("Exercise reminder saved.");
  } catch (error) {
    formStatus.classList.add("error");
    formStatus.textContent = error.message || "Exercise reminder could not be saved.";
  } finally {
    saveButton.disabled = false;
  }
});

async function startPage() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!response.ok) { location.href = "../login/index.html"; return; }
    const account = await response.json();
    if (account.user?.role !== "patient") {
      location.href = account.user?.role === "doctor" ? "../doctor/index.html" : "../family/index.html";
      return;
    }
    renderStarters();
    await loadExercises();
    checkExerciseReminders();
    window.setInterval(checkExerciseReminders, 15000);
  } catch (_) {
    location.href = "../login/index.html";
  }
}

startPage();
