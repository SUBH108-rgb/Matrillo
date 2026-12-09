const preferenceKey = "bloom-family-sharing";
const checkboxes = document.querySelectorAll("[data-share]");
const previewItems = document.querySelectorAll("[data-preview]");
const emptyMessage = document.querySelector("#previewEmpty");
const toast = document.querySelector("#toast");

document.querySelector("#roleLogout").addEventListener("click", async function () {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.href = "../login/index.html";
});

function showMessage(message) {
  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(function () {
    toast.classList.remove("show");
  }, 2500);
}

async function sendRequest(url, method, data) {
  const options = {
    method: method,
    headers: { "Content-Type": "application/json" }
  };

  if (data) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(url, options);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Request poori nahi hui.");
  }

  return result;
}

function updatePreview() {
  let visibleCount = 0;

  previewItems.forEach(function (item) {
    const type = item.dataset.preview;
    const checkbox = document.querySelector('[data-share="' + type + '"]');
    item.hidden = !checkbox.checked;

    if (checkbox.checked) {
      visibleCount++;
    }
  });

  emptyMessage.hidden = visibleCount !== 0;
}

async function loadSavedPreferences() {
  let saved = {};

  try {
    saved = JSON.parse(localStorage.getItem(preferenceKey) || "{}");
  } catch {
    saved = {};
  }

  try {
    const response = await fetch("/api/family/preferences");
    if (response.ok) saved = await response.json();
  } catch {
    // Local browser preferences can still be shown if the server is unavailable.
  }

  checkboxes.forEach(function (checkbox) {
    checkbox.checked = saved[checkbox.dataset.share] === true;
    checkbox.addEventListener("change", updatePreview);
  });

  updatePreview();
}

async function loadPatientPreview() {
  try {
    const results = await Promise.all([
      fetch("/api/profile"),
      fetch("/api/medicines"),
      fetch("/api/symptoms"),
      fetch("/api/contacts")
    ]);

    const profile = await results[0].json();
    const medicines = await results[1].json();
    const symptoms = await results[2].json();
    const contacts = await results[3].json();

    document.querySelector("#weekText").textContent =
      profile.pregnancy_week
        ? "Week " + profile.pregnancy_week
        : "Pregnancy week not added";

    document.querySelector("#medicineText").textContent =
      medicines.length
        ? medicines.length + " medicine(s) added"
        : "No medicine reminders added";

    document.querySelector("#symptomText").textContent =
      symptoms.length
        ? "Recent entry: " + symptoms[0].name
        : "No symptom entries added";

    const contactNames = [contacts.doctor, contacts.emergency]
      .filter(Boolean)
      .map((contact) => contact.name);
    document.querySelector("#doctorText").textContent = contactNames.length
      ? contactNames.join(", ")
      : "No contacts added";
  } catch (error) {
    showMessage("Patient details load nahi hui. Page refresh karke phir try karein.");
  }
}

function addSharedLine(label, value) {
  const info = document.querySelector("#sharedInfo");
  const line = document.createElement("p");

  line.textContent = label + ": " + value;
  info.append(line);
}

function showInviteCode(result, kind) {
  const resultText = document.querySelector("#inviteResult");
  const codeText = document.createElement("strong");
  const copyButton = document.createElement("button");
  const copyStatus = document.createElement("span");
  const targetPage = kind === "doctor" ? "Doctor view" : "Family view";

  resultText.textContent = (kind === "doctor" ? "Doctor invite code: " : "Family invite code: ");
  codeText.textContent = result.code + " (" + result.code.length + " characters)";
  copyButton.type = "button";
  copyButton.textContent = "Copy code";
  copyButton.addEventListener("click", async function () {
    let copied = false;
    try {
      await navigator.clipboard.writeText(result.code);
      copied = true;
    } catch (error) {
      const temporaryInput = document.createElement("textarea");
      temporaryInput.value = result.code;
      temporaryInput.style.position = "fixed";
      temporaryInput.style.opacity = "0";
      document.body.append(temporaryInput);
      temporaryInput.select();
      copied = document.execCommand("copy");
      temporaryInput.remove();
    }

    copyButton.textContent = copied ? "Copied" : "Select and copy";
    copyStatus.textContent = copied
      ? " Code copied. Paste it in " + targetPage + "."
      : " Select the code and press Ctrl+C.";
  });
  resultText.append(
    codeText,
    document.createTextNode(" · Valid for 24 hours. "),
    copyButton,
    copyStatus
  );
}

function formatDoseDate(value) {
  if (!value) return "Date not recorded";
  return new Date(value + "T00:00:00Z").toLocaleDateString("en-IN", { timeZone: "UTC" });
}

