// Matrillo ka local learning backend.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const auth = require("./auth");

const projectFolder = path.resolve(__dirname, "..");
const dataFile = path.join(__dirname, "data.json");
const familyFile = path.join(__dirname, "family-sharing.json");
const host = "127.0.0.1";
const port = 8000;

function emptyData() {
  return {
    profile: null,
    medicines: [],
    symptoms: [],
    foodGuidance: [],
    contacts: {},
    familySharing: {
      week: false,
      medicine: false,
      symptoms: false,
      doctor: false
    }
  };
}

function saveStore(store) {
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2));
}

function readStore() {
  try {
    const saved = JSON.parse(fs.readFileSync(dataFile, "utf8"));

    // Purane single-account data ko pehle account ke saath rakhte hain.
    if (saved && saved.accounts && typeof saved.accounts === "object") {
      return saved;
    }

    const oldData = saved && typeof saved === "object" ? saved : emptyData();
    const primaryId = auth.getPrimaryAccountId() || "legacy-account";
    const migrated = { accounts: { [primaryId]: oldData } };

    saveStore(migrated);
    return migrated;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { accounts: {} };
  }
}

function readData(user) {
  const store = readStore();

  if (!store.accounts[user.id]) {
    store.accounts[user.id] = emptyData();
    saveStore(store);
  }

  return store.accounts[user.id];
}

function saveData(user, data) {
  const store = readStore();
  store.accounts[user.id] = data;
  saveStore(store);
}

function getTodayKey() {
  const now = new Date();
  return now.getFullYear() + "-" +
    String(now.getMonth() + 1).padStart(2, "0") + "-" +
    String(now.getDate()).padStart(2, "0");
}

function getSharedPatientDetails(patientId) {
  const patientData = readData({ id: patientId });
  const allowed = patientData.familySharing || {};
  const shared = {
    patientName: patientData.profile ? patientData.profile.name : "Patient"
  };

  if (allowed.week && patientData.profile) {
    shared.pregnancyWeek = patientData.profile.pregnancy_week;
  }

  if (allowed.medicine) {
    const medicines = patientData.medicines || [];
    shared.medicines = {
      count: medicines.length,
      dosesToday: medicines.reduce((total, medicine) => {
        return total + (Array.isArray(medicine.dose_times)
          ? medicine.dose_times.length
          : medicine.dose_time ? 1 : 0);
      }, 0),
      takenToday: medicines.reduce((total, medicine) => {
        const history = Array.isArray(medicine.dose_history) ? medicine.dose_history : [];
        return total + history.filter((dose) =>
          dose.date === getTodayKey() && dose.status === "taken"
        ).length;
      }, 0)
    };
  }

  if (allowed.symptoms) {
    shared.symptoms = (patientData.symptoms || []).slice(0, 3).map((symptom) => ({
      name: symptom.name,
      intensity: symptom.intensity,
      started_at: symptom.started_at
    }));
  }

  if (allowed.doctor) {
    shared.doctor = patientData.contacts ? patientData.contacts.doctor || null : null;
  }

  return shared;
}

function readFamilyLinks() {
  try {
    const links = JSON.parse(fs.readFileSync(familyFile, "utf8"));
    links.invites = links.invites || {};
    links.connections = links.connections || {};
    links.doctorInvites = links.doctorInvites || {};
    links.doctorConnections = links.doctorConnections || {};
    return links;
  } catch (error) {
    if (error.code === "ENOENT") {
      return { invites: {}, connections: {}, doctorInvites: {}, doctorConnections: {} };
    }

    throw error;
  }
}

function saveFamilyLinks(links) {
  fs.writeFileSync(familyFile, JSON.stringify(links, null, 2));
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value);

  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });

  response.end(body);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (part) => {
      body += part;

      if (body.length > 1500000) {
        reject(new Error("Request is too large."));
        request.destroy();
      }
    });

    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Please send valid JSON."));
      }
    });

    request.on("error", reject);
  });
}

