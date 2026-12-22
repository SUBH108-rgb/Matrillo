// Wire the API, security middleware and bundled website in one place.
const express = require("express");
const fs = require("fs");
const path = require("path");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const authRoutes = require("./routes/auth.routes");
const profileRoutes = require("./routes/profile.routes");
const medicineRoutes = require("./routes/medicine.routes");
const symptomRoutes = require("./routes/symptom.routes");
const foodRoutes = require("./routes/food.routes");
const contactRoutes = require("./routes/contact.routes");
const sharingRoutes = require("./routes/sharing.routes");
const preferencesRoutes = require("./routes/preferences.routes");
const doctorRoutes = require("./routes/doctor.routes");
const careMessageRoutes = require("./routes/careMessage.routes");
const pregnancyTestRoutes = require("./routes/pregnancyTest.routes");
const pregnancyExerciseRoutes = require("./routes/pregnancyExercise.routes");
const { notFound, errorHandler } = require("./middleware/error.middleware");

const app = express();
app.disable("x-powered-by");
// Set common security headers before returning API or website content.
app.use(helmet());
const allowedOrigins = [
  ...(process.env.CLIENT_ORIGIN || "").split(","),
  process.env.RENDER_EXTERNAL_URL || ""
].map((value) => value.trim()).filter(Boolean);
app.use(cors({
  // Allow same-origin requests and origins explicitly listed in CLIENT_ORIGIN.
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS."));
  },
  credentials: true
}));
app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
// Make the signed-in session cookie available to the auth middleware.
app.use(cookieParser());
// Lightweight check used to confirm that the API process is responding.
app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "Matrillo API" }));
// Route prefixes are defined here; each routes file documents its individual endpoints.
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false }), authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/medicines", medicineRoutes);
app.use("/api/symptoms", symptomRoutes);
app.use("/api/food-guidance", foodRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/preferences", preferencesRoutes);
app.use("/api", sharingRoutes);
app.use("/api/doctor", doctorRoutes);
app.use("/api/care-messages", careMessageRoutes);
app.use("/api/pregnancy-tests", pregnancyTestRoutes);
app.use("/api/pregnancy-exercises", pregnancyExerciseRoutes);

// Send the bare server address to the welcome page without an inline script.
app.get("/", (_req, res) => res.redirect(302, "/welcome/index.html"));

// In production, serve Vite output. Local runs can use the editable source pages.
const sourceFrontendRoot = path.resolve(__dirname, "../../Bloom-Frontend-Original");
const builtFrontendRoot = path.join(sourceFrontendRoot, "dist");
const frontendRoot = process.env.NODE_ENV === "production" && fs.existsSync(builtFrontendRoot)
  ? builtFrontendRoot
  : sourceFrontendRoot;
app.use((req, res, next) => {
  // The backend folder is not public website content; block direct file requests.
  const privateFile = /^\/(?:Backend|auth\.js|server\.js|package(?:-lock)?\.json|README\.md)(?:\/|$)/i;
  const privateExtension = /\.(?:json|md|bak|log|env)$/i;
  const blocked = privateFile.test(req.path) || privateExtension.test(req.path);
  if (blocked) return res.status(404).send("File not found");
  next();
});
app.use(express.static(frontendRoot, { dotfiles: "deny", index: "index.html", fallthrough: true }));
// Send unknown paths and thrown errors through the shared API error handler.
app.use(notFound);
app.use(errorHandler);
module.exports = app;
