// Emergency aur doctor contacts Node.js backend mein save hote hain.
const form = document.querySelector("#contactForm");
const typeInput = document.querySelector("#contactType");
const formTitle = document.querySelector("#formTitle");
const nameInput = document.querySelector("#contactName");
const relationInput = document.querySelector("#relationship");
const phoneInput = document.querySelector("#phone");
const toast = document.querySelector("#toast");
const contactStatus = document.querySelector("#contactStatus");

let contacts = {};

function showMessage(message) {
  contactStatus.textContent = message;
}

function setCallLink(button, phone) {
  if (phone) {
    button.href = "tel:" + phone.replace(/[^\d+]/g, "");
    button.classList.remove("disabled");
    button.removeAttribute("aria-disabled");
  } else {
    button.href = "#";
    button.classList.add("disabled");
    button.setAttribute("aria-disabled", "true");
  }
}

function displayContacts() {
  const emergency = contacts.emergency;
  const doctor = contacts.doctor;

  document.querySelector("#emergencyName").textContent =
    emergency ? emergency.name : "Emergency contact not added";

  document.querySelector("#emergencyRelation").textContent =
    emergency ? emergency.relationship : "Add a family member or trusted person.";

  document.querySelector("#doctorName").textContent =
    doctor ? doctor.name : "Doctor or clinic not added";

  document.querySelector("#doctorDetail").textContent =
    doctor ? doctor.relationship : "Add your doctor’s or clinic’s details.";

  setCallLink(
    document.querySelector("#emergencyCall"),
    emergency ? emergency.phone : ""
  );
  document.querySelector("#deleteEmergency").hidden = !emergency;
  document.querySelector("#deleteDoctor").hidden = !doctor;

  setCallLink(
    document.querySelector("#doctorCall"),
    doctor ? doctor.phone : ""
  );
}

async function deleteContact(type) {
  const contactName = contacts[type] && contacts[type].name;
  if (!contactName) return;
  const label = type === "doctor" ? "doctor / clinic" : "trusted person";
  if (!window.confirm("Delete this " + label + " contact? This cannot be undone.")) return;

  contactStatus.textContent = "Deleting contact…";
  try {
    const response = await fetch("/api/contacts/" + encodeURIComponent(type), { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Contact delete nahi hua.");

    delete contacts[type];
    displayContacts();
    if (typeInput.value === type) chooseContactType(type);
    showMessage("Contact database se delete ho gaya.");
  } catch (error) {
    showMessage(error.message || "Contact delete nahi hua.");
  }
}

function chooseContactType(type) {
  typeInput.value = type;

  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.classList.toggle("active", tab.dataset.type === type);
  });

  formTitle.textContent =
    type === "doctor" ? "Add doctor or clinic" : "Add a trusted person";

  const savedContact = contacts[type];

  nameInput.value = savedContact ? savedContact.name : "";
  relationInput.value = savedContact ? savedContact.relationship : "";
  phoneInput.value = savedContact ? savedContact.phone : "";
}

async function loadContacts() {
  try {
    const response = await fetch("/api/contacts");

    if (!response.ok) {
      throw new Error("Contacts load nahi hue.");
    }

    contacts = await response.json();
    displayContacts();
    chooseContactType("emergency");
  } catch (error) {
    showMessage("Contacts load nahi hue. Page refresh karke phir try karein.");
  }
}

document.querySelectorAll(".tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    chooseContactType(tab.dataset.type);
  });
});

document.querySelector("#editEmergency").addEventListener("click", function () {
  chooseContactType("emergency");
  document.querySelector("#formCard").scrollIntoView({ behavior: "smooth" });
});

document.querySelector("#editDoctor").addEventListener("click", function () {
  chooseContactType("doctor");
  document.querySelector("#formCard").scrollIntoView({ behavior: "smooth" });
});

document.querySelector("#deleteEmergency").addEventListener("click", function () {
  deleteContact("emergency");
});

document.querySelector("#deleteDoctor").addEventListener("click", function () {
  deleteContact("doctor");
});

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const contactType = typeInput.value;

  const newContact = {
    contact_type: contactType,
    name: nameInput.value.trim(),
    relationship: relationInput.value.trim(),
    phone: phoneInput.value.trim()
  };

  try {
    const response = await fetch("/api/contacts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(newContact)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Contact save nahi hua.");
    }

    contacts[contactType] = {
      name: newContact.name,
      relationship: newContact.relationship,
      phone: newContact.phone
    };

    displayContacts();
    showMessage("Contact save ho gaya.");
  } catch (error) {
    showMessage(error.message || "Contact save nahi hua.");
  }
});

document.querySelector("#emergencyCall").addEventListener("click", function (event) {
  if (event.currentTarget.classList.contains("disabled")) {
    event.preventDefault();
    showMessage("Pehle trusted person ka number save karo.");
  }
});

document.querySelector("#doctorCall").addEventListener("click", function (event) {
  if (event.currentTarget.classList.contains("disabled")) {
    event.preventDefault();
    showMessage("Pehle doctor ya clinic ka number save karo.");
  }
});

loadContacts();
