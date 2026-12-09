// Symptom entries Node.js backend se load aur save hoti hain.
const historyBox = document.querySelector("#history");
const modal = document.querySelector("#entryModal");
const form = document.querySelector("#entryForm");
const toast = document.querySelector("#toast");

let symptoms = [];

function showMessage(message) {
  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(function () {
    toast.classList.remove("show");
  }, 2500);
}

function formatDate(value) {
  if (!value) return "Time not recorded";

  return new Date(value).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function updateLatestEntry(entry) {
  const latestName = document.querySelector("#latestName");
  const latestWhen = document.querySelector("#latestWhen");

  if (!entry) {
    latestName.textContent = "No symptoms logged yet";
    latestWhen.textContent = "Your saved entries will appear here.";
    return;
  }

  latestName.textContent = entry.name;
  latestWhen.textContent = "Started " + formatDate(entry.started_at);
}

function displaySymptoms() {
  const filterValue = document.querySelector("#filter").value;

  const sortedSymptoms = [...symptoms].sort(function (first, second) {
    return new Date(second.started_at) - new Date(first.started_at);
  });

  const visibleSymptoms =
    filterValue === "all"
      ? sortedSymptoms
      : sortedSymptoms.filter(function (entry) {
          return entry.name === filterValue;
        });

  historyBox.innerHTML = "";

  if (visibleSymptoms.length === 0) {
    const emptyMessage = document.createElement("div");
    emptyMessage.className = "empty";
    emptyMessage.textContent = "No entries yet. Add one when you want to keep a note.";
    historyBox.append(emptyMessage);
  }

  visibleSymptoms.forEach(function (entry) {
    const card = document.createElement("article");
    card.className = "entry";

    const icon = document.createElement("span");
    icon.className = "entry-icon";
    icon.textContent = "♡";

    const details = document.createElement("div");

    const title = document.createElement("h3");
    title.textContent = entry.name;

    const note = document.createElement("p");
    let noteText = entry.intensity || "Intensity not noted";

    if (entry.duration) {
      noteText += " · " + entry.duration;
    }

    if (entry.notes) {
      noteText += " · " + entry.notes;
    }

    note.textContent = noteText;
    details.append(title, note);

    const time = document.createElement("time");
    time.textContent = formatDate(entry.started_at);

    card.append(icon, details, time);
    historyBox.append(card);
  });

  updateLatestEntry(sortedSymptoms[0]);
}

async function loadSymptoms() {
  try {
    const response = await fetch("/api/symptoms");

    if (!response.ok) {
      throw new Error("Symptoms load nahi hue.");
    }

    symptoms = await response.json();
    displaySymptoms();
  } catch (error) {
    historyBox.textContent =
      "Entries load nahi hui. Page refresh karke phir try karein.";
  }
}

function openEntryForm() {
  const currentTime = new Date();
  currentTime.setMinutes(
    currentTime.getMinutes() - currentTime.getTimezoneOffset()
  );

  document.querySelector("#startedAt").value = currentTime
    .toISOString()
    .slice(0, 16);

  modal.classList.add("open");
}

document.querySelector("#openForm").addEventListener("click", openEntryForm);

document.querySelector("#closeModal").addEventListener("click", function () {
  modal.classList.remove("open");
});

modal.addEventListener("click", function (event) {
  if (event.target === modal) {
    modal.classList.remove("open");
  }
});

document.querySelector("#filter").addEventListener("change", displaySymptoms);

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const newEntry = {
    name: document.querySelector("#symptomName").value,
    started_at: document.querySelector("#startedAt").value,
    duration: document.querySelector("#duration").value.trim(),
    intensity: document.querySelector("#intensity").value,
    notes: document.querySelector("#notes").value.trim()
  };

  try {
    const response = await fetch("/api/symptoms", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(newEntry)
    });

    const savedEntry = await response.json();

    if (!response.ok) {
      throw new Error(savedEntry.error || "Entry save nahi hui.");
    }

    symptoms.unshift(savedEntry);
    form.reset();
    modal.classList.remove("open");
    displaySymptoms();
    showMessage("Symptom entry save ho gayi.");
  } catch (error) {
    showMessage(error.message || "Entry save nahi hui.");
  }
});

loadSymptoms();