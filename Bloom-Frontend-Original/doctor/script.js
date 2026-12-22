// Patient ne invite code se jo details share ki hain, unhe doctor view mein dikhate hain.
const connectCard = document.querySelector("#doctorConnectCard");
const connectForm = document.querySelector("#doctorConnectForm");
const connectMessage = document.querySelector("#doctorConnectMessage");
const patientCard = document.querySelector("#doctorPatientCard");
const dashboardGrid = document.querySelector("#doctorDashboardGrid");
const medicineBox = document.querySelector("#medicineList");
const symptomBox = document.querySelector("#symptomList");
const clinicBox = document.querySelector("#clinicInfo");
const clinicCall = document.querySelector("#clinicCall");

document.querySelector("#roleLogout").addEventListener("click", async function () {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.href = "../login/index.html";
});

function showConnectMessage(message) {
  connectMessage.textContent = message;
}

function addEmptyMessage(box, message) {
  box.innerHTML = "";
  const text = document.createElement("p");
  text.className = "empty";
  text.textContent = message;
  box.append(text);
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleString([], {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
  });
}

function formatDoseDate(value) {
  if (!value) return "Date not recorded";
  return new Date(value + "T00:00:00Z").toLocaleDateString("en-IN", { timeZone: "UTC" });
}

async function requestJson(url, options) {
  const response = await fetch(url, { cache: "no-store", credentials: "same-origin", ...options });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request poori nahi hui.");
  return result;
}

function showProfile(shared) {
  const name = shared.patientName || "Patient";
  document.querySelector(".patient-avatar").textContent = name.charAt(0).toUpperCase();
  document.querySelector(".patient-details h2").textContent = name;
  document.querySelector(".patient-details p:last-child").textContent =
    shared.pregnancyWeek ? "Pregnancy week " + shared.pregnancyWeek : "Pregnancy week share nahi ki gayi.";
}

function showMedicines(summary) {
  medicineBox.innerHTML = "";
  if (!summary) {
    addEmptyMessage(medicineBox, "Patient ne medicine details share nahi ki hain.");
    return;
  }

  const summaryRow = document.createElement("p");
  summaryRow.className = "small-note";
  summaryRow.textContent = summary.historyOnly
    ? "Recorded Taken/Skipped entries from the past " + (summary.historyDays || 90) + " days. Today's status is not shown here."
    : summary.count + " medicine(s); " + summary.takenToday + " of " + summary.dosesToday + " doses marked taken today.";
  medicineBox.append(summaryRow);

  const statusLabels = { taken: "Taken", skip: "Skipped", pending: "Pending" };
  (summary.items || []).forEach(function (medicine) {
    const row = document.createElement("div");
    row.className = "medicine-row medicine-detail-row";
    const icon = document.createElement("span");
    icon.className = "row-icon";
    icon.textContent = "💊";
    const info = document.createElement("div");
    info.className = "row-main";
    const title = document.createElement("strong");
    title.textContent = medicine.name + (medicine.dose ? " (" + medicine.dose + ")" : "");
    info.append(title);

    (medicine.history || []).forEach(function (dose) {
      const detail = document.createElement("small");
      detail.textContent = formatDoseDate(dose.date) + " · " + dose.time + " — " + (dose.status === "taken" ? "Taken" : "Skipped");
      info.append(detail);
    });

    if (!(medicine.history || []).length) {
      const detail = document.createElement("small");
      detail.textContent = "No Taken/Skipped entries recorded in the past 90 days.";
      info.append(detail);
    }
    row.append(icon, info);
    medicineBox.append(row);
  });

  const note = document.createElement("p");
  note.className = "small-note";
  note.textContent = "Past 90 days of patient-marked Taken and Skipped entries are shown. Not marked does not confirm whether a dose was taken.";
  medicineBox.append(note);
}

function showSymptoms(symptoms) {
  symptomBox.innerHTML = "";
  if (!symptoms) {
    addEmptyMessage(symptomBox, "Patient ne symptom details share nahi ki hain.");
    return;
  }
  if (!symptoms.length) {
    addEmptyMessage(symptomBox, "Patient ne abhi symptom entries add nahi ki hain.");
    return;
  }

  symptoms.slice(0, 4).forEach(function (entry) {
    const row = document.createElement("div");
    row.className = "symptom-row";
    const icon = document.createElement("span");
    icon.className = "row-icon";
    icon.textContent = "♡";
    const info = document.createElement("div");
    info.className = "row-main";
    const name = document.createElement("strong");
    name.textContent = entry.name;
    const detail = document.createElement("small");
    detail.textContent = entry.intensity || "Intensity not recorded";
    const date = document.createElement("small");
    date.textContent = formatDate(entry.started_at);
    info.append(name, detail);
    row.append(icon, info, date);
    symptomBox.append(row);
  });
}

