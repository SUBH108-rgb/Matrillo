# Legacy JSON-file demo backend

This folder contains the original learning/demo server in `server.js`. It uses Node.js built-in modules and stores local JSON runtime files:

- `auth.json`
- `data.json`
- `family-sharing.json`

Those files are local demo data and are listed by the frontend `.gitignore`. This server is **not** the maintained MongoDB application.

Do not run this folder if you want the accounts and records described in the main project documentation. Instead, run:

```powershell
cd "..\..\Backend-Production"
npm install
Copy-Item .env.example .env
npm start
```

The maintained backend in `Backend-Production`:

- connects to MongoDB through `MONGO_URI`
- starts the Express API
- serves the HTML/CSS/JavaScript from `Bloom-Frontend-Original`
- uses Twilio Verify or a local `DEV_OTP_CODE`
- stores application records in MongoDB

See [Backend-Production/README.md](../../Backend-Production/README.md) for complete setup, MongoDB Atlas, Twilio, testing and Render deployment instructions.

## Legacy-only behavior

The files in this folder may contain an older API implementation and Twilio example settings. The root frontend uses relative `/api` paths, and the maintained Express server should remain the server started for local and Render use.

If you choose to run the legacy server for isolated experimentation, use sample data only. JSON-file storage does not provide MongoDB persistence or the maintained application's account and security behavior.
