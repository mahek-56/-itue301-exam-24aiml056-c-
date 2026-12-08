require("dotenv").config();
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const { getClinicTodayDateString, parseNormalizedUTCDate } = require("../utils/dateUtils");
const { generateSlotsFromSessions } = require("../utils/scheduleUtils");

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "MediSlot@123";

const SAMPLE_DOCTORS = [
  {
    name: "Dr. Aarav Shah",
    email: "aarav.shah@medislot.demo",
    phone: "9876543211",
    specialization: "Cardiologist",
    consultationFee: 800,
    isAvailable: true,
    // 09:00–11:00 => 09:00, 09:30, 10:00, 10:30, 11:00
    consultationHours: [{ startTime: "09:00", endTime: "11:00" }]
  },
  {
    name: "Dr. Meera Patel",
    email: "meera.patel@medislot.demo",
    phone: "9876543212",
    specialization: "Dermatologist",
    consultationFee: 600,
    isAvailable: true,
    // 10:00–12:30 => 10:00, 10:30, 11:00, 11:30, 12:00, 12:30
    consultationHours: [{ startTime: "10:00", endTime: "12:30" }]
  },
  {
    name: "Dr. Riya Desai",
    email: "riya.desai@medislot.demo",
    phone: "9876543213",
    specialization: "General Physician",
    consultationFee: 500,
    isAvailable: true,
    // 09:00–12:30 => all 8 slots
    consultationHours: [{ startTime: "09:00", endTime: "12:30" }]
  },
  {
    name: "Dr. Vivaan Joshi",
    email: "vivaan.joshi@medislot.demo",
    phone: "9876543214",
    specialization: "Orthopedic",
    consultationFee: 1000,
    isAvailable: true,
    // 10:30–12:30 => 10:30, 11:00, 11:30, 12:00, 12:30
    consultationHours: [{ startTime: "10:30", endTime: "12:30" }]
  },
  {
    name: "Dr. Ananya Mehta",
    email: "ananya.mehta@medislot.demo",
    phone: "9876543215",
    specialization: "Pediatrician",
    consultationFee: 700,
    isAvailable: true,
    // 09:30–11:00 => 09:30, 10:00, 10:30, 11:00
    consultationHours: [{ startTime: "09:30", endTime: "11:00" }]
  },
  {
    name: "Dr. Neel Trivedi",
    email: "neel.trivedi@medislot.demo",
    phone: "9876543216",
    specialization: "Neurologist",
    consultationFee: 1200,
    isAvailable: false,
    // 11:00–12:30 => 11:00, 11:30, 12:00, 12:30
    consultationHours: [{ startTime: "11:00", endTime: "12:30" }]
  }
];

function offsetDateUTC(baseYMD, dayOffset) {
  const base = parseNormalizedUTCDate(baseYMD);
  return new Date(base.getTime() + dayOffset * 24 * 60 * 60 * 1000);
}

