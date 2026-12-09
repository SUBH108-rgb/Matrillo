// Open the MongoDB connection before the HTTP server starts accepting requests.
const mongoose = require("mongoose");
module.exports = async function connectDB() {
  // Do not start in file-storage mode: all application records use MongoDB.
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in .env");
  mongoose.set("strictQuery", true);
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000
  });
  console.log("MongoDB connected");
};