function showClinic(doctor) {
  clinicBox.innerHTML = "";
  if (!doctor) {
    clinicBox.textContent = "Patient ne doctor contact share nahi kiya hai.";
    clinicBox.className = "empty";
    clinicCall.href = "#";
    clinicCall.setAttribute("aria-disabled", "true");
    return;
  }

  clinicBox.className = "contact-line";
  const info = document.createElement("div");
  info.className = "row-main";
  const name = document.createElement("strong");
  name.textContent = doctor.name;
  const detail = document.createElement("small");
  detail.textContent = doctor.relationship || "Doctor / clinic";
  info.append(name, detail);
  clinicBox.append(info);
  clinicCall.href = "tel:" + doctor.phone.replace(/[^\d+]/g, "");
  clinicCall.removeAttribute("aria-disabled");
}

function showSharedDetails(shared) {
  connectCard.hidden = false;
  patientCard.hidden = false;
  dashboardGrid.hidden = false;
  showProfile(shared);
  showMedicines(shared.medicines);
  showSymptoms(shared.symptoms);
  showClinic(shared.doctor);
  document.querySelector("#doctorUpdated").textContent = "Status refreshed: " + new Date().toLocaleTimeString();
  if (window.loadCareMessages) window.loadCareMessages();
}

async function loadDoctorView(requestedPatientId) {
  const picker = document.querySelector("#doctorPatientPicker");
  const patientSelect = document.querySelector("#doctorPatientSelect");
  try {
    const patients = await requestJson("/api/doctor/patients");
    connectCard.hidden = false;
    picker.hidden = patients.length === 0;
    patientSelect.replaceChildren();

    if (!patients.length) {
      patientCard.hidden = true;
      dashboardGrid.hidden = true;
      window.activeDoctorPatientId = "";
      return;
    }

    patients.forEach(function (patient) {
      const option = document.createElement("option");
      option.value = patient.id;
      option.textContent = patient.name;
      patientSelect.append(option);
    });

    const previous = requestedPatientId || patientSelect.value;
    const selected = patients.find((patient) => patient.id === previous) || patients[0];
    patientSelect.value = selected.id;
    window.activeDoctorPatientId = selected.id;
    const shared = await requestJson("/api/doctor/shared?patientId=" + encodeURIComponent(selected.id));
    showSharedDetails(shared);
  } catch (error) {
    connectCard.hidden = false;
    picker.hidden = true;
    patientCard.hidden = true;
    dashboardGrid.hidden = true;
    showConnectMessage(error.message || "Connected patient details could not be loaded.");
  }
}

window.getCarePatientId = function () {
  return window.activeDoctorPatientId || "";
};

connectForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  showConnectMessage("Connecting...");
  const code = document.querySelector("#doctorInviteCode").value.trim().toUpperCase();
  if (code.length !== 16) {
    showConnectMessage("Poora 16-character doctor invite code copy karke paste karein.");
    return;
  }

  try {
    await requestJson("/api/doctor/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code })
    });
    document.querySelector("#doctorInviteCode").value = "";
    showConnectMessage("");
    await loadDoctorView();
  } catch (error) {
    showConnectMessage(error.message);
  }
});

const noteInput = document.querySelector("#doctorNote");
const savedNote = document.querySelector("#savedDoctorNote");
async function loadDoctorNote() {
  try {
    const result = await requestJson("/api/doctor/notes");
    if (result.note) {
      savedNote.textContent = "Saved note: " + result.note.text;
      return;
    }
    const account = await requestJson("/api/auth/me");
    const userId = account.user && account.user.id;
    const oldNote = userId ? localStorage.getItem("bloom-doctor-demo-note-" + userId) : null;
    if (oldNote) {
      const migrated = await requestJson("/api/doctor/notes", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note: oldNote })
      });
      localStorage.removeItem("bloom-doctor-demo-note-" + userId);
      savedNote.textContent = "Saved note: " + migrated.note.text;
    }
  } catch (error) { savedNote.textContent = error.message; }
}

document.querySelector("#doctorNoteForm").addEventListener("submit", async function (event) {
  event.preventDefault();
  const note = noteInput.value.trim();
  if (!note) return;
  try {
    const result = await requestJson("/api/doctor/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: note })
    });
    savedNote.textContent = "Saved note: " + result.note.text;
    noteInput.value = "";
  } catch (error) { savedNote.textContent = error.message; }
});

document.querySelector("#refreshDoctorView").addEventListener("click", function () {
  loadDoctorView(document.querySelector("#doctorPatientSelect").value);
});
document.querySelector("#doctorPatientSelect").addEventListener("change", function () {
  loadDoctorView(this.value);
});
document.querySelector("#printDoctorView").addEventListener("click", function () { window.print(); });

async function startDoctorPage() {
  try {
    const account = await requestJson("/api/auth/me");
    if (!account.user || account.user.role !== "doctor") {
      window.location.replace("../family/index.html");
      return;
    }
    await loadDoctorView();
    await loadDoctorNote();
    setInterval(function () {
      if (!document.hidden && !dashboardGrid.hidden) loadDoctorView(document.querySelector("#doctorPatientSelect").value);
    }, 30000);
  } catch (error) {
    window.location.replace("../login/index.html");
  }
}
startDoctorPage();
