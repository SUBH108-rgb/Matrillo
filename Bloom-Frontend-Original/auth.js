const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scrypt = promisify(crypto.scrypt);
const authFile = path.join(__dirname, "auth.json");
const sessions = new Map();
const pendingSignups = new Map();
const pendingPhoneChanges = new Map();
const pendingPasswordResets = new Map();
const recentOtpSends = new Map();

// Local Twilio settings .env file se load karte hain agar Windows env vars set na hon.
function loadLocalSettings() {
  const envPath = path.join(__dirname, ".env");
  try {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    lines.forEach((line) => {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]]) return;
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
    });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

loadLocalSettings();

function saveAccounts(accounts) {
  fs.writeFileSync(authFile, JSON.stringify(accounts, null, 2));
}

function readAccounts() {
  try {
    const saved = JSON.parse(fs.readFileSync(authFile, "utf8"));
    if (saved && !Array.isArray(saved) && saved.email) {
      const oldAccount = { ...saved, id: saved.id || crypto.randomUUID() };
      saveAccounts([oldAccount]);
      return [oldAccount];
    }
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function getPrimaryAccountId() {
  const accounts = readAccounts();
  return accounts.length ? accounts[0].id : null;
}

function sendAuthJson(response, status, data, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  response.end(JSON.stringify(data));
}

function getCookie(request, cookieName) {
  const cookies = (request.headers.cookie || "").split(";");
  for (const cookie of cookies) {
    const parts = cookie.trim().split("=");
    const name = parts.shift();
    if (name === cookieName) return decodeURIComponent(parts.join("="));
  }
  return "";
}

function currentUser(request) {
  const token = getCookie(request, "bloom_session");
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session.user;
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (part) => {
      body += part;
      if (body.length > 10000) {
        reject(new Error("Request is too large."));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Please enter valid information."));
      }
    });
    request.on("error", reject);
  });
}

async function makePasswordHash(password, salt) {
  return scrypt(password, salt, 64);
}

function normalizePhone(value) {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) return "+91" + digits;
  if (/^91[6-9]\d{9}$/.test(digits)) return "+" + digits;
  if (/^\+[1-9]\d{7,14}$/.test(raw.replace(/[\s()-]/g, ""))) {
    return raw.replace(/[\s()-]/g, "");
  }
  return "";
}

function lookupAccount(accounts, identifier) {
  const value = String(identifier || "").trim().toLowerCase();
  const phone = normalizePhone(identifier);
  return accounts.find((account) =>
    account.email === value || (phone && account.phone === phone)
  );
}

function twilioSettings() {
  const settings = {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    serviceSid: process.env.TWILIO_VERIFY_SERVICE_SID
  };
  if (!settings.accountSid || !settings.authToken || !settings.serviceSid) {
    throw new Error("SMS OTP abhi set up nahi hai. Twilio settings add karo.");
  }
  return settings;
}

async function callTwilio(pathPart, values) {
  const settings = twilioSettings();
  const credentials = Buffer.from(settings.accountSid + ":" + settings.authToken).toString("base64");
  const response = await fetch(
    "https://verify.twilio.com/v2/Services/" + settings.serviceSid + "/" + pathPart,
    {
      method: "POST",
      headers: {
        Authorization: "Basic " + credentials,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams(values)
    }
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? "Twilio settings check karo."
      : "SMS OTP bhejna ya verify karna nahi ho saka.";
    throw new Error(message);
  }
  return result;
}

function allowOtpSend(phone) {
  const now = Date.now();
  const saved = recentOtpSends.get(phone) || { startedAt: now, count: 0, lastSentAt: 0 };
  if (now - saved.startedAt > 60 * 60 * 1000) {
    saved.startedAt = now;
    saved.count = 0;
  }
  if (now - saved.lastSentAt < 60 * 1000) {
    return "Thoda ruk kar OTP dobara mangna.";
  }
  if (saved.count >= 5) {
    return "Is number par OTP ki limit poori ho gayi. Ek ghante baad try karo.";
  }
  saved.count += 1;
  saved.lastSentAt = now;
  recentOtpSends.set(phone, saved);
  return "";
}

async function sendSmsCode(phone) {
  const limitMessage = allowOtpSend(phone);
  if (limitMessage) throw new Error(limitMessage);
  try {
    await callTwilio("Verifications", { To: phone, Channel: "sms" });
  } catch (error) {
    const saved = recentOtpSends.get(phone);
    if (saved) {
      saved.count = Math.max(0, saved.count - 1);
      saved.lastSentAt = 0;
    }
    throw error;
  }
}

async function verifySmsCode(phone, code) {
  if (!/^\d{4,10}$/.test(String(code || "").trim())) return false;
  try {
    const result = await callTwilio("VerificationCheck", {
      To: phone,
      Code: String(code).trim()
    });
    return result.status === "approved";
  } catch {
    return false;
  }
}

function createSession(account) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    user: {
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone || "",
      role: ["patient", "family", "doctor"].includes(account.role) ? account.role : "patient"
    },
    expiresAt: Date.now() + 24 * 60 * 60 * 1000
  });
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return "bloom_session=" + token +
    "; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400" + secure;
}

