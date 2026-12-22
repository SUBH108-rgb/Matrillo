# Matrillo Pregnancy Care

Matrillo is a pregnancy-care website with a Vite-built HTML, CSS and JavaScript frontend and a Node.js/Express + MongoDB backend. The maintained application runs both parts from one HTTP server:

- `Backend-Production` contains the Express API and starts the HTTP server.
- `Bloom-Frontend-Original` contains the source pages, styles, browser JavaScript and Vite configuration. Its production build is written to `dist/`.
- `src/app.js` serves Vite output in production, editable source pages during local development, and exposes the `/api` routes.
- MongoDB stores account profiles, date of birth, medicines and dose history, symptoms, pregnancy tests and reports, exercise plans, contacts, preferences, sharing links, prescriptions, messages and doctor notes.

The app is a learning/portfolio project, not a certified medical system. It does not diagnose conditions or provide clinically approved medication advice.

## Main features

- Patient, family and doctor accounts, with one-time invite codes for sharing
- Patient profile with pregnancy details, date of birth and calculated age. The date of birth is saved; the server calculates age when the profile is loaded.
- Medicine schedules with up to three times per day and a choice of weekdays for each medicine
- Taken or skipped dose history and remaining-stock tracking
- A separate optional sound for each medicine reminder time, plus an account-level default sound
- A stop control beside the medicine whose alarm is currently ringing
- Pregnancy test records with planned/completed status, dates, notes and optional report photos
- A patient exercise page with separate activity duration, reminder time, on/off choice and optional sound
- Symptom journal, food guidance and patient contacts
- Separate patient-controlled sharing choices for family and doctor accounts
- Patient prescription uploads and separate patient inboxes for family and doctor messages. Connected family members and doctors can send messages or attachments and manage their own sent messages.
- English and Hindi language preferences, saved with account preferences

Medicine and exercise reminders run in the browser while the relevant page is open. A reminder whose time has already passed is skipped for that date; a later scheduled time that day can still ring. Browser audio and notifications also depend on browser permission and device settings. The server does not send background push reminders.

Matrillo is a college/hobby project, not a certified clinical system. It does not diagnose conditions or provide clinician-approved medication advice. Doctor accounts connect using a patient invite code; the project does not verify medical qualifications.

## Repository structure

This map shows the real repository folders and the main app pages (it leaves out individual source files and images). The frontend folder still has the historical name `Bloom-Frontend-Original`; it contains the Matrillo website pages. The current MongoDB server is `Backend-Production`.

```text
Matrillo/ (GitHub repository root)
├── README.md                    # Project overview and quick start
├── BACKEND-README.txt
├── FRONTEND-README.txt
├── Backend-Production/
│   ├── server.js
│   ├── package.json
│   ├── package-lock.json
│   ├── .env.example
│   ├── .gitignore
│   ├── README.md
│   └── src/
│       ├── app.js
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       └── utils/
├── Bloom-Frontend-Original/
│   ├── index.html
│   ├── welcome/                 # Welcome page
│   ├── login/                   # Sign in, sign up and password reset
│   ├── Dashboard/               # Patient dashboard
│   ├── profile_setting/         # Profile, birth date, calculated age and preferences
│   ├── Medicine_schedule/       # Weekday medicine schedules, dose history and alarms
│   ├── pregnancy_tests/         # Patient test checklist and report photos
│   ├── exercise_dashboard/      # Patient exercise plans and reminders
│   ├── syptoms/                 # Symptom journal (folder spelling as stored)
│   ├── food_guide/              # Food guide
│   ├── contacts/                # Patient contacts
│   ├── family/                  # Patient sharing controls
│   ├── doctor/                  # Doctor view and notes
│   ├── prescriptions/           # Patient prescription files
│   ├── family_messages/         # Messages sent by family
│   ├── doctor_messages/         # Messages sent by doctor
│   ├── care_messages/           # Old inbox URL; redirects to prescriptions/
│   ├── care-communication.js   # Message and prescription page behavior
│   ├── care-communication.css  # Shared message page styles
│   ├── patient-inbox.js        # Patient inbox page behavior
│   ├── bloom-shared.css
│   ├── bloom-shared.js
│   └── Backend/                 # Legacy JSON demo; not used by the MongoDB app
└── render.yaml
```

