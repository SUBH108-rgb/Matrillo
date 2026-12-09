// Twilio Verify sends and checks the one-time codes used by account flows.
const AppError = require("../utils/AppError");

// Local signup tests can use a fixed code; production always goes through Twilio.
function localTestCode() {
  if (process.env.NODE_ENV === "production") return "";
  const code = String(process.env.DEV_OTP_CODE || "").trim();
  return /^\d{4,10}$/.test(code) ? code : "";
}

// Store phone numbers in a consistent international format before sending OTPs.
exports.normalizePhone = (value) => {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");

  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;

  const international = raw.replace(/[\s()-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(international) ? international : "";
};

function twilioSettings() {
  // Fail clearly when SMS is not configured instead of generating a pretend code.
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID) {
    throw new AppError("SMS OTP is not configured. Add Twilio settings in .env.", 503);
  }

  return { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID };
}

function twilioAuthorization(accountSid, authToken) {
  // Twilio accepts these credentials through HTTP Basic authentication.
  return `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
}

// Ask Twilio Verify to send an SMS code to this phone.
exports.sendOtp = async (phone) => {
  // A local test code lets signup and database saves be checked without SMS.
  const testCode = localTestCode();
  if (testCode) return { testCode };

  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = twilioSettings();
  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/Verifications`,
    {
      method: "POST",
      headers: {
        Authorization: twilioAuthorization(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN),
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({ To: phone, Channel: "sms" })
    }
  );

  if (!response.ok) {
    throw new AppError("Could not send OTP. Check Twilio configuration and try again.", 503);
  }
  return {};
};

// Return true only when Twilio approves this exact phone and code pair.
exports.verifyOtp = async (phone, code) => {
  const testCode = localTestCode();
  if (testCode) return String(code || "").trim() === testCode;

  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = twilioSettings();
  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/VerificationCheck`,
    {
      method: "POST",
      headers: {
        Authorization: twilioAuthorization(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN),
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({ To: phone, Code: String(code || "") })
    }
  );

  const result = await response.json().catch(() => ({}));
  return response.ok && result.status === "approved";
};
