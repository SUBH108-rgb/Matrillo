// Patient-only test tracker. Records and report images are loaded from the API.
const recordsBox = document.querySelector("#testRecords");
const catalogBox = document.querySelector("#testCatalog");
const modal = document.querySelector("#testModal");
const form = document.querySelector("#testForm");
const photoInput = document.querySelector("#reportPhoto");
const previewWrap = document.querySelector("#photoPreviewWrap");
const previewImage = document.querySelector("#photoPreview");
const formStatus = document.querySelector("#formStatus");
const pageStatus = document.querySelector("#pageStatus");
let testRecords = [];
let editingTest = null;
let selectedPhotoFile = null;
let removeExistingPhoto = false;
let localPreviewUrl = "";

const commonTests = [
  { group: "First antenatal visit", stage: "First antenatal visit", items: [
    ["CBC / hemoglobin", "Blood count or anemia screening."],
    ["Blood group and Rh typing", "ABO group and Rh status."],
    ["Red-cell antibody screen", "Your clinician may request this with blood group testing."],
    ["Urine examination", "May include protein, sugar and other checks."],
    ["Urine culture", "Your care team may request this to check for bacteria."],
    ["HIV screening", "Discuss screening and consent with your care team."],
    ["Syphilis screening (VDRL / RPR)", "Screening test used in antenatal care."],
    ["Hepatitis B screening (HBsAg)", "Often included in early antenatal blood tests."],
    ["Hepatitis C screening", "Availability and recommendations depend on local guidance."],
    ["Blood sugar test", "The type and timing depend on local guidance and your care team."],
    ["Malaria test", "If symptoms, exposure or local guidance indicate it."],
    ["Thyroid test (TSH)", "If your clinician recommends it."],
    ["Dating ultrasound", "Your clinician may use an early scan to estimate pregnancy dates."]
  ]},
  { group: "First trimester", stage: "First trimester", items: [
    ["First trimester screening / NT scan", "Optional screening; discuss the available choices and dates."],
    ["NIPT / cell-free DNA screening", "Optional screening where offered; ask your clinician whether it is suitable."],
    ["Pregnancy viability ultrasound", "If your clinician recommends a scan to check the pregnancy."],
    ["Quadruple marker screening", "May be offered in some settings; your clinician can explain the options."]
  ]},
  { group: "Second trimester", stage: "Second trimester", items: [
    ["Anomaly / anatomy ultrasound", "Often scheduled around 18–22 weeks; timing varies by clinic."],
    ["Gestational diabetes test / OGTT", "Often offered around 24–28 weeks; follow your local care plan."]
  ]},
  { group: "Third trimester or as advised", stage: "Third trimester", items: [
    ["Repeat CBC / hemoglobin", "Repeat testing if advised by your clinician."],
    ["Group B streptococcus swab", "Timing and use vary by country and care team."],
    ["Growth ultrasound", "Only when recommended for your pregnancy."],
    ["Other follow-up blood or urine test", "Use this entry for a repeat or clinic-specific test."]
  ]}
];

function showPageStatus(message, isError) {
  pageStatus.textContent = message || "";
  pageStatus.classList.toggle("error", Boolean(isError));
}

function applyCurrentLanguage() {
  try {
    const language = localStorage.getItem("bloom-language") || "en";
    if (window.applyBloomLanguage) window.applyBloomLanguage(language);
  } catch (_) {}
}

async function apiRequest(url, options) {
  const response = await fetch(url, Object.assign({ credentials: "same-origin" }, options || {}));
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Request could not be completed.");
  return result;
}

