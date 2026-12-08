const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI environment variable is not defined");
  }

  const conn = await mongoose.connect(uri);

  // Ensure all schema indexes (including partial unique slot index) are built
  // before the API starts accepting appointment booking requests.
  const User = require("../models/User");
  const Doctor = require("../models/Doctor");
  const Appointment = require("../models/Appointment");
  await Promise.all([User.init(), Doctor.init(), Appointment.init()]);

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

module.exports = connectDB;