Open the actual pages directly: [Medicine schedule](../Bloom-Frontend-Original/Medicine_schedule/index.html), [Pregnancy tests](../Bloom-Frontend-Original/pregnancy_tests/index.html), [Exercise schedule](../Bloom-Frontend-Original/exercise_dashboard/index.html), [Prescriptions](../Bloom-Frontend-Original/prescriptions/index.html), [Family messages](../Bloom-Frontend-Original/family_messages/index.html), and [Doctor messages](../Bloom-Frontend-Original/doctor_messages/index.html). The old care_messages/index.html URL redirects to Prescriptions.

Important backend files:

- `server.js` loads `.env`, validates `JWT_SECRET`, connects to MongoDB, then starts the server.
- `src/app.js` adds Helmet security headers, CORS, cookies and JSON parsing; mounts API routes; and serves the sibling frontend.
- `src/routes/` defines each API endpoint.
- `src/controllers/` validates requests and reads or changes MongoDB records.
- `src/models/` defines Mongoose collections.
- `src/services/otp.service.js` sends and checks OTP codes through Twilio Verify or a local test code.
- `src/services/session.service.js` creates and clears the HTTP-only session cookie.
- `src/middleware/auth.middleware.js` validates the session and account role.
- `src/config/db.js` makes the MongoDB connection.

## Local setup on Windows PowerShell

Use Node.js 22.12 or newer, below 27. Vite 8 needs Node.js 20.19+ or 22.12+; the project uses a bounded Node range for Render.

1. Open PowerShell and move to the project root.

   ```powershell
   cd "<path-to-your-Matrillo-project>"
   ```

2. Keep `Backend-Production` and `Bloom-Frontend-Original` beside each other.

3. Install backend packages:

   ```powershell
   cd .\Backend-Production
   npm install
   ```

4. Create the local settings file:

   ```powershell
   Copy-Item .env.example .env
   ```

5. Open `.env` and set at least `MONGO_URI` and `JWT_SECRET`. Do not commit `.env`.

6. Start the server:

   ```powershell
   npm start
   ```

7. Open `http://127.0.0.1:8000/welcome/index.html`.

For automatic backend restarts during development:

```powershell
npm run dev
```

The frontend folder includes a startup batch file. After setup, run it to check the backend, start the website, and open the browser.

## Environment variables

Copy `.env.example` to `.env`. Values marked **required** are needed for the documented path to start.

| Variable | Required? | Purpose |
|---|---|---|
| `MONGO_URI` | **Required** | MongoDB connection string used for every application record. |
| `JWT_SECRET` | **Required** | Private random signing key of at least 32 characters. |
| `NODE_ENV` | Optional | Use `development` locally; use `production` on HTTPS hosting. |
| `PORT` | Optional | HTTP port. Local default: `8000`. |
| `JWT_EXPIRES_IN` | Optional | Session JWT lifetime. Default: `1d`. |
| `COOKIE_SECURE` | Optional | Set `true` only for HTTPS. The session cookie also becomes secure automatically in production. |
| `CLIENT_ORIGIN` | Optional locally | Comma-separated browser origins allowed by CORS. Local same-origin value: `http://127.0.0.1:8000`. |
| `APP_TIME_ZONE` | Optional | Time-zone name used for date calculations and sharing values. Code default: `Asia/Kolkata`. |
| `TWILIO_ACCOUNT_SID` | For real SMS OTP | Twilio Account SID. Secret. |
| `TWILIO_AUTH_TOKEN` | For real SMS OTP | Twilio authentication token. Secret. |
| `TWILIO_VERIFY_SERVICE_SID` | For real SMS OTP | Twilio Verify Service SID, usually beginning with `VA`. Not your phone number or Account SID. |
| `DEV_OTP_CODE` | Optional local testing only | Fixed 4–10 digit code. Ignored when `NODE_ENV=production`. |

Never put real secrets in a README, frontend JavaScript, HTML, `render.yaml`, or source control. Render and local `.env` files should hold private values.

## MongoDB Atlas setup

For an online or Render-backed database:

1. Create a MongoDB Atlas account and create a free or existing cluster.
2. In **Database Access**, create a database user with a strong unique password and the least database access appropriate for the app.
3. In **Network Access**, add `0.0.0.0/0` only if you intentionally accept connections from all networks. For Render, Atlas can instead use an allow-list with Render's network address if your Atlas plan and network setup support it.
4. In Atlas, choose **Connect → Drivers**, select Node.js, and copy the connection string.
5. Replace the placeholder username and password in the string. Use URL-encoding if the password contains reserved characters.
6. Set `MONGO_URI` to the complete string, for example `mongodb+srv://DATABASE_USER:DATABASE_PASSWORD@cluster-name.example.mongodb.net/bloom_pregnancy_care`.
7. Keep the password and full connection string private.

For a local database, MongoDB Community Server can be used with a URI similar to:

```text
mongodb://127.0.0.1:27017/bloom_pregnancy_care
```

The server refuses to start unless `MONGO_URI` is set and MongoDB accepts the connection.

## Twilio Verify setup

Real signup, phone update and password-reset OTPs use Twilio Verify.

1. Create or sign in to a Twilio account.
2. Open **Verify** and create a **Verify Service**.
3. Copy the Verify Service SID, which starts with `VA`, into `TWILIO_VERIFY_SERVICE_SID`.
4. Copy the Twilio Account SID and Auth Token from the account console.
5. Set all three values in `.env`:

   ```dotenv
   TWILIO_ACCOUNT_SID=your_account_sid
   TWILIO_AUTH_TOKEN=your_auth_token
   TWILIO_VERIFY_SERVICE_SID=VA_your_verify_service_sid
   ```

`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID` are all required for real SMS. The Auth Token is secret. Twilio can charge for verification messages and trial-account restrictions may limit recipient numbers.

Phone values are normalized by the server. Indian 10-digit numbers are stored with `+91`; other numbers must use international `+` format.

For local development only, omit Twilio and set a fixed code, for example:

```dotenv
NODE_ENV=development
DEV_OTP_CODE=123456
```

This code is returned to the local signup response and is accepted for the matching OTP flow. It is ignored in production.

## Testing the website

1. Start the server.
2. Open `http://127.0.0.1:8000/`.
3. The root page redirects to the welcome page.
4. Choose a role and register or sign in.
5. Use sample, non-sensitive details.
6. For a patient account, check profile details (including date of birth and calculated age), medicines, weekdays, dose history, symptoms, tests, exercise reminders, food guidance, contacts and preferences.
7. Keep the Medicine schedule page open and test a future reminder time. A time already passed for today should be skipped until the next scheduled day; use the Stop alarm button beside the ringing medicine to stop playback.
8. For family/doctor sharing, create separate accounts with the appropriate roles, create an invite code from the patient account, and choose sharing permissions separately for each audience.
9. Test message and prescription actions with accounts connected by invite code.
10. Check MongoDB Atlas or local MongoDB to confirm data appears after an API operation.

Health check:

```powershell
Invoke-RestMethod "http://127.0.0.1:8000/api/health"
```

Expected JSON shape:

```json
{
  "status": "ok",
  "service": "Matrillo API"
}
```

In a browser, open `http://127.0.0.1:8000/api/health` and confirm that the page returns that JSON.

## Free Render deployment

The existing `render.yaml` creates one free Node.js web service named `matrillo` from the project root.

1. Put the complete project—including `render.yaml`, `Backend-Production` and `Bloom-Frontend-Original`—in a GitHub repository.
2. Create a MongoDB Atlas database and obtain its private connection string.
3. In Render, choose **New → Blueprint** and connect the repository.
4. Render reads `render.yaml` and uses:
   - Build: `cd Backend-Production && npm ci && cd ../Bloom-Frontend-Original && npm ci && npm run build`
   - Start: `cd Backend-Production && npm start`
   - Node runtime
   - Free plan
5. When Render asks for `MONGO_URI`, enter the Atlas connection string. Do not reuse a local-only URI.
6. `JWT_SECRET` is generated by the Blueprint. `NODE_ENV=production` and `COOKIE_SECURE=true` are already set.
7. Deploy and open the generated `*.onrender.com` URL.
8. Test `/api/health` on that URL, for example `https://<your-service>.onrender.com/api/health`.