function formatDate(value) {
  if (!value) return "Date not added";
  const date = new Date(value + "T12:00:00");
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function updateCounts() {
  document.querySelector("#recordCount").textContent = String(testRecords.length);
  document.querySelector("#completedCount").textContent = String(testRecords.filter(test => test.status === "completed").length);
}

function renderRecords() {
  recordsBox.replaceChildren();
  if (!testRecords.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No test records saved yet. Add one from the common list or enter another report.";
    recordsBox.append(empty);
    updateCounts();
    return;
  }

  testRecords.forEach(test => {
    const card = document.createElement("article");
    card.className = "test-card";
    const top = document.createElement("div");
    top.className = "test-card-top";
    const title = document.createElement("h3");
    title.textContent = test.name;
    top.append(title);
    const status = document.createElement("span");
    status.className = "pill" + (test.status === "completed" ? " completed" : "");
    status.textContent = test.status === "completed" ? "Completed" : "Planned";
    top.append(status);
    card.append(top);

    const meta = document.createElement("div");
    meta.className = "test-meta";
    const stage = document.createElement("span");
    stage.className = "pill";
    stage.textContent = test.stage || "As advised";
    const date = document.createElement("span");
    date.className = "pill";
    date.textContent = formatDate(test.testDate);
    meta.append(stage, date);
    card.append(meta);

    if (test.notes) {
      const note = document.createElement("p");
      note.textContent = test.notes;
      card.append(note);
    }
    if (test.hasPhoto) {
      const photoLink = document.createElement("a");
      photoLink.href = "/api/pregnancy-tests/" + encodeURIComponent(test.id) + "/photo";
      photoLink.target = "_blank";
      photoLink.rel = "noopener";
      photoLink.setAttribute("aria-label", "Open report photo " + (test.photoName || ""));
      const photo = document.createElement("img");
      photo.className = "test-photo";
      photo.src = photoLink.href;
      photo.alt = test.photoName || "Test report photo";
      photo.loading = "lazy";
      photoLink.append(photo);
      card.append(photoLink);
    }

    const actions = document.createElement("div");
    actions.className = "test-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openEdit(test));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteTest(test));
    actions.append(edit, remove);
    card.append(actions);
    recordsBox.append(card);
  });
  updateCounts();
  applyCurrentLanguage();
}

function renderCatalog() {
  catalogBox.replaceChildren();
  commonTests.forEach(group => {
    const section = document.createElement("section");
    section.className = "catalog-group";
    const heading = document.createElement("h3");
    heading.textContent = group.group;
    section.append(heading);
    const items = document.createElement("div");
    items.className = "catalog-items";
    group.items.forEach(([name, guidance]) => {
      const card = document.createElement("article");
      card.className = "catalog-card";
      const details = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = name;
      const description = document.createElement("p");
      description.textContent = guidance;
      details.append(title, description);
      const add = document.createElement("button");
      add.type = "button";
      add.textContent = "Add";
      add.addEventListener("click", () => openNewTest(name, group.stage));
      card.append(details, add);
      items.append(card);
    });
    section.append(items);
    catalogBox.append(section);
  });
  applyCurrentLanguage();
}

async function loadTests() {
  try {
    testRecords = await apiRequest("/api/pregnancy-tests");
    testRecords = Array.isArray(testRecords) ? testRecords : [];
    renderRecords();
    showPageStatus("");
  } catch (error) {
    recordsBox.replaceChildren();
    const message = document.createElement("p");
    message.className = "empty-state";
    message.textContent = error.message || "Test records could not be loaded.";
    recordsBox.append(message);
    showPageStatus("Test records load nahi hue. Server connection check karein.", true);
  }
}

function clearPreview() {
  if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
  localPreviewUrl = "";
  previewImage.removeAttribute("src");
  previewWrap.classList.add("hidden");
}

function resetForm() {
  form.reset();
  editingTest = null;
  selectedPhotoFile = null;
  removeExistingPhoto = false;
  clearPreview();
  formStatus.textContent = "";
  formStatus.classList.remove("error");
  document.querySelector("#modalTitle").textContent = "Add a test";
  document.querySelector("#saveTest").textContent = "Save test record";
  document.querySelector("#testStage").value = "As advised";
}

function openNewTest(name, stage) {
  resetForm();
  if (name) document.querySelector("#testName").value = name;
  if (stage) document.querySelector("#testStage").value = stage;
  modal.classList.add("open");
}

function openEdit(test) {
  resetForm();
  editingTest = test;
  document.querySelector("#modalTitle").textContent = "Edit test record";
  document.querySelector("#saveTest").textContent = "Save changes";
  document.querySelector("#testName").value = test.name || "";
  document.querySelector("#testStage").value = test.stage || "As advised";
  document.querySelector("#testDate").value = test.testDate || "";
  document.querySelector("#testStatus").value = test.status || "planned";
  document.querySelector("#testNotes").value = test.notes || "";
  if (test.hasPhoto) {
    previewImage.src = "/api/pregnancy-tests/" + encodeURIComponent(test.id) + "/photo";
    document.querySelector("#photoStatus").textContent = test.photoName || "Saved report photo";
    previewWrap.classList.remove("hidden");
  }
  modal.classList.add("open");
}

async function deleteTest(test) {
  if (!window.confirm("Delete this test record and its report photo? This cannot be undone.")) return;
  try {
    await apiRequest("/api/pregnancy-tests/" + encodeURIComponent(test.id), { method: "DELETE" });
    await loadTests();
  } catch (error) {
    showPageStatus(error.message || "Test record could not be deleted.", true);
  }
}

document.querySelector("#addCustomTest").addEventListener("click", () => openNewTest());
document.querySelector("#closeModal").addEventListener("click", () => { modal.classList.remove("open"); resetForm(); });
modal.addEventListener("click", event => {
  if (event.target === modal) { modal.classList.remove("open"); resetForm(); }
});
photoInput.addEventListener("change", () => {
  const file = photoInput.files && photoInput.files[0];
  if (!file) return;
  if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) {
    photoInput.value = "";
    formStatus.classList.add("error");
    return formStatus.textContent = "JPG, PNG ya WebP image chunein.";
  }
  if (file.size > 5 * 1024 * 1024) {
    photoInput.value = "";
    formStatus.classList.add("error");
    return formStatus.textContent = "Photo 5 MB ya usse chhoti honi chahiye.";
  }
  selectedPhotoFile = file;
  removeExistingPhoto = false;
  clearPreview();
  localPreviewUrl = URL.createObjectURL(file);
  previewImage.src = localPreviewUrl;
  document.querySelector("#photoStatus").textContent = file.name;
  previewWrap.classList.remove("hidden");
});
document.querySelector("#removePhoto").addEventListener("click", () => {
  selectedPhotoFile = null;
  photoInput.value = "";
  removeExistingPhoto = Boolean(editingTest && editingTest.hasPhoto);
  clearPreview();
  formStatus.textContent = removeExistingPhoto ? "Photo will be removed when you save." : "Photo cleared.";
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const saveButton = document.querySelector("#saveTest");
  saveButton.disabled = true;
  formStatus.classList.remove("error");
  formStatus.textContent = "Saving…";
  try {
    let photo;
    if (selectedPhotoFile) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Report photo could not be read."));
        reader.readAsDataURL(selectedPhotoFile);
      });
      photo = {
        fileName: selectedPhotoFile.name,
        contentType: selectedPhotoFile.type,
        data: dataUrl.split(",")[1]
      };
    }
    const payload = {
      name: document.querySelector("#testName").value.trim(),
      stage: document.querySelector("#testStage").value,
      testDate: document.querySelector("#testDate").value,
      status: document.querySelector("#testStatus").value,
      notes: document.querySelector("#testNotes").value.trim(),
      removePhoto: removeExistingPhoto
    };
    if (photo) payload.photo = photo;
    const url = editingTest
      ? "/api/pregnancy-tests/" + encodeURIComponent(editingTest.id)
      : "/api/pregnancy-tests";
    await apiRequest(url, {
      method: editingTest ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    modal.classList.remove("open");
    resetForm();
    await loadTests();
    showPageStatus("Test record saved.");
  } catch (error) {
    formStatus.classList.add("error");
    formStatus.textContent = error.message || "Test record could not be saved.";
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
    renderCatalog();
    await loadTests();
  } catch (_) {
    location.href = "../login/index.html";
  }
}

startPage();
