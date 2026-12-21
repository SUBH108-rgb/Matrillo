// Profile aur preferences backend mein save hote hain.
const form = document.querySelector("#profileForm");
const toast = document.querySelector("#toast");
let profilePhotoData = "";
let cameraStream = null;

function ageFromDateOfBirth(value) {
  if (!value) return null;
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  const birth = new Date(year, month - 1, day);
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) return null;
  const today = new Date();
  let age = today.getFullYear() - year;
  if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) age--;
  return age >= 0 ? age : null;
}

function updateAgePreview() {
  const dateOfBirth = document.querySelector("#dateOfBirth").value;
  const age = ageFromDateOfBirth(dateOfBirth);
  const display = document.querySelector("#ageDisplay");
  let hindi = false;
  try { hindi = localStorage.getItem("bloom-language") === "hi"; } catch (_) {}
  if (age !== null) {
    display.textContent = hindi ? "उम्र: " + age + " वर्ष" : "Age: " + age + (age === 1 ? " year" : " years");
  } else if (dateOfBirth) {
    display.textContent = hindi ? "भविष्य की तारीख न चुनें।" : "Enter a valid date of birth that is not in the future.";
  } else {
    display.textContent = hindi ? "उम्र जानने के लिए जन्मतिथि जोड़ें।" : "Add your date of birth to calculate age.";
  }
}
window.updateProfileAgePreview = updateAgePreview;

const dateOfBirthInput = document.querySelector("#dateOfBirth");
const todayForDateInput = new Date();
dateOfBirthInput.max = todayForDateInput.getFullYear() + "-" + String(todayForDateInput.getMonth() + 1).padStart(2, "0") + "-" + String(todayForDateInput.getDate()).padStart(2, "0");
dateOfBirthInput.addEventListener("input", updateAgePreview);

function showMessage(message) {
  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(function () {
    toast.classList.remove("show");
  }, 2500);
}

function displayProfile(profile) {
  profile = profile || {};
  document.querySelector("#name").value = profile.name || "";
  document.querySelector("#dateOfBirth").value = profile.date_of_birth || "";
  document.querySelector("#week").value = profile.pregnancy_week || "";
  document.querySelector("#dueDate").value = profile.due_date || "";
  document.querySelector("#timezone").value = "local";

  document.querySelector("#profileHeading").textContent =
    profile.name || "Your profile";

  document.querySelector("#avatarLetter").textContent =
    profile.name ? profile.name.charAt(0).toUpperCase() : "A";

  profilePhotoData = profile.photo_data || "";
  updatePhotoPreview();
  updateAgePreview();
}

function updatePhotoPreview() {
  const image = document.querySelector("#avatarPhoto");
  const letter = document.querySelector("#avatarLetter");
  const removeButton = document.querySelector("#removeProfilePhoto");
  if (profilePhotoData) {
    image.src = profilePhotoData;
    image.classList.remove("hidden");
    letter.classList.add("hidden");
    removeButton.classList.remove("hidden");
  } else {
    image.removeAttribute("src");
    image.classList.add("hidden");
    letter.classList.remove("hidden");
    removeButton.classList.add("hidden");
  }
}

function resizeProfilePhoto(file) {
  return new Promise(function (resolve, reject) {
    const image = new Image();
    const imageUrl = URL.createObjectURL(file);
    image.onload = function () {
      const side = Math.min(480 / Math.max(image.width, image.height), 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * side);
      canvas.height = Math.round(image.height * side);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(imageUrl);
      resolve(canvas.toDataURL("image/jpeg", 0.75));
    };
    image.onerror = function () {
      URL.revokeObjectURL(imageUrl);
      reject(new Error("Photo khul nahi payi. JPG ya PNG photo try karo."));
    };
    image.src = imageUrl;
  });
}

async function chooseProfilePhoto(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showMessage("Image file chuno.");
    input.value = "";
    return;
  }
  try {
    profilePhotoData = await resizeProfilePhoto(file);
    updatePhotoPreview();
    showMessage("Photo ready hai. Save profile dabao.");
  } catch (error) {
    showMessage(error.message);
  }
}

document.querySelector("#devicePhoto").addEventListener("change", function () {
  chooseProfilePhoto(this);
});

function closeProfileCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(function (track) { track.stop(); });
    cameraStream = null;
  }
  document.querySelector("#cameraPreview").srcObject = null;
  document.querySelector("#cameraBox").classList.add("hidden");
}

document.querySelector("#openCamera").addEventListener("click", async function () {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showMessage("Camera use karne ke liye localhost ya secure website kholo. Device se photo choose kar sakte ho.");
    return;
  }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false
    });
    const video = document.querySelector("#cameraPreview");
    video.srcObject = cameraStream;
    document.querySelector("#cameraBox").classList.remove("hidden");
    await video.play();
  } catch (error) {
    showMessage("Camera permission allow karo, ya device se photo choose karo.");
  }
});

