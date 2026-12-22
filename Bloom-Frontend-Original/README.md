# Matrillo website frontend

This folder contains the Matrillo website pages, CSS, browser JavaScript and images. The maintained site runs from the Node.js server in the sibling Backend-Production folder. The server serves these pages and the API from the same origin.

The frontend uses plain HTML, CSS and browser JavaScript, with Vite bundling all website pages and assets for production. The Express server serves source pages locally and the Vite `dist/` output in production. The frontend does not need an `.env` file.

## Pages

- welcome/ — introduction and role choice
- login/ — patient, family and doctor account forms
- Dashboard/ — patient pregnancy overview and current medicine status
- profile_setting/ — profile, date of birth, calculated age, language and reminder settings; includes permanent account deletion
- Medicine_schedule/ — medicine schedules, weekday choices, dose history, stock and reminder sounds
- pregnancy_tests/ — patient test checklist, notes, status and report photos
- exercise_dashboard/ — patient exercise plans with separate reminders
- syptoms/ — symptom journal; folder spelling is as stored in the repository
- food_guide/ — patient food guidance entries
- contacts/ — trusted-person and clinic contacts
- family/ — patient sharing choices and invite codes for family or doctor
- doctor/ — patient-shared doctor view with a selectable list of connected patients, doctor-owned notes and account deletion
- prescriptions/ — patient prescription uploads
- family_messages/ — patient inbox for messages from connected family members
- doctor_messages/ — patient inbox for messages from connected doctors
- care_messages/ — old URL that redirects to prescriptions/

These pages call the Express API under /api. The active session is stored in an HTTP-only cookie.

## What the pages do

Each medicine can have up to three reminder times and its own selected weekdays. A custom audio file can be assigned to each reminder time. Taken and skipped doses are recorded with the medicine schedule and affect stock counts.

If a reminder time has passed for the current date, it is skipped for that date instead of playing late. Later reminder times that day remain active. While an alarm is ringing, its Stop alarm button appears beside that medicine. Alarms run only while the Medicine schedule page is open and the browser allows audio.

The exercise page stores each activity, duration, reminder time, on/off setting and optional sound separately. Exercise reminders also run in the open browser page.

Patients can add common or custom pregnancy tests, mark them planned or completed, enter dates and notes, and attach reports. Patients can upload prescriptions. Connected family members and doctors can send text or attachments; they can edit or remove their own sent messages. Patients can remove messages and prescriptions from their inbox.

The patient chooses what to share with family and doctor separately and can remove individual connections. A doctor can connect to multiple patients and select one patient at a time. Deleting a connected family or doctor account removes its messages and links; deleting the patient account removes the patient-owned records. Signing out never deletes records. A family or doctor account must connect with a patient-created invite code. The project does not verify doctor qualifications.

## Shared files

- index.html redirects to welcome/index.html.
- bloom-shared.css and bloom-shared.js provide common navigation and English/Hindi language controls.
- care-communication.js and care-communication.css support prescription and message pages.
- patient-inbox.js loads the separate patient message pages.
- package.json and vite.config.js define the Vite build. Run npm run build to create the optimized pages and assets in the ignored dist/ folder.
- Start Bloom.bat checks the backend setup and opens the local site.
- Backend/ is the old JSON-file demo server; Backend-Production is the maintained MongoDB backend.

## Run locally on Windows

Keep Backend-Production and Bloom-Frontend-Original beside each other. This project uses Node.js 22.12 or newer, below 27. In PowerShell, from the repository root:

    cd .\Backend-Production
    npm install
    Copy-Item .env.example .env

Set MONGO_URI and a private JWT_SECRET of at least 32 characters in Backend-Production/.env, then run:

    npm start

Open http://127.0.0.1:8000/. The root page redirects to the welcome screen. For complete MongoDB, Twilio, environment and Render setup, see [the backend guide](../Backend-Production/README.md) and [the project overview](../README.md).

## Build the deployment bundle

From this folder, run:

    npm ci
    npm run build

Vite creates the deployable pages and optimized assets under `dist/`. The Render Blueprint runs this command automatically before starting the Express server. The server uses the source pages during local development and serves `dist/` when `NODE_ENV=production`.

## Browser limits

Medicine and exercise alarms are checked in the open page. Closing the page or browser stops browser-based reminders; this project has no background push-notification service. Browser notifications need the user's browser permission. The default reminder sound is stored in the signed-in account; a separate custom sound is stored with each medicine reminder or exercise record. Profile and medicine photos are stored with app records; there is no separate private image-storage service. Contact call links open the device dialer, but the site does not place calls. Use sample data until security, privacy and clinical requirements have been reviewed.
