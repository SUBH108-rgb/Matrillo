# Bloom Pregnancy Care

This folder is the frontend for the MongoDB-backed Bloom app. Keep it beside the `Backend-Production` folder in the outer project directory.

## First-time setup (Windows)

1. Open the outer `Bloom-Project-Production-Backend` folder in VS Code.
2. Open a terminal and run:

   ```powershell
   cd Backend-Production
   npm install
   Copy-Item .env.example .env
   ```

3. Edit `Backend-Production/.env`. Set `MONGO_URI` to your running MongoDB database and replace `JWT_SECRET` with a random secret at least 32 characters long. Keep `CLIENT_ORIGIN=http://127.0.0.1:8000` for this bundled frontend.
4. Start MongoDB.
5. Run `npm start` from `Backend-Production`, or double-click `Bloom-Frontend-Original/Start Bloom.bat` from the outer folder.
6. Open `http://127.0.0.1:8000`. Check `http://127.0.0.1:8000/api/health` for the API status.

The launcher now starts the sibling `Backend-Production` MongoDB backend. The older `Backend` folder in this frontend is a legacy JSON-file demo; do not start it if you want data in MongoDB.

SMS verification requires Twilio Verify settings. Keep `.env` private. Use sample data until privacy, security and clinical reviews are complete.