document.querySelector("#takePhoto").addEventListener("click", function () {
  const video = document.querySelector("#cameraPreview");
  if (!video.videoWidth || !video.videoHeight) {
    showMessage("Camera abhi ready nahi hai. Ek pal rukkar try karo.");
    return;
  }
  const scale = Math.min(480 / Math.max(video.videoWidth, video.videoHeight), 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  profilePhotoData = canvas.toDataURL("image/jpeg", 0.75);
  updatePhotoPreview();
  closeProfileCamera();
  showMessage("Photo ready hai. Save profile dabao.");
});

document.querySelector("#closeCamera").addEventListener("click", closeProfileCamera);
window.addEventListener("pagehide", closeProfileCamera);

document.querySelector("#removeProfilePhoto").addEventListener("click", function () {
  profilePhotoData = "";
  document.querySelector("#devicePhoto").value = "";
  updatePhotoPreview();
  showMessage("Photo hata di. Save profile dabakar change save karo.");
});

async function loadProfile() {
  try {
    const response = await fetch("/api/profile");

    if (!response.ok) {
      throw new Error("Profile load nahi hua.");
    }

    const profile = await response.json();
    displayProfile(profile);
  } catch (error) {
    showMessage("Profile load nahi hua. Page refresh karke phir try karein.");
  }
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const profile = {
    name: document.querySelector("#name").value.trim(),
    date_of_birth: document.querySelector("#dateOfBirth").value,
    pregnancy_week: Number(document.querySelector("#week").value),
    due_date: document.querySelector("#dueDate").value,
    photo_data: profilePhotoData
  };

  try {
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(profile)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Profile save nahi hua.");
    }

    displayProfile(profile);
    showMessage("Profile save ho gaya.");
  } catch (error) {
    showMessage(error.message || "Profile save nahi hua.");
  }
});

async function loadPreferences() {
  try {
    const response = await fetch("/api/preferences");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Preferences load nahi hui.");
    if (!result.configured?.settings) {
      let legacy = {};
      try { legacy = JSON.parse(localStorage.getItem("bloom-settings") || "{}"); } catch (_) {}
      const migrated = {};
      ["medicine", "medicineNames", "weeklyNote"].forEach(function (key) {
        if (typeof legacy[key] === "boolean") migrated[key] = legacy[key];
      });
      if (Object.keys(migrated).length) {
        const saveResponse = await fetch("/api/preferences", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: migrated })
        });
        if (!saveResponse.ok) throw new Error("Old preferences database mein migrate nahi hui.");
        result.settings = Object.assign({}, result.settings, migrated);
      }
    }
    document.querySelectorAll("[data-setting]").forEach(function (toggle) {
      toggle.checked = result.settings?.[toggle.dataset.setting] === true;
    });
  } catch (error) { showMessage(error.message || "Preferences load nahi hui."); }
}

document.querySelector("#savePreferences").addEventListener("click", async function () {
  const settings = {};
  document.querySelectorAll("[data-setting]").forEach(function (toggle) {
    settings[toggle.dataset.setting] = toggle.checked;
  });
  try {
    const response = await fetch("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: settings })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Preferences save nahi hui.");
    showMessage("Preferences database mein save ho gayi.");
  } catch (error) { showMessage(error.message || "Preferences save nahi hui."); }
});

loadProfile();
loadPreferences();

// Sign-in account par verified mobile number dikhate hain.
fetch("/api/auth/me")
  .then(function (response) { return response.json(); })
  .then(function (result) {
    const user = result.user || {};
    document.querySelector("#phoneStatus").textContent = user.phone
      ? "Verified number: " + user.phone + ". Password reset OTP yahin aayega."
      : "Forgot-password OTP ke liye apna mobile number verify karo.";
    document.querySelector("#accountPhone").value = user.phone || "";
  })
  .catch(function () {});

let phoneOtpSent = false;
document.querySelector("#phoneForm").addEventListener("submit", async function (event) {
  event.preventDefault();
  const phone = document.querySelector("#accountPhone").value.trim();
  const codeBox = document.querySelector("#phoneOtp");
  try {
    if (!phoneOtpSent) {
      const response = await fetch("/api/auth/phone/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "OTP nahi bheja gaya.");
      phoneOtpSent = true;
      document.querySelector("#phoneOtpField").hidden = false;
      codeBox.required = true;
      document.querySelector("#phoneSubmit").textContent = "Verify and save number";
      showMessage("OTP tumhare phone par bhej diya.");
      return;
    }

    const response = await fetch("/api/auth/phone/verify-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: phone, code: codeBox.value.trim() })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Number verify nahi hua.");
    phoneOtpSent = false;
    document.querySelector("#phoneOtpField").hidden = true;
    codeBox.required = false;
    codeBox.value = "";
    document.querySelector("#phoneSubmit").textContent = "Send verification OTP";
    document.querySelector("#phoneStatus").textContent = "Verified number: " + phone + ". Password reset OTP yahin aayega.";
    showMessage("Mobile number verify aur save ho gaya.");
  } catch (error) { showMessage(error.message || "Mobile number update nahi hua."); }
});

document.querySelector("#logoutButton").addEventListener("click", async function () {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } finally {
    window.location.href = "../login/index.html";
  }
});