Render provides `RENDER_EXTERNAL_URL` automatically and `src/app.js` allows that origin. Add custom domain origins to `CLIENT_ORIGIN` only if you add a custom domain. Optional Twilio settings must be entered as private Render environment variables if real OTP delivery is needed.

Free Render services may sleep after inactivity and can take time to wake. The first request may therefore be slow. Re-deploying or changing environment variables recreates service state, but MongoDB remains external in Atlas.

## Common errors

| Problem | Fix |
|---|---|
| `JWT_SECRET must be set...` | Add a private random value of at least 32 characters to local `.env` or Render environment variables. |
| `MONGO_URI is missing in .env` | Copy `.env.example`, set `MONGO_URI`, and start from `Backend-Production`. |
| MongoDB selection timeout or connection refused | Confirm MongoDB is running locally, or that the Atlas URI, username, password and database name are correct. Check Atlas network access. |
| Authentication or MongoDB Atlas says password is invalid | Recreate or verify the Atlas database user and replace the URL-encoded password in `MONGO_URI`. |
| `SMS OTP is not configured` | Set all three Twilio values, or use `DEV_OTP_CODE` for local development only. |
| Twilio refuses or does not deliver an OTP | Confirm the Verify Service SID begins with `VA`, check Account SID/Auth Token and account limits, and use an SMS-enabled test number. |
| `Origin is not allowed by CORS` | For local use set `CLIENT_ORIGIN=http://127.0.0.1:8000`; for a deployed custom domain add that exact origin. The server also allows `RENDER_EXTERNAL_URL`. |
| Port 8000 is in use | Stop the other process or set `PORT` to another valid port. The included launcher currently expects port 8000. |
| Frontend opens but API calls fail | Start `Backend-Production/server.js`; do not start the legacy `Bloom-Frontend-Original/Backend/server.js` for MongoDB data. |
| `.env` or data is missing after moving the project | Keep both sibling folders together and copy `.env.example` inside `Backend-Production` to `.env`. |
| Render build cannot find frontend | Keep `Bloom-Frontend-Original` beside `Backend-Production`, deploy both folders, and confirm the Vite build command completed. |
| Render build/deploy success but database errors remain | Add the correct Atlas URI to Render and allow Render or the internet to reach the Atlas cluster. |

## Important stored fields

- Profiles save date_of_birth. The API calculates the current age from that date when it returns the profile; it does not keep a stale age value.
- Medicine records save days_of_week as weekday numbers: Sunday is 0, Monday is 1, through Saturday as 6. Existing records without this field continue to mean every day.
- Medicine dose_history records the calendar date, reminder time and taken/skipped status. dose_sounds associates optional audio with individual reminder times.
- Pregnancy tests belong to one patient and store the name, stage, date, planned/completed state, notes and optional report image.
- Exercise records belong to one patient and store each activity, duration, reminder time, reminder on/off choice and optional sound.

## API route groups

- GET /api/health — unauthenticated server health check
- /api/auth — registration, login, logout, password reset and phone OTP; `DELETE /api/auth/account` requires the current password and the word `DELETE`, then permanently removes that account and its owned records/connections. Logout only clears the session and keeps all database data.
- /api/profile — patient profile, pregnancy details and date of birth; age is calculated by the API
- /api/medicines — patient medicine schedules, selected weekdays, dose history and stock
- /api/symptoms — patient symptom entries
- /api/pregnancy-tests — patient test records, notes, status and report photos
- /api/pregnancy-exercises — patient exercise plans, reminder settings and per-exercise audio
- /api/food-guidance — patient food-guide entries
- /api/contacts — patient emergency, trusted-person and clinic contacts
- /api/preferences — account language, reminder settings and the default reminder audio
- /api/family/* — family invites, connection, approved shared data, patient sharing choices, and per-account connection removal
- /api/doctor/* — doctor invites, connection, approved shared data, doctor-owned notes, and `GET /api/doctor/patients` for the doctor's connected patient list
- /api/care-messages — patient prescriptions and messages exchanged with connected family or doctor accounts; doctors choose a patient with the `patientId` query/body field
