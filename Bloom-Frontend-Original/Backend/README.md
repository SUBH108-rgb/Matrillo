# Bloom local Node.js backend

This beginner project uses Node.js built-in modules. SMS one-time passwords are sent by Twilio Verify when its environment settings are configured.

## Start the website

1. Open the `idealab project` folder in VS Code.
2. Open **Terminal → New Terminal**.
3. Run `cd Backend` (on Windows, `cd backend` also works).
4. Run `npm start` and keep the terminal open.
5. Open `http://127.0.0.1:8000/` in your browser.

Press **Ctrl+C** in the server terminal when you want to stop it.

## What it saves

The server stores accounts in `auth.json`, and per-account profile, medicines, symptoms, food notes, and contacts in `data.json`. Family and doctor invite relationships are stored in `family-sharing.json`. These local runtime files are created as the app is used; keep them in your project folder to keep your own accounts and records.

## Phone sign-in and password reset

- New accounts need a name, email, mobile number, role, and password. The mobile number must receive an SMS OTP before the account is created.
- Sign in with either the account email or its verified mobile number, plus the password.
- If a password is forgotten, request an OTP using the account email or mobile. The code goes only to that account's verified phone number.
- Accounts created before adding a phone can sign in with email and password, then verify a phone from Profile & Settings.

For SMS delivery, create a Twilio Verify service. Copy `.env.example` to a new file named `.env` in this `Backend` folder, then fill `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID`. Keep `.env` private; never upload it or paste its values into a chat. Twilio may charge for verification messages. Without those settings the app reports that SMS is not configured; it does not show fake OTPs.

Medicine entries accept up to three daily reminder times, an optional compressed medicine photo, and current tablet stock. Each scheduled time gets its own taken/skip record. The browser page handles the in-page reminder sound; the server does not send background push notifications.

Family and doctor views use different patient-issued one-time codes that expire after 24 hours. They see only the fields enabled in the patient’s sharing choices. The doctor page is a learning demo, not a clinical record.

## Learning-project limits

JSON records are not encrypted. Keep the server on your own computer and use sample details only. SMS settings and OTP delivery do not make this a production-ready patient system. The phone links only open the device’s dialer after a user taps; the site does not call anyone itself. Food guidance is manually entered and is not reviewed by this app.
