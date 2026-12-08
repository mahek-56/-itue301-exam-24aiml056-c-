require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const requestLogger = require("./middleware/requestLogger");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");

// Register event listeners once at server startup
require("./listeners/reminderListener");

const authRoutes = require("./routes/authRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const adminRoutes = require("./routes/adminRoutes");

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || "*",
      exposedHeaders: ["X-Cache"]
    })
  );
  app.use(express.json());
  app.use(requestLogger);

  app.get("/api/v1/health", (_req, res) => {
    res.status(200).json({
      success: true,
      service: "MediSlot API",
      status: "ok",
      timestamp: new Date().toISOString()
    });
  });

  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/doctors", doctorRoutes);
  app.use("/api/v1/appointments", appointmentRoutes);
  app.use("/api/v1/admin", adminRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const PORT = process.env.PORT || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable is not defined");
  }

  await connectDB();
  const app = createApp();

  const server = app.listen(PORT, () => {
    console.log(`MediSlot backend running on http://localhost:${PORT}`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
