// Load settings first, connect to MongoDB, then start the website and API together.
require("dotenv").config();
const app = require("./src/app");
const connectDB = require("./src/config/db");
const PORT = Number(process.env.PORT || 8000);

async function startServer() {
  // Check required settings before opening the database or network port.
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters");
  }
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error("PORT must be a valid TCP port number");
  }

  // Connect first so the API never accepts writes before MongoDB is ready.
  await connectDB();
  const server = app.listen(PORT, () => {
    console.log(`Matrillo API + frontend running at http://127.0.0.1:${PORT}`);
  });

  // Let Windows and hosting services close the HTTP listener cleanly.
  const shutdown = (signal) => server.close(() => {
    console.log(`${signal}: server closed`);
    process.exit(0);
  });
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer().catch((error) => {
  console.error("Startup failed:", error.message);
  process.exit(1);
});
