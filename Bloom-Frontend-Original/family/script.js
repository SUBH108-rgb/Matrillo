const checkboxes = document.querySelectorAll("[data-share]");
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

async function loadConnectedAccounts(kind) {
  const container = document.querySelector('[data-connection-kind="' + kind + '"] [data-connection-list]');
  if (!container) return;
  try {
    const accounts = await sendRequest("/api/" + kind + "/connections", "GET");
    container.replaceChildren();
    if (!accounts.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = kind === "doctor" ? "No doctor account is connected." : "No family account is connected.";
      container.append(empty);
      return;
    }

    accounts.forEach(function (account) {
      const row = document.createElement("div");
      row.className = "connected-account-row";
      const name = document.createElement("strong");
      name.textContent = account.name;
      const status = document.createElement("small");
      status.className = "connection-status";
      status.setAttribute("role", "status");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "connection-remove-button";
      remove.textContent = "Remove connection";
      remove.addEventListener("click", async function () {
        const label = kind === "doctor" ? "doctor" : "family member";
        if (!window.confirm("Disconnect " + account.name + " as your " + label + "? Their messages to you will also be deleted. Their account and other patient connections will stay.")) return;
        remove.disabled = true;
        status.textContent = "Removing connection…";
        try {
          await sendRequest("/api/" + kind + "/connections/" + encodeURIComponent(account.id), "DELETE");
          await loadConnectedAccounts(kind);
          showMessage("Connection and their messages removed.");
        } catch (error) {
          remove.disabled = false;
          status.textContent = error.message;
        }
      });
      row.append(name, remove, status);
      container.append(row);
    });
  } catch (error) {
    container.replaceChildren();
    const message = document.createElement("p");
    message.className = "muted";
    message.textContent = error.message;
    container.append(message);
  }
}

async function loadSavedPreferences() {
  try {
    const response = await fetch("/api/family/preferences", { credentials: "same-origin" });
    if (!response.ok) throw new Error("Sharing choices could not be loaded.");
    const saved = await response.json();
    checkboxes.forEach(function (checkbox) {
      const audience = checkbox.dataset.audience;
      checkbox.checked = saved[audience]?.[checkbox.dataset.share] === true;
    });
  } catch (error) {
    showMessage(error.message);
  }
}

async function saveAudiencePreferences(audience, button) {
  const preferences = { audience };
  checkboxes.forEach(function (checkbox) {
    if (checkbox.dataset.audience === audience) preferences[checkbox.dataset.share] = checkbox.checked;
  });
  button.disabled = true;
  try {
    await sendRequest("/api/family/preferences", "POST", preferences);
    const originalText = button.textContent;
    button.textContent = "Saved";
    setTimeout(() => { button.textContent = originalText; }, 1600);
  } catch (error) {
    showMessage(error.message);
  } finally {
    button.disabled = false;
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
    const englishDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const hindiDays = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
    const isHindi = localStorage.getItem("bloom-language") === "hi";
    const dayNames = isHindi ? hindiDays : englishDays;
    (shared.medicines.items || []).forEach(function (medicine) {
      const selectedDays = Array.isArray(medicine.days_of_week) && medicine.days_of_week.length
        ? medicine.days_of_week
        : [0, 1, 2, 3, 4, 5, 6];
      const daysText = selectedDays.slice().sort(function (a, b) { return a - b; }).map(function (day) { return dayNames[day]; }).join(", ");
      const doseStatus = medicine.scheduledToday === false
        ? (isHindi ? "आज दवा लेने का दिन नहीं है" : "No doses scheduled today")
        : (medicine.doses || []).map(function (dose) {
          const status = dose.status === "pending" ? (isHindi ? "अभी दर्ज नहीं" : "Not marked yet") : statusLabels[dose.status];
          return (isHindi ? "आज " : "Today ") + dose.time + " — " + status;
        }).join(" · ") || (isHindi ? "रिमाइंडर का समय नहीं है" : "No reminder time set");
      const medicineLabel = medicine.name + (medicine.dose ? " (" + medicine.dose + ")" : "");
      addSharedLine(medicineLabel, (isHindi ? "दिन: " : "Days: ") + daysText + " · " + doseStatus);

      (medicine.history || []).forEach(function (dose) {
        const label = dose.status === "taken" ? "Taken" : "Skipped";
        addSharedLine(medicineLabel, formatDoseDate(dose.date) + " · " + dose.time + " — " + label);
      });
    });
    addSharedLine("Past 90 days", "Taken and Skipped entries recorded by the patient are listed above. Not marked does not confirm whether a dose was taken.");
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
    const response = await fetch("/api/family/shared", { cache: "no-store", credentials: "same-origin" });

    if (!response.ok) {
      document.querySelector("#sharedCard").hidden = true;
      document.querySelector("#sharedInfo").textContent = "";
      document.querySelector("#connectCard").hidden = false;
      return;
    }

    const shared = await response.json();

    document.querySelector("#connectCard").hidden = true;
    document.querySelector("#patientLayout").hidden = true;
    document.querySelector("#sharedCard").hidden = false;

    showSharedInformation(shared);
    document.querySelector("#sharedUpdated").textContent = "Status refreshed: " + new Date().toLocaleTimeString();
    if (window.loadCareMessages) window.loadCareMessages();
  } catch (error) {
    // Connection na ho to patient controls dikhte rahenge.
  }
}

document.querySelector("#saveFamilyPreferences").addEventListener("click", function () {
  saveAudiencePreferences("family", this);
});
document.querySelector("#saveDoctorPreferences").addEventListener("click", function () {
  saveAudiencePreferences("doctor", this);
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
      if (window.loadCareMessages) window.loadCareMessages();
    } catch (error) {
      showMessage(error.message);
    }
  });

document.querySelector("#refreshShared").addEventListener("click", checkFamilyConnection);
document.querySelector("#revokeFamily").addEventListener("click", async function () {
  try {
    await sendRequest("/api/family/revoke", "POST");
    await loadConnectedAccounts("family");
    showMessage("Family access and their messages revoked.");
  } catch (error) { showMessage(error.message); }
});
document.querySelector("#revokeDoctor").addEventListener("click", async function () {
  try {
    await sendRequest("/api/doctor/revoke", "POST");
    await loadConnectedAccounts("doctor");
    showMessage("Doctor access and their messages revoked.");
  } catch (error) { showMessage(error.message); }
});

async function startFamilyPage() {
  try {
    const account = await sendRequest("/api/auth/me", "GET");
    const role = account.user ? account.user.role : "patient";
    if (role === "doctor") {
      window.location.replace("../doctor/index.html");
      return;
    }

    if (role === "patient") {
      document.querySelector("#connectCard").hidden = true;
      document.querySelector("#patientLayout").hidden = false;
      await loadSavedPreferences();
      await Promise.all([loadConnectedAccounts("family"), loadConnectedAccounts("doctor")]);
      return;
    }

    document.querySelector("#patientLayout").hidden = true;
    document.querySelector("#connectCard").hidden = false;
    await checkFamilyConnection();
    setInterval(function () { if (!document.hidden) checkFamilyConnection(); }, 30000);
  } catch (error) {
    showMessage("Account details load nahi hui. Page refresh karke phir try karein.");
  }
}

startFamilyPage();
