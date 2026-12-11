MATRILLO MONGODB BACKEND PACKAGE

This ZIP contains only the backend used by Matrillo: the Express + MongoDB API, its models, routes, controllers, middleware, services, and scripts.

To use it with the frontend package, extract both ZIPs into the same parent folder. Keep Backend-Production beside Bloom-Frontend-Original. Create Backend-Production/.env from .env.example, set MONGO_URI and a 32+ character JWT_SECRET, start MongoDB, then run npm install and npm start inside Backend-Production. After setup, run the startup batch file inside the frontend folder.

MongoDB saves app records, account language and reminder settings, reminder audio (up to 8 MB), and private notes for verified doctor accounts. Browser notification permission remains browser-controlled.
