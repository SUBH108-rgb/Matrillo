# Bloom Pregnancy Care — updated backend package

This package contains the existing HTML/CSS/vanilla-JavaScript Bloom frontend and the reorganized Express + MongoDB backend.

## What is included

- Patient registration, login, logout, password reset and phone OTP verification endpoints.
- MongoDB models and patient-scoped APIs for pregnancy profile, medicines, symptoms, food guidance and emergency/doctor contacts.
- Family/doctor invite and permission-based sharing endpoints.
- Automatic pregnancy-week, trimester and days-remaining calculation when a valid due date is saved.
- HTTP-only session cookie, JWT session versioning, password hashing, security headers, CORS allow-list and rate limits.

## Folder layout

```text
Bloom-Project-Production-Backend/
├── START-HERE.txt
├── Backend-Production/
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   ├── scripts/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       └── utils/
└── Bloom-Frontend-Original/
    └── existing HTML/CSS/JS pages
```

## What the backend files do

- `server.js` checks the required settings, connects to MongoDB and starts the web server.
- `src/app.js` adds security and request middleware, then mounts each API route group.
- `src/routes/` lists the HTTP method and URL for each API; comments above the routes explain the action.
- `src/controllers/` validates requests and reads or updates the matching MongoDB records.
- `src/models/` defines the MongoDB collections and the fields stored in each record.
- `src/services/` contains shared work such as phone OTP delivery, login sessions and approved data sharing.
- `src/middleware/` checks sign-in, account roles and API errors before or after a request.
- `src/config/db.js` opens the MongoDB connection used by every API request.
- `package.json` declares the packages and commands. JSON files cannot contain code comments, so this section explains those entries.
- `.env.example` lists settings to copy into a private `.env`; `.gitignore` keeps that private file out of source control.

Every route file shows its API path and purpose above each endpoint. Model files explain how their stored fields are used.

## Setup in VS Code (Windows)

1. Extract the ZIP. Keep both `Backend-Production` and `Bloom-Frontend-Original` as sibling folders.
2. Open the outer `Bloom-Project-Production-Backend` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run:

   ```powershell
   cd Backend-Production
   npm install
   Copy-Item .env.example .env
   ```

5. Open `Backend-Production/.env` and set:
   - `MONGO_URI` to your local MongoDB URL or secured MongoDB Atlas connection string.
   - `JWT_SECRET` to a long random secret (at least 32 characters).
   - `CLIENT_ORIGIN` to `http://127.0.0.1:8000` for the bundled same-origin frontend.
   - Twilio Verify values only if you want real SMS OTP delivery.

6. Make sure MongoDB is running, then start the app:

   ```powershell
   npm run dev
   ```

7. Open `http://127.0.0.1:8000` in your browser. Health check: `http://127.0.0.1:8000/api/health`.

## Deploy on Render

The project root includes `render.yaml` for a single Render web service. Push the complete project folder to a GitHub repository, then in Render choose **New → Blueprint** and connect that repository. Render will build and start the backend while serving the sibling frontend folder.

Set `MONGO_URI` in the Render service environment to a MongoDB Atlas connection string. The Blueprint generates `JWT_SECRET`; keep it private. Render supplies `RENDER_EXTERNAL_URL`, which the API uses as an allowed browser origin. If a custom domain is added later, add it to `CLIENT_ORIGIN`.

The free Render service may sleep when idle and can take about a minute to wake. MongoDB Atlas must allow connections from the deployed service; see the Atlas IP access list settings. Do not use a demo deployment for real patient data.

## Environment variables

See `.env.example`. Never share your real `.env` file or put credentials in frontend JavaScript. Do not commit `.env`.

## Important behavior and limitations

- The supplied frontend is still plain HTML/CSS/JavaScript; it has not been converted to React.
- OTP delivery requires a configured Twilio Verify service. Without it, OTP endpoints return a configuration error; no fake OTP is generated.
- For local testing only, set `DEV_OTP_CODE=123456` in `.env` to bypass Twilio and exercise signup/database saves. This setting is ignored when `NODE_ENV=production`. Leave it blank when testing real Twilio SMS.
- Pregnancy week is recalculated from the due date on profile reads. If no valid due date is supplied, the manually entered pregnancy week is returned.
- Medicine schedule data and dose logging are stored by the API. This package does **not** provide guaranteed server-side push/SMS reminders while a browser is closed. Browser notifications depend on the frontend, browser permission and the device being available.
- Language selection and reminder display settings are saved per account in MongoDB. The selected reminder audio (up to 8 MB) is stored in MongoDB and loaded after sign-in. Browser notification permission and the one-time-per-device reminder alert marker remain browser-controlled.
- Private doctor account notes are stored in MongoDB and are visible only to the signed-in doctor account that created them. They are prototype notes, not part of a patient medical record.
- Family and doctor access is controlled by the patient's one-time invite code and sharing preferences. A doctor must sign in with a doctor-role account and redeem a valid doctor invite code before seeing patient details.
- Profile and medicine photos currently use data URLs for compatibility with the supplied demo. Before real deployment, move files to private object storage.
- This is a development/portfolio foundation, not a certified medical product. Do not enter real patient data until security, privacy, legal, clinical, backup and deployment reviews are complete. It does not diagnose conditions or recommend medication changes.

## Useful commands

```powershell
npm run dev
npm start
```


## Medicine API and verification

Medicine records are patient-scoped in MongoDB. The routes support:

- `GET /api/medicines` and `POST /api/medicines`
- `PUT /api/medicines/:id` to edit details and current stock
- `PATCH /api/medicines/:id` to record one dose by date, action and reminder time
- `DELETE /api/medicines/:id`

Taken doses decrement stock and append to dose history; repeated identical submissions are idempotent, while conflicting duplicate entries return HTTP 409. The dashboard and schedule reload the API result so a page refresh reads persisted data. Use **Test reminder** on the Medicine Schedule page to preview the alert, sound and browser notification (when permission is granted). Reminders only run while that page is open.

Account preferences use `GET/PUT /api/preferences`; reminder audio uses `GET/PUT/DELETE /api/preferences/reminder-sound`; doctor notes use `GET/POST /api/doctor/notes`.

To verify against a real database, set a private `.env`, start MongoDB and run `npm start`; then check `/api/health` and sign in before adding/editing/deleting a test medicine.
