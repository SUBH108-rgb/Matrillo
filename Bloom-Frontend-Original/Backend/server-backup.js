// Matrillo's small local backend for learning Node.js.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const projectFolder = path.resolve(__dirname, "..");
const dataFile = path.join(__dirname, "data.json");
const host = "127.0.0.1";
const port = 8000;

function emptyData() {
  return {
    profile: null,
    medicines: [],
    symptoms: [],
    foodGuidance: [],
    contacts: {}
  };
}

// Read saved data from a JSON file. Make a blank file on the first run.
function readData() {
  try {
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const data = emptyData();
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
    return data;
  }
}

function saveData(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  response.end(body);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (part) => {
      body += part;
      if (body.length > 20000) {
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

async function handleApi(request, response, url) {
  const route = url.pathname.replace(/\/$/, "") || "/";
  const data = readData();

  if (request.method === "GET") {
    if (route === "/api/profile") return sendJson(response, 200, data.profile || {});
    if (route === "/api/medicines") return sendJson(response, 200, data.medicines);
    if (route === "/api/symptoms") return sendJson(response, 200, data.symptoms);
    if (route === "/api/food-guidance") return sendJson(response, 200, data.foodGuidance);
    if (route === "/api/contacts") return sendJson(response, 200, data.contacts);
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
      if (!name || (week && (week < 1 || week > 42))) {
        return sendJson(response, 400, { error: "Enter a name and a pregnancy week from 1 to 42." });
      }
      data.profile = {
        name,
        pregnancy_week: week || null,
        due_date: String(item.due_date || "")
      };
      saveData(data);
      return sendJson(response, 200, { saved: true });
    }

    if (route === "/api/medicines") {
      const medicine = {
        id: Date.now(),
        name: String(item.name || "").trim(),
        dose: String(item.dose || "").trim(),
        dose_time: String(item.dose_time || "").trim(),
        note: String(item.note || "").trim(),
        taken: false
      };
      if (!medicine.name || !medicine.dose || !medicine.dose_time) {
        return sendJson(response, 400, { error: "Medicine name, dose and time are required." });
      }
      data.medicines.push(medicine);
      saveData(data);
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
        return sendJson(response, 400, { error: "Symptom name and start time are required." });
      }
      data.symptoms.unshift(symptom);
      saveData(data);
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
      if (month < 1 || month > 9 || !guidance.category || !guidance.title || !guidance.details) {
        return sendJson(response, 400, { error: "Enter month 1–9, category, title and guidance." });
      }
      data.foodGuidance.push(guidance);
      saveData(data);
      return sendJson(response, 201, guidance);
    }

    if (route === "/api/contacts") {
      const type = String(item.contact_type || "");
      if (!["emergency", "doctor"].includes(type) || !item.name || !item.phone) {
        return sendJson(response, 400, { error: "Choose emergency or doctor and enter a name and phone." });
      }
      data.contacts[type] = {
        name: String(item.name).trim(),
        relationship: String(item.relationship || "").trim(),
        phone: String(item.phone).trim()
      };
      saveData(data);
      return sendJson(response, 200, { saved: true });
    }
  }


  if (request.method === "DELETE") {
    const match = route.match(/^\/api\/food-guidance\/(\d+)$/);
    if (!match) return sendJson(response, 404, { error: "API route not found." });
    const itemId = Number(match[1]);
    const beforeCount = data.foodGuidance.length;
    data.foodGuidance = data.foodGuidance.filter((entry) => entry.id !== itemId);
    if (data.foodGuidance.length === beforeCount) {
      return sendJson(response, 404, { error: "Food note not found." });
    }
    saveData(data);
    return sendJson(response, 200, { saved: true });
  }

  if (request.method === "PATCH") {
    const match = route.match(/^\/api\/medicines\/(\d+)$/);
    if (!match) return sendJson(response, 404, { error: "API route not found." });

    let item;
    try {
      item = await readBody(request);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }

    const medicine = data.medicines.find((entry) => entry.id === Number(match[1]));
    if (!medicine) return sendJson(response, 404, { error: "Medicine not found." });
    medicine.taken = Boolean(item.taken);
    saveData(data);
    return sendJson(response, 200, { saved: true });
  }

  return sendJson(response, 405, { error: "This method is not available for that route." });
}

function sendPage(request, response, url) {
  let requestedPath;
  try {
    requestedPath = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400);
    return response.end("Bad address");
  }

  if (requestedPath === "/") requestedPath = "/index.html";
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
    response.writeHead(200, { "Content-Type": types[extension] || "application/octet-stream" });
    response.end(contents);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://" + host + ":" + port);

  if (url.pathname.startsWith("/api/")) {
    handleApi(request, response, url).catch((error) => {
      console.error(error);
      sendJson(response, 500, { error: "Something went wrong in the demo server." });
    });
    return;
  }

  if (request.method !== "GET") {
    response.writeHead(405);
    return response.end("Only page requests are supported here.");
  }

  sendPage(request, response, url);
});

server.listen(port, host, () => {
  readData();
  console.log("Matrillo demo is ready at http://" + host + ":" + port);
  console.log("Use sample details only. Stop the server with Ctrl+C.");
});
