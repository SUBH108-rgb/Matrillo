// This page gets food guidance from the Node.js backend.
const entryList = document.querySelector("#entryList");
const monthFilter = document.querySelector("#monthFilter");
const modal = document.querySelector("#modal");
const form = document.querySelector("#guidanceForm");

async function getGuidance() {
  const response = await fetch("/api/food-guidance");
  if (!response.ok) throw new Error("The server could not load the food notes.");
  return response.json();
}

async function showEntries() {
  try {
    const monthChoice = monthFilter.value;
    const allEntries = await getGuidance();
    const entries = allEntries
      .filter((entry) => monthChoice === "all" || String(entry.pregnancy_month) === monthChoice)
      .sort((a, b) => a.pregnancy_month - b.pregnancy_month);

    entryList.innerHTML = "";
    if (entries.length === 0) {
      entryList.innerHTML = '<div class="empty"><div class="empty-icon">🥗</div><h2>No food notes added yet</h2><p>Use “Add food guidance” to enter your own reviewed information.</p></div>';
      return;
    }

    entries.forEach((entry) => {
      const card = document.createElement("article");
      card.className = "guidance-card";

      const icon = document.createElement("span");
      icon.className = "food-icon";
      icon.textContent = "✿";

      const body = document.createElement("div");
      body.className = "guidance-body";

      const badges = document.createElement("div");
      badges.className = "badges";

      const month = document.createElement("span");
      month.className = "badge month";
      month.textContent = "Month " + entry.pregnancy_month;

      const category = document.createElement("span");
      category.className = "badge";
      category.textContent = entry.category;
      badges.append(month, category);

      const title = document.createElement("h2");
      title.textContent = entry.title;

      const details = document.createElement("p");
      details.textContent = entry.details;
      body.append(badges, title, details);

      if (entry.source) {
        const source = document.createElement("div");
        source.className = "source";
        source.textContent = "Source / reviewer: " + entry.source;
        body.append(source);
      }

      const remove = document.createElement("button");
      remove.className = "delete-button";
      remove.textContent = "Remove";
      remove.addEventListener("click", () => removeEntry(entry.id || entry._id));

      const row = document.createElement("div");
      row.className = "guidance-top";
      row.append(icon, body, remove);
      card.append(row);
      entryList.append(card);
    });
  } catch (error) {
    entryList.innerHTML = '<div class="empty"><h2>Food guide load nahi hui</h2><p>Page refresh karke phir try karein.</p></div>';
  }
}

async function removeEntry(id) {
  try {
    if (!id) throw new Error("Is entry ka database ID nahi mila. Page refresh karke dobara try karein.");
    const response = await fetch("/api/food-guidance/" + id, { method: "DELETE" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Remove failed.");
    await showEntries();
  } catch (error) {
    const message = document.createElement("div");
    message.className = "empty";
    message.textContent = error.message || "Entry remove nahi hui.";
    entryList.replaceChildren(message);
  }
}

document.querySelector("#openForm").addEventListener("click", () => modal.classList.add("open"));
document.querySelector("#closeForm").addEventListener("click", () => modal.classList.remove("open"));
modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.classList.remove("open");
});
monthFilter.addEventListener("change", showEntries);

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const guidance = {
    pregnancy_month: Number(document.querySelector("#month").value),
    category: document.querySelector("#category").value,
    title: document.querySelector("#title").value.trim(),
    details: document.querySelector("#details").value.trim(),
    source: document.querySelector("#source").value.trim()
  };

  try {
    const response = await fetch("/api/food-guidance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(guidance)
    });
    if (!response.ok) throw new Error("The server did not save this entry.");

    form.reset();
    modal.classList.remove("open");
    await showEntries();
  } catch (error) {
    alert("Food note save nahi hui. Dobara try karein.");
  }
});

showEntries();