async function handleApi(request, response, url, user) {
  const route = url.pathname.replace(/\/$/, "") || "/";
  const role = user.role || "patient";

  if (route.startsWith("/api/family/")) {
    const familyAction = route.endsWith("/connect") || route.endsWith("/shared");
    const neededRole = familyAction ? "family" : "patient";
    if (role !== neededRole) {
      return sendJson(response, 403, { error: "Is action ke liye sahi account type se sign in karo." });
    }
  }

  if (route.startsWith("/api/doctor/")) {
    const neededRole = route.endsWith("/invite") ? "patient" : "doctor";
    if (role !== neededRole) {
      return sendJson(response, 403, { error: "Is action ke liye sahi account type se sign in karo." });
    }
  }

  const patientDataRoute =
    route === "/api/profile" ||
    route.startsWith("/api/medicines") ||
    route === "/api/symptoms" ||
    route.startsWith("/api/food-guidance") ||
    route === "/api/contacts";

  if (patientDataRoute && role !== "patient") {
    return sendJson(response, 403, { error: "Patient data ke liye patient account se sign in karo." });
  }

  // Patient ke liye 24 ghante chalne wala invite code banate hain.
  if (route === "/api/family/invite" && request.method === "POST") {
    const links = readFamilyLinks();

    // Patient ka purana unused code hata dete hain.
    Object.keys(links.invites).forEach((oldCode) => {
      if (links.invites[oldCode].patientId === user.id) {
        delete links.invites[oldCode];
      }
    });

    const code = crypto.randomBytes(4).toString("hex").toUpperCase();

    links.invites[code] = {
      patientId: user.id,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000
    };

    saveFamilyLinks(links);

    return sendJson(response, 201, {
      code,
      expiresInHours: 24
    });
  }

  // Patient doctor ke liye alag invite code banata hai.
  if (route === "/api/doctor/invite" && request.method === "POST") {
    const links = readFamilyLinks();
    Object.keys(links.doctorInvites).forEach((oldCode) => {
      if (links.doctorInvites[oldCode].patientId === user.id) {
        delete links.doctorInvites[oldCode];
      }
    });

    const code = crypto.randomBytes(4).toString("hex").toUpperCase();
    links.doctorInvites[code] = {
      patientId: user.id,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000
    };
    saveFamilyLinks(links);
    return sendJson(response, 201, { code, expiresInHours: 24 });
  }

  // Family member apne account se invite code redeem karta hai.
  if (route === "/api/family/connect" && request.method === "POST") {
    let item;

    try {
      item = await readBody(request);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }

    const code = String(item.code || "").trim().toUpperCase();
    const links = readFamilyLinks();
    const invite = links.invites[code];

    if (!invite || invite.expiresAt < Date.now()) {
      if (invite) delete links.invites[code];

      saveFamilyLinks(links);

      return sendJson(response, 400, {
        error: "Invite code galat hai ya expire ho gaya."
      });
    }

    if (invite.patientId === user.id) {
      return sendJson(response, 400, {
        error: "Apne hi account se connect nahi kar sakte."
      });
    }

    links.connections[user.id] = invite.patientId;
    delete links.invites[code];
    saveFamilyLinks(links);

    return sendJson(response, 200, { connected: true });
  }

  // Doctor apne separate account se patient invite redeem karta hai.
  if (route === "/api/doctor/connect" && request.method === "POST") {
    let item;
    try {
      item = await readBody(request);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }

    const code = String(item.code || "").trim().toUpperCase();
    const links = readFamilyLinks();
    const invite = links.doctorInvites[code];

    if (!invite || invite.expiresAt < Date.now()) {
      if (invite) delete links.doctorInvites[code];
      saveFamilyLinks(links);
      return sendJson(response, 400, {
        error: "Doctor invite code galat hai ya expire ho gaya."
      });
    }

    if (invite.patientId === user.id) {
      return sendJson(response, 400, {
        error: "Patient aur doctor ke liye alag accounts use karo."
      });
    }

    links.doctorConnections[user.id] = invite.patientId;
    delete links.doctorInvites[code];
    saveFamilyLinks(links);
    return sendJson(response, 200, { connected: true });
  }

  if (route === "/api/family/shared" && request.method === "GET") {
    const links = readFamilyLinks();
    const patientId = links.connections[user.id];

    if (!patientId) {
      return sendJson(response, 404, {
        error: "Family account abhi connect nahi hai."
      });
    }

    return sendJson(response, 200, getSharedPatientDetails(patientId));
  }

  if (route === "/api/doctor/shared" && request.method === "GET") {
    const links = readFamilyLinks();
    const patientId = links.doctorConnections[user.id];

    if (!patientId) {
      return sendJson(response, 404, {
        error: "Doctor account abhi patient se connect nahi hai."
      });
    }

    return sendJson(response, 200, getSharedPatientDetails(patientId));
  }

  if (route === "/api/family/preferences" && request.method === "GET") {
    const data = readData(user);
    return sendJson(response, 200, data.familySharing || {
      week: false,
      medicine: false,
      symptoms: false,
      doctor: false
    });
  }

  // Patient apni sharing preferences save karta hai.
  if (route === "/api/family/preferences" && request.method === "POST") {
    let item;

    try {
      item = await readBody(request);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }

    const data = readData(user);

    data.familySharing = {
      week: item.week === true,
      medicine: item.medicine === true,
      symptoms: item.symptoms === true,
      doctor: item.doctor === true
    };

    saveData(user, data);

    return sendJson(response, 200, { saved: true });
  }

  // Patient apne sabhi family connections aur unused invites hata sakta hai.
  if (route === "/api/family/revoke" && request.method === "POST") {
    const links = readFamilyLinks();

    Object.keys(links.invites).forEach((code) => {
      if (links.invites[code].patientId === user.id) delete links.invites[code];
    });
    Object.keys(links.doctorInvites).forEach((code) => {
      if (links.doctorInvites[code].patientId === user.id) delete links.doctorInvites[code];
    });
    Object.keys(links.connections).forEach((familyId) => {
      if (links.connections[familyId] === user.id) delete links.connections[familyId];
    });
    Object.keys(links.doctorConnections).forEach((doctorId) => {
      if (links.doctorConnections[doctorId] === user.id) delete links.doctorConnections[doctorId];
    });

    saveFamilyLinks(links);
    return sendJson(response, 200, { revoked: true });
  }

  const data = readData(user);

  if (request.method === "GET") {
    if (route === "/api/profile") {
      return sendJson(response, 200, data.profile || {});
    }

    if (route === "/api/medicines") {
      return sendJson(response, 200, data.medicines);
    }

    if (route === "/api/symptoms") {
      return sendJson(response, 200, data.symptoms);
    }

    if (route === "/api/food-guidance") {
      return sendJson(response, 200, data.foodGuidance);
    }

    if (route === "/api/contacts") {
      return sendJson(response, 200, data.contacts);
    }

    return sendJson(response, 404, { error: "API route not found." });
  }

  if (request.method === "POST") {
    let item;

    try {
      item = await readBody(request);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }

    if (route === "/api/profile") {
      const name = String(item.name || "").trim();
      const week = Number(item.pregnancy_week || 0);
      const photoData = Object.prototype.hasOwnProperty.call(item, "photo_data")
        ? String(item.photo_data || "")
        : (data.profile && data.profile.photo_data) || "";

      if (!name || (week && (week < 1 || week > 42))) {
        return sendJson(response, 400, {
          error: "Enter a name and a pregnancy week from 1 to 42."
        });
      }

      if (photoData && (photoData.length > 600000 || !/^data:image\/(jpeg|png|webp);base64,/.test(photoData))) {
        return sendJson(response, 400, {
          error: "Profile photo chhoti JPG, PNG, ya WebP image honi chahiye."
        });
      }

      data.profile = {
        name,
        pregnancy_week: week || null,
        due_date: String(item.due_date || ""),
        photo_data: photoData
      };

      saveData(user, data);
      return sendJson(response, 200, { saved: true });
    }

    if (route === "/api/medicines") {
      const stockCount = Number(item.stock_count);
      const unitsPerDose = Number(item.units_per_dose || 1);
      const photo = String(item.photo_data || "");
      const doseTimes = Array.isArray(item.dose_times)
        ? item.dose_times.map((time) => String(time).trim()).filter(Boolean)
        : item.dose_time
          ? [String(item.dose_time).trim()]
          : [];

      if (
        !String(item.name || "").trim() ||
        !String(item.dose || "").trim() ||
        !doseTimes.length ||
        doseTimes.length > 3 ||
        new Set(doseTimes).size !== doseTimes.length ||
        doseTimes.some((time) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
        !Number.isInteger(stockCount) ||
        stockCount < 1 ||
        !Number.isFinite(unitsPerDose) ||
        unitsPerDose <= 0
      ) {
        return sendJson(response, 400, {
          error: "Medicine, dose, 1-3 alag times, tablet count aur per-dose quantity bharo."
        });
      }

      if (photo && (!photo.startsWith("data:image/") || photo.length > 1200000)) {
        return sendJson(response, 400, {
          error: "Photo chhoti image honi chahiye. Dobara photo chuno."
        });
      }

      const medicine = {
        id: Date.now(),
        name: String(item.name).trim(),
        dose: String(item.dose).trim(),
        dose_time: doseTimes[0],
        dose_times: doseTimes,
        note: String(item.note || "").trim(),
        photo_data: photo,
        stock_initial: stockCount,
        stock_remaining: stockCount,
        units_per_dose: unitsPerDose,
        skipped_doses: 0,
        dose_history: [],
        taken: false
      };

      data.medicines.push(medicine);
      saveData(user, data);

      return sendJson(response, 201, medicine);
    }

    if (route === "/api/symptoms") {
      const symptom = {
        id: Date.now(),
        name: String(item.name || "").trim(),
        started_at: String(item.started_at || ""),
        duration: String(item.duration || "").trim(),
        intensity: String(item.intensity || "").trim(),
        notes: String(item.notes || "").trim()
      };

      if (!symptom.name || !symptom.started_at) {
        return sendJson(response, 400, {
          error: "Symptom name and start time are required."
        });
      }

      data.symptoms.unshift(symptom);
      saveData(user, data);

      return sendJson(response, 201, symptom);
    }

    if (route === "/api/food-guidance") {
      const month = Number(item.pregnancy_month);
      const guidance = {
        id: Date.now(),
        pregnancy_month: month,
        category: String(item.category || "").trim(),
        title: String(item.title || "").trim(),
        details: String(item.details || "").trim(),
        source: String(item.source || "").trim()
      };

      if (
        month < 1 ||
        month > 9 ||
        !guidance.category ||
        !guidance.title ||
        !guidance.details
      ) {
        return sendJson(response, 400, {
          error: "Enter month 1–9, category, title and guidance."
        });
      }

      data.foodGuidance.push(guidance);
      saveData(user, data);

      return sendJson(response, 201, guidance);
    }

    if (route === "/api/contacts") {
      const type = String(item.contact_type || "");

      if (!["emergency", "doctor"].includes(type) || !item.name || !item.phone) {
        return sendJson(response, 400, {
          error: "Choose emergency or doctor and enter a name and phone."
        });
      }

      data.contacts[type] = {
        name: String(item.name).trim(),
        relationship: String(item.relationship || "").trim(),
        phone: String(item.phone).trim()
      };

      saveData(user, data);

      return sendJson(response, 200, { saved: true });
    }
  }

  if (request.method === "DELETE") {
    const match = route.match(/^\/api\/food-guidance\/(\d+)$/);

    if (!match) {
      return sendJson(response, 404, { error: "API route not found." });
    }

    const itemId = Number(match[1]);
    const beforeCount = data.foodGuidance.length;

    data.foodGuidance = data.foodGuidance.filter(
      (entry) => entry.id !== itemId
    );

    if (data.foodGuidance.length === beforeCount) {
      return sendJson(response, 404, { error: "Food note not found." });
    }

    saveData(user, data);

    return sendJson(response, 200, { saved: true });
  }

  if (request.method === "PATCH") {
    const match = route.match(/^\/api\/medicines\/(\d+)$/);

    if (!match) {
      return sendJson(response, 404, { error: "API route not found." });
    }

    let item;

    try {
      item = await readBody(request);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }

    const medicine = data.medicines.find(
      (entry) => entry.id === Number(match[1])
    );

    if (!medicine) {
      return sendJson(response, 404, { error: "Medicine not found." });
    }

    const action = String(item.action || (item.taken === true ? "taken" : "skip"));
    const doseDate = String(item.date || "");
    const doseTime = String(item.dose_time || medicine.dose_time || "");
    const allowedTimes = Array.isArray(medicine.dose_times) && medicine.dose_times.length
      ? medicine.dose_times
      : [medicine.dose_time].filter(Boolean);

    if (
      !["taken", "skip"].includes(action) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(doseDate) ||
      !allowedTimes.includes(doseTime)
    ) {
      return sendJson(response, 400, {
        error: "Dose action, date ya reminder time sahi nahi hai."
      });
    }

    medicine.dose_history = Array.isArray(medicine.dose_history)
      ? medicine.dose_history
      : [];

    const alreadyRecorded = medicine.dose_history.some((entry) => {
      const savedTime = entry.dose_time || allowedTimes[0];
      return entry.date === doseDate && savedTime === doseTime;
    });

    if (alreadyRecorded) {
      return sendJson(response, 409, {
        error: "Is time ki dose aaj pehle hi record ho chuki hai."
      });
    }

    medicine.stock_remaining = Number(medicine.stock_remaining || 0);
    medicine.units_per_dose = Number(medicine.units_per_dose || 1);

    if (action === "taken") {
      if (medicine.stock_remaining < medicine.units_per_dose) {
        return sendJson(response, 400, {
          error: "Bachi hui quantity is dose ke liye kaafi nahi hai."
        });
      }

      medicine.stock_remaining -= medicine.units_per_dose;
    } else {
      medicine.skipped_doses = Number(medicine.skipped_doses || 0) + 1;
    }

    medicine.dose_history.push({
      date: doseDate,
      dose_time: doseTime,
      status: action
    });

    const todayTimes = Array.isArray(medicine.dose_times) && medicine.dose_times.length
      ? medicine.dose_times
      : [medicine.dose_time].filter(Boolean);
    const todayRecords = medicine.dose_history.filter((entry) => entry.date === doseDate);
    medicine.taken = todayTimes.length > 0 && todayTimes.every((time) =>
      todayRecords.some((entry) => (entry.dose_time || todayTimes[0]) === time && entry.status === "taken")
    );

    saveData(user, data);

    return sendJson(response, 200, medicine);
  }

  return sendJson(response, 405, {
    error: "This method is not available for that route."
  });
}

function sendPage(request, response, url) {
  let requestedPath;

  try {
    requestedPath = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400);
    return response.end("Bad address");
  }

  if (requestedPath === "/") {
    requestedPath = "/index.html";
  }

  const normalizedPath = requestedPath.replace(/\\/g, "/");
  const firstFolder = normalizedPath.split("/").filter(Boolean)[0] || "";
  const blockedFile = /\.(json|md|bak|log)$/i.test(normalizedPath);
  if (firstFolder.toLowerCase() === "backend" || blockedFile) {
    response.writeHead(404);
    return response.end("File not found");
  }

  const filePath = path.resolve(projectFolder, "." + requestedPath);

  if (!filePath.startsWith(projectFolder + path.sep)) {
    response.writeHead(403);
    return response.end("Not allowed");
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(404);
      return response.end("File not found");
    }

    const extension = path.extname(filePath);
    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".svg": "image/svg+xml"
    };

    response.writeHead(200, {
      "Content-Type": types[extension] || "application/octet-stream"
    });

    response.end(contents);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://" + host + ":" + port);

  if (url.pathname.startsWith("/api/auth/")) {
    auth.handleAuth(request, response, url).catch((error) => {
      console.error(error);
      sendJson(response, 500, { error: "Login mein dikkat aayi." });
    });
    return;
  }

  const user = auth.currentUser(request);

  if (url.pathname.startsWith("/api/") && !user) {
    return sendJson(response, 401, { error: "Please sign in first." });
  }

  if (url.pathname.startsWith("/api/")) {
    handleApi(request, response, url, user).catch((error) => {
      console.error(error);
      sendJson(response, 500, {
        error: "Something went wrong in the demo server."
      });
    });
    return;
  }

  if (request.method !== "GET") {
    response.writeHead(405);
    return response.end("Only page requests are supported here.");
  }

  const publicPage =
    url.pathname === "/" ||
    url.pathname.startsWith("/welcome/") ||
    url.pathname.startsWith("/login/");

  if (!publicPage && !user) {
    response.writeHead(302, { Location: "/login/index.html" });
    return response.end();
  }

  if (user) {
    const pagePath = url.pathname.toLowerCase();
    const patientPage = [
      "/dashboard/",
      "/medicine_schedule/",
      "/syptoms/",
      "/food_guide/",
      "/contacts/",
      "/profile_setting/"
    ].some((folder) => pagePath.startsWith(folder));
    const familyPage = pagePath.startsWith("/family/");
    const doctorPage = pagePath.startsWith("/doctor/");
    const role = user.role || "patient";

    if (patientPage && role !== "patient") {
      response.writeHead(302, {
        Location: role === "doctor" ? "/doctor/index.html" : "/family/index.html"
      });
      return response.end();
    }

    if (familyPage && !["patient", "family"].includes(role)) {
      response.writeHead(302, { Location: "/doctor/index.html" });
      return response.end();
    }

    if (doctorPage && role !== "doctor") {
      response.writeHead(302, {
        Location: role === "family" ? "/family/index.html" : "/Dashboard/index.html"
      });
      return response.end();
    }
  }

  sendPage(request, response, url);
});

server.listen(port, host, () => {
  console.log("Matrillo demo is ready at http://" + host + ":" + port);
  console.log("Use sample details only. Stop the server with Ctrl+C.");
});