function showSharedInformation(shared) {
  document.querySelector("#sharedHeading").textContent =
    shared.patientName + " ki shared information";

  const info = document.querySelector("#sharedInfo");
  info.textContent = "";

  if (shared.pregnancyWeek) {
    addSharedLine("Pregnancy week", shared.pregnancyWeek);
  }

  if (shared.medicines) {
    addSharedLine(
      "Medicines",
      shared.medicines.count + " medicine(s); " +
        shared.medicines.takenToday + " of " + shared.medicines.dosesToday + " doses taken today"
    );

    const statusLabels = { taken: "Taken", skip: "Skipped", pending: "Pending" };
    (shared.medicines.items || []).forEach(function (medicine) {
      const doseStatus = (medicine.doses || []).map(function (dose) {
        return "Today " + dose.time + " — " + (statusLabels[dose.status] || "Pending");
      }).join(" · ") || "No reminder time set";
      const medicineLabel = medicine.name + (medicine.dose ? " (" + medicine.dose + ")" : "");
      addSharedLine(medicineLabel, doseStatus);

      (medicine.history || []).forEach(function (dose) {
        const label = dose.status === "taken" ? "Taken" : "Skipped";
        addSharedLine(medicineLabel, formatDoseDate(dose.date) + " · " + dose.time + " — " + label);
      });
    });
    addSharedLine("Dose history", "Only doses marked Taken or Skip appear here. An unrecorded dose cannot be confirmed as missed.");
  }

  if (shared.symptoms && shared.symptoms.length) {
    shared.symptoms.forEach(function (symptom) {
      addSharedLine(
        "Recent symptom",
        symptom.name + (symptom.intensity ? " · " + symptom.intensity : "")
      );
    });
  }

  const sharedContacts = Array.isArray(shared.contacts) ? shared.contacts : [];
  if (sharedContacts.length) {
    sharedContacts.forEach(function (contact) {
      const label = contact.contact_type === "emergency" ? "Trusted person" : "Doctor / clinic";
      addSharedLine(
        label,
        contact.name + (contact.phone ? " · " + contact.phone : "")
      );
    });
  } else if (shared.doctor) {
    addSharedLine(
      "Doctor / clinic",
      shared.doctor.name + (shared.doctor.phone ? " · " + shared.doctor.phone : "")
    );
  }

  if (
    !shared.pregnancyWeek &&
    !shared.medicines &&
    !shared.symptoms &&
    !shared.doctor &&
    !sharedContacts.length
  ) {
    addSharedLine("Shared details", "Patient ne abhi koi detail select nahi ki.");
  }
}

async function checkFamilyConnection() {
  try {
    const response = await fetch("/api/family/shared");

    if (!response.ok) {
      return;
    }

    const shared = await response.json();

    document.querySelector("#connectCard").hidden = true;
    document.querySelector("#patientLayout").hidden = true;
    document.querySelector("#sharedCard").hidden = false;

    showSharedInformation(shared);
  } catch (error) {
    // Connection na ho to patient controls dikhte rahenge.
  }
}

document
  .querySelector("#savePreferences")
  .addEventListener("click", async function () {
    const preferences = {};

    checkboxes.forEach(function (checkbox) {
      preferences[checkbox.dataset.share] = checkbox.checked;
    });

    localStorage.setItem(preferenceKey, JSON.stringify(preferences));

    try {
      await sendRequest(
        "/api/family/preferences",
        "POST",
        preferences
      );

      showMessage("Sharing choices save ho gayi.");
    } catch (error) {
      showMessage(error.message);
    }
  });

document
  .querySelector("#createInvite")
  .addEventListener("click", async function () {
    const button = document.querySelector("#createInvite");
    const resultText = document.querySelector("#inviteResult");
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Creating code...";
    resultText.textContent = "Family invite code ban raha hai...";

    try {
      const result = await sendRequest(
        "/api/family/invite",
        "POST"
      );
      showInviteCode(result, "family");
    } catch (error) {
      resultText.textContent = "Family code nahi bana: " + error.message;
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });

document
  .querySelector("#createDoctorInvite")
  .addEventListener("click", async function () {
    const button = document.querySelector("#createDoctorInvite");
    const resultText = document.querySelector("#inviteResult");
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Creating code...";
    resultText.textContent = "Doctor invite code ban raha hai...";

    try {
      const result = await sendRequest("/api/doctor/invite", "POST");
      showInviteCode(result, "doctor");
    } catch (error) {
      resultText.textContent = "Code nahi bana: " + error.message;
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });

document
  .querySelector("#connectForm")
  .addEventListener("submit", async function (event) {
    event.preventDefault();

    const code = document.querySelector("#inviteInput").value.trim();

    try {
      await sendRequest("/api/family/connect", "POST", { code });
      showMessage("Patient account connect ho gaya.");

      const shared = await sendRequest("/api/family/shared", "GET");
      document.querySelector("#connectCard").hidden = true;
      document.querySelector("#patientLayout").hidden = true;
      document.querySelector("#sharedCard").hidden = false;

      showSharedInformation(shared);
    } catch (error) {
      showMessage(error.message);
    }
  });

document
  .querySelector("#revokeFamily")
  .addEventListener("click", async function () {
    try {
      await sendRequest("/api/family/revoke", "POST");
      document.querySelector("#inviteResult").textContent = "";
      showMessage("Family aur doctor access revoke ho gaya.");
    } catch (error) {
      showMessage(error.message);
    }
  });

async function startFamilyPage() {
  try {
    const account = await sendRequest("/api/auth/me", "GET");
    const role = account.user ? account.user.role : "patient";

    if (role === "patient") {
      document.querySelector("#connectCard").hidden = true;
      document.querySelector("#patientLayout").hidden = false;
      await loadSavedPreferences();
      await loadPatientPreview();
      return;
    }

    document.querySelector("#patientLayout").hidden = true;
    document.querySelector("#connectCard").hidden = false;
    await checkFamilyConnection();
  } catch (error) {
    showMessage("Account details load nahi hui. Page refresh karke phir try karein.");
  }
}

startFamilyPage();