function calculateFee(baseFee, visitType) {
  return visitType === "video" ? Math.round(baseFee * 0.8) : baseFee;
}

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

    // 1. Seed Patient Demo Accounts
    const primaryPatient = await upsertUser({
      name: "Aarohi Verma",
      email: process.env.SEED_PATIENT_EMAIL || "patient@medislot.demo",
      phone: "9876543210",
      role: "patient",
      hashedPassword
    });

    const patientRohan = await upsertUser({
      name: "Rohan Kapoor",
      email: "rohan.kapoor@medislot.demo",
      phone: "9876543221",
      role: "patient",
      hashedPassword
    });

    const patientKavya = await upsertUser({
      name: "Kavya Nair",
      email: "kavya.nair@medislot.demo",
      phone: "9876543222",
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

    // 3. Seed Doctors with individualized examination-compliant consultation schedules
    const seededDoctors = {};
    for (const docData of SAMPLE_DOCTORS) {
      const doctorUser = await upsertUser({
        name: docData.name,
        email: docData.email,
        phone: docData.phone,
        role: "doctor",
        hashedPassword
      });

      const availableSlots = generateSlotsFromSessions(docData.consultationHours);

      const doctorDoc = await Doctor.findOneAndUpdate(
        {
          $or: [{ userId: doctorUser._id }, { name: docData.name }]
        },
        {
          $set: {
            name: docData.name,
            specialization: docData.specialization,
            consultationFee: docData.consultationFee,
            isAvailable: docData.isAvailable,
            consultationHours: docData.consultationHours,
            availableSlots,
            userId: doctorUser._id
          }
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );

      seededDoctors[docData.email] = doctorDoc;
    }

    // 4. Seed Realistic Demo Appointments strictly within each doctor's consultationHours
    const todayYMD = getClinicTodayDateString();
    const aarav = seededDoctors["aarav.shah@medislot.demo"];
    const meera = seededDoctors["meera.patel@medislot.demo"];
    const riya = seededDoctors["riya.desai@medislot.demo"];
    const vivaan = seededDoctors["vivaan.joshi@medislot.demo"];
    const ananya = seededDoctors["ananya.mehta@medislot.demo"];

    const demoAppointments = [
      // Primary patient (Aarohi Verma) - covers all 5 statuses + both visit types
      {
        appointmentNo: "MS-DEMO-1001",
        patientId: primaryPatient._id,
        doctorId: aarav._id,
        date: offsetDateUTC(todayYMD, 1),
        timeSlot: "09:30",
        visitType: "video",
        fee: calculateFee(aarav.consultationFee, "video"), // ₹640
        status: "booked"
      },
      {
        appointmentNo: "MS-DEMO-1002",
        patientId: primaryPatient._id,
        doctorId: meera._id,
        date: offsetDateUTC(todayYMD, 0),
        timeSlot: "10:00",
        visitType: "in-person",
        fee: calculateFee(meera.consultationFee, "in-person"), // ₹600
        status: "checked-in"
      },
      {
        appointmentNo: "MS-DEMO-1003",
        patientId: primaryPatient._id,
        doctorId: riya._id,
        date: offsetDateUTC(todayYMD, 0),
        timeSlot: "11:00",
        visitType: "video",
        fee: calculateFee(riya.consultationFee, "video"), // ₹400
        status: "in-consultation"
      },
      {
        appointmentNo: "MS-DEMO-1004",
        patientId: primaryPatient._id,
        doctorId: vivaan._id,
        date: offsetDateUTC(todayYMD, -2),
        timeSlot: "11:30",
        visitType: "in-person",
        fee: calculateFee(vivaan.consultationFee, "in-person"), // ₹1000
        status: "completed"
      },
      {
        appointmentNo: "MS-DEMO-1005",
        patientId: primaryPatient._id,
        doctorId: ananya._id,
        date: offsetDateUTC(todayYMD, -1),
        timeSlot: "10:30",
        visitType: "video",
        fee: calculateFee(ananya.consultationFee, "video"), // ₹560
        status: "cancelled"
      },
      // Additional patients for DoctorPanel queue & slot-booked state
      {
        appointmentNo: "MS-DEMO-1006",
        patientId: patientRohan._id,
        doctorId: aarav._id,
        date: offsetDateUTC(todayYMD, 0),
        timeSlot: "09:30",
        visitType: "in-person",
        fee: calculateFee(aarav.consultationFee, "in-person"), // ₹800
        status: "booked"
      },
      {
        appointmentNo: "MS-DEMO-1007",
        patientId: patientKavya._id,
        doctorId: aarav._id,
        date: offsetDateUTC(todayYMD, 0),
        timeSlot: "10:00",
        visitType: "video",
        fee: calculateFee(aarav.consultationFee, "video"), // ₹640
        status: "checked-in"
      },
      {
        appointmentNo: "MS-DEMO-1008",
        patientId: patientRohan._id,
        doctorId: aarav._id,
        date: offsetDateUTC(todayYMD, -1),
        timeSlot: "11:00",
        visitType: "in-person",
        fee: calculateFee(aarav.consultationFee, "in-person"), // ₹800
        status: "completed"
      },
      {
        appointmentNo: "MS-DEMO-1009",
        patientId: patientKavya._id,
        doctorId: meera._id,
        date: offsetDateUTC(todayYMD, 1),
        timeSlot: "12:00",
        visitType: "video",
        fee: calculateFee(meera.consultationFee, "video"), // ₹480
        status: "booked"
      }
    ];

    for (const appt of demoAppointments) {
      await Appointment.findOneAndUpdate(
        { appointmentNo: appt.appointmentNo },
        { $set: appt },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );
    }

    const totalDoctors = await Doctor.countDocuments();
    const totalUsers = await User.countDocuments();
    const totalAppointments = await Appointment.countDocuments();

    console.log("MediSlot database seed complete.");
    console.log(
      `Users: ${totalUsers}, Doctors: ${totalDoctors}, Appointments: ${totalAppointments}`
    );
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedDatabase();
