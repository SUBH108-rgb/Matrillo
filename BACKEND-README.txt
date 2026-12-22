MATRILLO BACKEND

The maintained backend is Backend-Production: a Node.js/Express API connected to MongoDB. It serves the sibling Bloom-Frontend-Original website and stores account, profile, medicine, dose history, symptoms, tests, exercise schedules, contacts, preferences, sharing links, prescriptions, messages and doctor notes.

For local setup, keep Backend-Production beside Bloom-Frontend-Original. From Backend-Production, run npm install, copy .env.example to .env, set MONGO_URI and a private JWT_SECRET of at least 32 characters, then run npm start. The full steps are in Backend-Production/README.md.

Medicine records include scheduled weekdays and dose history. Reminder sounds can be stored as the account default or separately for a medicine time. Exercise reminders have their own optional sound. Browser alarms require the relevant page to remain open.

Family and doctor accounts connect through patient-created invite codes. The patient chooses sharing permissions separately for each audience. The project does not verify doctor qualifications.

Bloom-Frontend-Original/Backend is an old JSON-file demo server. It is not used by the maintained Matrillo website; start Backend-Production for MongoDB persistence.
