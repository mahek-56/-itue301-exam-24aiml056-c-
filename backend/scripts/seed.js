require("dotenv").config();
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Doctor = require("../models/Doctor");

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "MediSlot@123";

const SAMPLE_DOCTORS = [
  {
    name: "Dr. Aarav Shah",
    email: "aarav.shah@medislot.demo",
    phone: "9876543211",
    specialization: "Cardiologist",
    consultationFee: 800,
    isAvailable: true
  },
  {
    name: "Dr. Meera Patel",
    email: "meera.patel@medislot.demo",
    phone: "9876543212",
    specialization: "Dermatologist",
    consultationFee: 600,
    isAvailable: true
  },
  {
    name: "Dr. Riya Desai",
    email: "riya.desai@medislot.demo",
    phone: "9876543213",
    specialization: "General Physician",
    consultationFee: 500,
    isAvailable: true
  },
  {
    name: "Dr. Vivaan Joshi",
    email: "vivaan.joshi@medislot.demo",
    phone: "9876543214",
    specialization: "Orthopedic",
    consultationFee: 1000,
    isAvailable: true
  },
  {
    name: "Dr. Ananya Mehta",
    email: "ananya.mehta@medislot.demo",
    phone: "9876543215",
    specialization: "Pediatrician",
    consultationFee: 700,
    isAvailable: true
  },
  {
    name: "Dr. Neel Trivedi",
    email: "neel.trivedi@medislot.demo",
    phone: "9876543216",
    specialization: "Neurologist",
    consultationFee: 1200,
    isAvailable: false
  }
];

async function upsertUser({ name, email, phone, role, hashedPassword }) {
  return User.findOneAndUpdate(
    { email: email.toLowerCase() },
    {
      $set: {
        name,
        email: email.toLowerCase(),
        phone,
        role,
        password: hashedPassword
      }
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
}

async function seedDatabase() {
  try {
    await connectDB();

    const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);

    // 1. Seed Patient Demo Account
    await upsertUser({
      name: "Aarohi Verma",
      email: process.env.SEED_PATIENT_EMAIL || "patient@medislot.demo",
      phone: "9876543210",
      role: "patient",
      hashedPassword
    });

    // 2. Seed Admin Demo Account
    await upsertUser({
      name: "Clinic Administrator",
      email: process.env.SEED_ADMIN_EMAIL || "admin@medislot.demo",
      phone: "9876543200",
      role: "admin",
      hashedPassword
    });

    // 3. Seed Doctors and linked Doctor User accounts (idempotent)
    for (const docData of SAMPLE_DOCTORS) {
      const doctorUser = await upsertUser({
        name: docData.name,
        email: docData.email,
        phone: docData.phone,
        role: "doctor",
        hashedPassword
      });

      await Doctor.findOneAndUpdate(
        {
          $or: [{ userId: doctorUser._id }, { name: docData.name }]
        },
        {
          $set: {
            name: docData.name,
            specialization: docData.specialization,
            consultationFee: docData.consultationFee,
            isAvailable: docData.isAvailable,
            userId: doctorUser._id
          }
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );
    }

    const totalDoctors = await Doctor.countDocuments();
    const totalUsers = await User.countDocuments();

    console.log("MediSlot database seed complete.");
    console.log(`Users in collection: ${totalUsers}, Doctors in collection: ${totalDoctors}`);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedDatabase();
