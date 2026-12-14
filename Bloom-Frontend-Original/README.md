# Matrillo frontend

This folder contains the maintained Matrillo interface: plain HTML, CSS and browser JavaScript, plus images and shared UI scripts. It is designed to run beside `Backend-Production`; the Express server serves this folder and sends API requests to relative `/api` URLs.

The frontend does not use React or a separate build step. No frontend `.env` file is needed for the normal setup.

## Pages

- `welcome/` — role selection
- `login/` — registration, sign-in and password reset
- `Dashboard/` — pregnancy overview and recent records
- `profile_setting/` — profile, language and reminder settings
- `Medicine_schedule/` — medicine schedules and in-page reminders
- `syptoms/` — symptom journal
- `pregnancy_tests/` — patient-only pregnancy test checklist, report photos and notes
- `food_guide/` — patient food-guide entries
- `contacts/` — trusted-person and clinic contacts
- `family/` — family sharing, sharing preferences and family/doctor invite flows
- `doctor/` — doctor sharing, patient summary and private doctor notes
- `prescriptions/` — patient prescription upload and saved prescription list
- `family_messages/` — patient page for messages sent by a connected family member
- `doctor_messages/` — patient page for messages sent by a connected doctor
- `care_messages/` — compatibility redirect to `prescriptions/` for older links

These pages call the Express API under `/api`. The active session is stored in an HTTP-only cookie, so the backend must be running at the same origin for normal local and deployed use.

## Folder and file purpose

- `index.html` redirects to `welcome/index.html`.
- `bloom-shared.css` and `bloom-shared.js` contain shared UI/styling behavior.
- `care-communication.js` and `care-communication.css` support prescription and message pages; `patient-inbox.js` loads the patient inbox pages.
- `pregnancy_tests/` lets patients track common or custom tests, add/edit their own names and notes, and attach report photos.
- Each feature folder contains that page's HTML, CSS and JavaScript.
- The startup batch file checks the backend setup, waits for `/api/health`, and opens the website at port 8000.
- `Backend/` is a legacy JSON-file demo server. It is not the maintained MongoDB backend.

## Run on Windows

Keep this folder beside `Backend-Production`.

```powershell
cd "C:\Users\<your-user-name>\Downloads\Matrillo Project Files\Backend-Production"
npm install
Copy-Item .env.example .env
```

Edit `Backend-Production\.env` and set:

- `MONGO_URI` — required MongoDB or MongoDB Atlas connection string
- `JWT_SECRET` — required private random value of at least 32 characters
- `CLIENT_ORIGIN=http://127.0.0.1:8000` — recommended for local same-origin use
- Twilio variables — only required for real SMS OTP delivery
- `DEV_OTP_CODE` — optional fixed code for local OTP testing only

Then start it:

```powershell
npm start
```

Open `http://127.0.0.1:8000/`. The root redirects to the welcome page.

Confirm the API from PowerShell:

```powershell
Invoke-RestMethod "http://127.0.0.1:8000/api/health"
```

After setup, run `Bloom-Frontend-Original/Start Bloom.bat` from File Explorer. It checks the backend, starts it when needed, and opens the website.

Full MongoDB Atlas, Twilio OTP, environment-variable and deployment instructions are in [Backend-Production/README.md](../Backend-Production/README.md).

## Browser behavior and limits

- Medicine reminder checks and browser notifications run while the medicine page or browser tab is open.
- Reminder audio can be saved to MongoDB after sign-in, subject to the backend's 8 MB limit.
- Profiles and medicines can include image/photo data URLs. This project does not provide private object storage.
- The frontend's call links open the device's dialer; the app does not place calls itself.
- Use sample data until security, privacy and clinical requirements have been reviewed.