function invalidateSessions(accountId) {
  sessions.forEach((session, token) => {
    if (session.user.id === accountId) sessions.delete(token);
  });
}

async function handleAuth(request, response, url) {
  const route = url.pathname.replace(/\/$/, "");

  if (request.method === "GET" && route === "/api/auth/me") {
    const user = currentUser(request);
    return sendAuthJson(response, 200, { loggedIn: Boolean(user), user: user || null });
  }

  if (request.method !== "POST") {
    return sendAuthJson(response, 404, { error: "Login route not found." });
  }

  if (route === "/api/auth/logout") {
    sessions.delete(getCookie(request, "bloom_session"));
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    return sendAuthJson(response, 200, { loggedOut: true }, {
      "Set-Cookie": "bloom_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" + secure
    });
  }

  let details;
  try {
    details = await readRequestBody(request);
  } catch (error) {
    return sendAuthJson(response, 400, { error: error.message });
  }

  const accounts = readAccounts();

  if (route === "/api/auth/register/send-code") {
    const name = String(details.name || "").trim();
    const email = String(details.email || "").trim().toLowerCase();
    const phone = normalizePhone(details.phone);
    const password = String(details.password || "");
    const role = String(details.role || "patient");
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !phone || password.length < 8 || !["patient", "family", "doctor"].includes(role)) {
      return sendAuthJson(response, 400, {
        error: "Name, valid email, mobile number, role aur 8+ character password bharo. Number +91 ke saath ho sakta hai."
      });
    }
    if (accounts.some((account) => account.email === email || account.phone === phone)) {
      return sendAuthJson(response, 409, { error: "Yeh email ya mobile number pehle se account mein hai. Sign in karo." });
    }
    try {
      await sendSmsCode(phone);
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = (await makePasswordHash(password, salt)).toString("hex");
      pendingSignups.set(phone, {
        id: crypto.randomUUID(), name, email, phone, role, salt, hash,
        expiresAt: Date.now() + 10 * 60 * 1000
      });
      return sendAuthJson(response, 200, { codeSent: true, phone });
    } catch (error) {
      return sendAuthJson(response, 503, { error: error.message || "OTP send nahi ho saka." });
    }
  }

  if (route === "/api/auth/register/verify-code") {
    const phone = normalizePhone(details.phone);
    const pending = pendingSignups.get(phone);
    if (!pending || pending.expiresAt < Date.now()) {
      pendingSignups.delete(phone);
      return sendAuthJson(response, 400, { error: "Signup OTP expire ho gaya. Dobara account form bharo." });
    }
    if (accounts.some((account) => account.email === pending.email || account.phone === phone)) {
      pendingSignups.delete(phone);
      return sendAuthJson(response, 409, { error: "Yeh email ya mobile number pehle se account mein hai." });
    }
    if (!(await verifySmsCode(phone, details.code))) {
      return sendAuthJson(response, 400, { error: "OTP sahi nahi hai ya expire ho gaya." });
    }
    const account = {
      id: pending.id, name: pending.name, email: pending.email, phone,
      phoneVerified: true, role: pending.role, salt: pending.salt, hash: pending.hash
    };
    accounts.push(account);
    saveAccounts(accounts);
    pendingSignups.delete(phone);
    return sendAuthJson(response, 201, { loggedIn: true, name: account.name, role: account.role }, {
      "Set-Cookie": createSession(account)
    });
  }

  if (route === "/api/auth/login") {
    const account = lookupAccount(accounts, details.identifier);
    const password = String(details.password || "");
    if (!account || !account.salt || !account.hash) {
      return sendAuthJson(response, 401, { error: "Email/mobile ya password sahi nahi hai." });
    }
    const enteredHash = await makePasswordHash(password, account.salt);
    const savedHash = Buffer.from(account.hash, "hex");
    if (enteredHash.length !== savedHash.length || !crypto.timingSafeEqual(enteredHash, savedHash)) {
      return sendAuthJson(response, 401, { error: "Email/mobile ya password sahi nahi hai." });
    }
    account.role = ["patient", "family", "doctor"].includes(account.role) ? account.role : "patient";
    return sendAuthJson(response, 200, { loggedIn: true, name: account.name, role: account.role }, {
      "Set-Cookie": createSession(account)
    });
  }

  if (route === "/api/auth/reset/send-code") {
    const account = lookupAccount(accounts, details.identifier);
    if (!account || !account.phone || account.phoneVerified !== true) {
      // Same response as a successful request, so account lookup is not exposed.
      return sendAuthJson(response, 200, { codeSent: true, message: "Agar account ka verified number hai, OTP us par bheja gaya hai." });
    }
    try {
      await sendSmsCode(account.phone);
      pendingPasswordResets.set(account.phone, {
        accountId: account.id,
        expiresAt: Date.now() + 10 * 60 * 1000
      });
      return sendAuthJson(response, 200, { codeSent: true, message: "OTP registered mobile par bhej diya." });
    } catch (error) {
      return sendAuthJson(response, 503, { error: error.message || "OTP send nahi ho saka." });
    }
  }

  if (route === "/api/auth/reset/verify-code") {
    const identifier = String(details.identifier || "");
    const account = lookupAccount(accounts, identifier);
    const phone = account && account.phone;
    const pending = phone && pendingPasswordResets.get(phone);
    const newPassword = String(details.newPassword || "");
    if (newPassword.length < 8) {
      return sendAuthJson(response, 400, { error: "Naya password kam se kam 8 characters ka rakho." });
    }
    if (!account || !phone || !account.phoneVerified || !pending || pending.accountId !== account.id || pending.expiresAt < Date.now()) {
      return sendAuthJson(response, 400, { error: "OTP expire ho gaya ya reset request nahi mili. OTP dobara mangao." });
    }
    if (!(await verifySmsCode(phone, details.code))) {
      return sendAuthJson(response, 400, { error: "OTP sahi nahi hai ya expire ho gaya." });
    }
    account.salt = crypto.randomBytes(16).toString("hex");
    account.hash = (await makePasswordHash(newPassword, account.salt)).toString("hex");
    saveAccounts(accounts);
    pendingPasswordResets.delete(phone);
    invalidateSessions(account.id);
    return sendAuthJson(response, 200, { passwordUpdated: true });
  }

  if (route === "/api/auth/phone/send-code") {
    const user = currentUser(request);
    if (!user) return sendAuthJson(response, 401, { error: "Pehle sign in karo." });
    const phone = normalizePhone(details.phone);
    if (!phone) return sendAuthJson(response, 400, { error: "Mobile number +91 ke saath sahi tarah dalo." });
    if (accounts.some((account) => account.phone === phone && account.id !== user.id)) {
      return sendAuthJson(response, 409, { error: "Yeh number doosre account mein pehle se hai." });
    }
    try {
      await sendSmsCode(phone);
      pendingPhoneChanges.set(user.id, { phone, expiresAt: Date.now() + 10 * 60 * 1000 });
      return sendAuthJson(response, 200, { codeSent: true, phone });
    } catch (error) {
      return sendAuthJson(response, 503, { error: error.message || "OTP send nahi ho saka." });
    }
  }

  if (route === "/api/auth/phone/verify-code") {
    const user = currentUser(request);
    if (!user) return sendAuthJson(response, 401, { error: "Pehle sign in karo." });
    const pending = pendingPhoneChanges.get(user.id);
    if (!pending || pending.expiresAt < Date.now() || normalizePhone(details.phone) !== pending.phone) {
      return sendAuthJson(response, 400, { error: "Phone verification expire ho gayi. Naya OTP mangao." });
    }
    if (!(await verifySmsCode(pending.phone, details.code))) {
      return sendAuthJson(response, 400, { error: "OTP sahi nahi hai ya expire ho gaya." });
    }
    const account = accounts.find((saved) => saved.id === user.id);
    if (!account) return sendAuthJson(response, 404, { error: "Account nahi mila." });
    account.phone = pending.phone;
    account.phoneVerified = true;
    saveAccounts(accounts);
    pendingPhoneChanges.delete(user.id);
    invalidateSessions(account.id);
    return sendAuthJson(response, 200, { phoneUpdated: true }, {
      "Set-Cookie": createSession(account)
    });
  }

  return sendAuthJson(response, 404, { error: "Login route not found." });
}

module.exports = { handleAuth, currentUser, getPrimaryAccountId };
