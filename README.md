# Matrillo

Matrillo is a college and hobby project for tracking pregnancy-related notes, medicines, tests and support sharing. It is a website built with Vite, vanilla HTML/CSS/JavaScript, Node.js/Express and MongoDB. Vite bundles the site pages and assets for production; one Express server serves the built website and its API.

## What is included

- Patient profiles with pregnancy details and optional date of birth. The date of birth is stored, and age is calculated when the profile is loaded.
- Medicine schedules with up to three reminder times and selectable weekdays for each medicine. Taken/skipped history and remaining stock are recorded.
- Separate optional audio for each medicine reminder time, plus a default account reminder sound.
- A Stop alarm button beside the medicine currently ringing. Past reminder times are skipped for that date; later times that day can still ring.
- A pregnancy test checklist with dates, planned/completed status, notes and report photos.
- An exercise schedule with separate activities, duration, reminder time, on/off setting and optional sound.
- Symptom journal, food guidance and patient contacts.
- English and Hindi settings saved with the account.
- Patient-created invite codes and separate sharing choices for family and doctor accounts.
- Patient prescription uploads and separate inboxes for messages from connected family and doctor accounts. Senders can edit or remove their own messages.
- Private notes owned by a doctor account.

## Navigation and language

The welcome page lets visitors choose Patient, Family member or Doctor. Welcome and sign-in pages offer English and Hindi. On smaller screens, the bottom bar shows Dashboard, Medicine schedule and Symptom journal. Use More for tests, exercise, food, contacts, sharing, prescriptions, messages and settings. The Dashboard now uses the same navigation and More menu as the other pages. Available links depend on the account role.

## Reminders

Medicine and exercise reminders run in the browser while the relevant page is open. The server does not send background push reminders. Browser notifications need permission, and audio playback depends on the browser and device settings. A past due time does not play late when the page is opened or saved later that day.

## Project folders

- Backend-Production/ — maintained Node.js/Express API, MongoDB models and server.
- Bloom-Frontend-Original/ — maintained Matrillo website source pages and Vite build setup. Production output is generated in its ignored dist/ folder. This folder keeps its historical name.
- Bloom-Frontend-Original/Backend/ — old JSON-file demo backend. The Matrillo website uses Backend-Production.
- render.yaml — Render Blueprint for the combined website and API service.

The main pages are in Bloom-Frontend-Original: Dashboard/, profile_setting/, Medicine_schedule/, pregnancy_tests/, exercise_dashboard/, syptoms/, food_guide/, contacts/, family/, doctor/, prescriptions/, family_messages/ and doctor_messages/.

## Run locally

Use Node.js 22.12 or later, below 27. Keep Backend-Production and Bloom-Frontend-Original beside each other.

1. Open PowerShell at the project root and install backend packages:

       cd .\Backend-Production
       npm install

2. Create local settings and edit the new file:

       Copy-Item .env.example .env

   Set MONGO_URI and a private JWT_SECRET of at least 32 characters in .env. Do not commit .env.

3. Start the app:

       npm start

4. Open http://127.0.0.1:8000/. The site starts at its welcome page. Check the API with:

       Invoke-RestMethod http://127.0.0.1:8000/api/health

To create the production frontend bundle locally, run `npm ci` then `npm run build` inside `Bloom-Frontend-Original`; the output is written to `Bloom-Frontend-Original/dist`. Render runs this build automatically. The backend guide contains detailed MongoDB Atlas, Twilio OTP and Render setup: [Backend-Production/README.md](Backend-Production/README.md). The frontend page map and behavior are in [Bloom-Frontend-Original/README.md](Bloom-Frontend-Original/README.md).

## Sharing and project scope

Family and doctor views only receive sections the patient has enabled for that audience. Patients can remove a specific connection, and a doctor can connect to and select multiple patients. Deleting an account removes that account’s owned records and links; signing out keeps data. A family or doctor account must connect with a patient-created invite code. Doctor qualifications are not verified by this project.

Matrillo is a learning and portfolio website, not a certified clinical system. It does not diagnose conditions or provide clinician-approved treatment advice. Use a care professional's instructions for medicine and exercise choices.
