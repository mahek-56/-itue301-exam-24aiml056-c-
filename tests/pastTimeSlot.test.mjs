import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALLOWED_TIME_SLOTS,
  formatDoctorSchedule,
  getClinicTodayYMD,
  getClinicTomorrowYMD,
  isPastDateIST,
  isSlotExpiredIST
} from "../frontend/src/utils/formatters.js";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.MONGO_URI =
  process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/medislot_time_test";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "medislot_time_test_secret";
process.env.PORT = "0";

const mongoose = require(path.resolve(__dirname, "../backend/node_modules/mongoose"));
const bcrypt = require(path.resolve(__dirname, "../backend/node_modules/bcrypt"));

const connectDB = require("../backend/config/db");
const User = require("../backend/models/User");
const Doctor = require("../backend/models/Doctor");
const Appointment = require("../backend/models/Appointment");
const { createApp } = require("../backend/server");
const {
  getClinicTodayDateString,
  parseNormalizedUTCDate,
  isPastClinicDate,
  isPastOrCurrentClinicSlot
} = require("../backend/utils/dateUtils");

let server;
let baseUrl;
let doctorId;
let patientId;
let patientToken;
let secondPatientToken;

async function apiFetch(endpoint, options = {}) {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const body = await res.json();
  return { status: res.status, body };
}

test.before(async () => {
  await connectDB();
  await Promise.all([
    User.deleteMany({}),
    Doctor.deleteMany({}),
    Appointment.deleteMany({})
  ]);

  const hashedPassword = await bcrypt.hash("MediSlot@123", 4);

  const docUser = await User.create({
    name: "Dr. Riya Desai",
    email: "riya.timetest@medislot.demo",
    phone: "9876543213",
    password: hashedPassword,
    role: "doctor"
  });

  const doctor = await Doctor.create({
    name: "Dr. Riya Desai",
    specialization: "General Physician",
    consultationFee: 500,
    isAvailable: true,
    consultationHours: [{ startTime: "09:00", endTime: "12:30" }],
    userId: docUser._id
  });
  doctorId = doctor._id.toString();

  const p1 = await User.create({
    name: "Time Patient 1",
    email: "p1.timetest@medislot.demo",
    phone: "9876500011",
    password: hashedPassword,
    role: "patient"
  });
  patientId = p1._id;

  await User.create({
    name: "Time Patient 2",
    email: "p2.timetest@medislot.demo",
    phone: "9876500012",
    password: hashedPassword,
    role: "patient"
  });

  const app = createApp();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const login1 = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "p1.timetest@medislot.demo",
      password: "MediSlot@123"
    })
  });
  patientToken = login1.body.token;

  const login2 = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "p2.timetest@medislot.demo",
      password: "MediSlot@123"
    })
  });
  secondPatientToken = login2.body.token;
});

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 2200));
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

test("Controlled IST time-slot eligibility (frontend & backend helpers)", () => {
  const today = "2026-12-08";
  const tomorrow = "2026-12-09";
  const yesterday = "2026-12-07";

  // 1. Today at 10:15 AM IST: 09:00, 09:30, 10:00 disabled; 10:30+ open
  const at1015 = new Date("2026-12-08T10:15:00+05:30");
  assert.deepEqual(
    ALLOWED_TIME_SLOTS.filter((s) => isSlotExpiredIST(today, s, at1015)),
    ["09:00", "09:30", "10:00"]
  );
  assert.deepEqual(
    ALLOWED_TIME_SLOTS.filter((s) => !isSlotExpiredIST(today, s, at1015)),
    ["10:30", "11:00", "11:30", "12:00", "12:30"]
  );

  // 2. Today at exactly 10:30 AM IST: 10:30 must also be disabled
  const at1030 = new Date("2026-12-08T10:30:00+05:30");
  assert.equal(isSlotExpiredIST(today, "10:30", at1030), true);
  assert.equal(
    isPastOrCurrentClinicSlot(parseNormalizedUTCDate(today), "10:30", at1030),
    true
  );
  assert.equal(isSlotExpiredIST(today, "11:00", at1030), false);

  // 3. Today at 2:35 PM (14:35) IST: all eight slots unavailable
  const at1435 = new Date("2026-12-08T14:35:00+05:30");
  assert.equal(
    ALLOWED_TIME_SLOTS.every((s) => isSlotExpiredIST(today, s, at1435)),
    true
  );
  assert.equal(
    ALLOWED_TIME_SLOTS.every((s) =>
      isPastOrCurrentClinicSlot(parseNormalizedUTCDate(today), s, at1435)
    ),
    true
  );

  // 4. Tomorrow: all slots remain selectable
  assert.equal(getClinicTomorrowYMD(at1435), tomorrow);
  assert.equal(
    ALLOWED_TIME_SLOTS.every((s) => !isSlotExpiredIST(tomorrow, s, at1435)),
    true
  );

  // 5. Yesterday: rejected
  assert.equal(isPastDateIST(yesterday, at1015), true);
  assert.equal(
    isPastClinicDate(parseNormalizedUTCDate(yesterday), at1015),
    true
  );

  // 6. Around midnight IST (23:50 IST vs 00:15 IST next day)
  const beforeMidnightIST = new Date("2026-12-08T23:50:00+05:30");
  assert.equal(getClinicTodayYMD(beforeMidnightIST), "2026-12-08");
  assert.equal(getClinicTodayDateString(beforeMidnightIST), "2026-12-08");
  assert.equal(isSlotExpiredIST("2026-12-09", "09:00", beforeMidnightIST), false);

  const afterMidnightIST = new Date("2026-12-09T00:15:00+05:30");
  assert.equal(getClinicTodayYMD(afterMidnightIST), "2026-12-09");
  assert.equal(getClinicTodayDateString(afterMidnightIST), "2026-12-09");
  assert.equal(isPastDateIST("2026-12-08", afterMidnightIST), true);
  assert.equal(
    isPastClinicDate(parseNormalizedUTCDate("2026-12-08"), afterMidnightIST),
    true
  );
  assert.equal(isSlotExpiredIST("2026-12-09", "09:00", afterMidnightIST), false);
});

test("Controlled server API validation & slot availability scenarios", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2026-12-10T10:30:00+05:30").getTime()
  });

  const login1 = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "p1.timetest@medislot.demo",
      password: "MediSlot@123"
    })
  });
  patientToken = login1.body.token;

  const login2 = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "p2.timetest@medislot.demo",
      password: "MediSlot@123"
    })
  });
  secondPatientToken = login2.body.token;

  const today = "2026-12-10";
  const tomorrow = "2026-12-11";
  const yesterday = "2026-12-09";
  const todayUtc = parseNormalizedUTCDate(today);
  const tomorrowUtc = parseNormalizedUTCDate(tomorrow);

  await Appointment.create([
    {
      appointmentNo: "MS-TIME-01",
      patientId,
      doctorId,
      date: todayUtc,
      timeSlot: "09:00",
      visitType: "in-person",
      fee: 500,
      status: "booked"
    },
    {
      appointmentNo: "MS-TIME-02",
      patientId,
      doctorId,
      date: todayUtc,
      timeSlot: "09:30",
      visitType: "in-person",
      fee: 500,
      status: "cancelled"
    },
    {
      appointmentNo: "MS-TIME-03",
      patientId,
      doctorId,
      date: todayUtc,
      timeSlot: "11:00",
      visitType: "in-person",
      fee: 500,
      status: "cancelled"
    },
    {
      appointmentNo: "MS-TIME-04",
      patientId,
      doctorId,
      date: tomorrowUtc,
      timeSlot: "10:00",
      visitType: "in-person",
      fee: 500,
      status: "booked"
    }
  ]);

  const todaySlotsRes = await apiFetch(`/doctors/${doctorId}/slots?date=${today}`);
  assert.equal(todaySlotsRes.status, 200);
  const todayData = todaySlotsRes.body.data;

  assert.deepEqual(todayData.bookedSlots, ["09:00"]);
  assert.deepEqual(todayData.expiredSlots, ["09:30", "10:00", "10:30"]);
  assert.deepEqual(todayData.availableSlots, ["11:00", "11:30", "12:00", "12:30"]);

  const expiredReq1 = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${patientToken}` },
    body: JSON.stringify({
      doctorId,
      date: today,
      timeSlot: "10:00",
      visitType: "in-person"
    })
  });
  assert.equal(expiredReq1.status, 400);
  assert.equal(
    expiredReq1.body.message,
    "Cannot book an appointment for a past time slot. Please select a future time slot."
  );

  const exactCurrentReq = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${patientToken}` },
    body: JSON.stringify({
      doctorId,
      date: today,
      timeSlot: "10:30",
      visitType: "in-person"
    })
  });
  assert.equal(exactCurrentReq.status, 400);

  const cancelledPastReq = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${patientToken}` },
    body: JSON.stringify({
      doctorId,
      date: today,
      timeSlot: "09:30",
      visitType: "in-person"
    })
  });
  assert.equal(cancelledPastReq.status, 400);

  const yesterdayReq = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${patientToken}` },
    body: JSON.stringify({
      doctorId,
      date: yesterday,
      timeSlot: "12:00",
      visitType: "in-person"
    })
  });
  assert.equal(yesterdayReq.status, 400);

  const cancelledFutureRebook = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${secondPatientToken}` },
    body: JSON.stringify({
      doctorId,
      date: today,
      timeSlot: "11:00",
      visitType: "video"
    })
  });
  assert.equal(cancelledFutureRebook.status, 201);
  assert.equal(cancelledFutureRebook.body.data.fee, 400);

  const tomorrowSlotsRes = await apiFetch(`/doctors/${doctorId}/slots?date=${tomorrow}`);
  assert.equal(tomorrowSlotsRes.status, 200);
  assert.deepEqual(tomorrowSlotsRes.body.data.bookedSlots, ["10:00"]);
  assert.equal(tomorrowSlotsRes.body.data.expiredSlots.length, 0);
  assert.equal(tomorrowSlotsRes.body.data.availableSlots.length, 7);

  const doubleBook = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${secondPatientToken}` },
    body: JSON.stringify({
      doctorId,
      date: tomorrow,
      timeSlot: "10:00",
      visitType: "in-person"
    })
  });
  assert.equal(doubleBook.status, 409);

  const validFutureBook = await apiFetch("/appointments", {
    method: "POST",
    headers: { Authorization: `Bearer ${patientToken}` },
    body: JSON.stringify({
      doctorId,
      date: tomorrow,
      timeSlot: "11:30",
      visitType: "in-person"
    })
  });
  assert.equal(validFutureBook.status, 201);
});

test("All six doctors enforce individual examination-compliant schedules consistently", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2026-12-12T08:30:00+05:30").getTime()
  });

  const hashedPassword = await bcrypt.hash("MediSlot@123", 4);
  const sixDoctorSpecs = [
    {
      name: "Dr. Aarav Shah",
      email: "aarav.6@medislot.demo",
      phone: "9876540001",
      specialization: "Cardiologist",
      consultationFee: 800,
      isAvailable: true,
      consultationHours: [{ startTime: "09:00", endTime: "11:00" }],
      expectedSchedule: "09:00–11:00",
      expectedSlots: ["09:00", "09:30", "10:00", "10:30", "11:00"],
      outsideSlot: "12:00"
    },
    {
      name: "Dr. Meera Patel",
      email: "meera.6@medislot.demo",
      phone: "9876540002",
      specialization: "Dermatologist",
      consultationFee: 600,
      isAvailable: true,
      consultationHours: [{ startTime: "10:00", endTime: "12:30" }],
      expectedSchedule: "10:00–12:30",
      expectedSlots: ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"],
      outsideSlot: "09:00"
    },
    {
      name: "Dr. Riya Desai 6",
      email: "riya.6@medislot.demo",
      phone: "9876540003",
      specialization: "General Physician",
      consultationFee: 500,
      isAvailable: true,
      consultationHours: [{ startTime: "09:00", endTime: "12:30" }],
      expectedSchedule: "09:00–12:30",
      expectedSlots: ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30"],
      outsideSlot: null
    },
    {
      name: "Dr. Vivaan Joshi",
      email: "vivaan.6@medislot.demo",
      phone: "9876540004",
      specialization: "Orthopedic",
      consultationFee: 1000,
      isAvailable: true,
      consultationHours: [{ startTime: "10:30", endTime: "12:30" }],
      expectedSchedule: "10:30–12:30",
      expectedSlots: ["10:30", "11:00", "11:30", "12:00", "12:30"],
      outsideSlot: "09:30"
    },
    {
      name: "Dr. Ananya Mehta",
      email: "ananya.6@medislot.demo",
      phone: "9876540005",
      specialization: "Pediatrician",
      consultationFee: 700,
      isAvailable: true,
      consultationHours: [{ startTime: "09:30", endTime: "11:00" }],
      expectedSchedule: "09:30–11:00",
      expectedSlots: ["09:30", "10:00", "10:30", "11:00"],
      outsideSlot: "12:30"
    },
    {
      name: "Dr. Neel Trivedi",
      email: "neel.6@medislot.demo",
      phone: "9876540006",
      specialization: "Neurologist",
      consultationFee: 1200,
      isAvailable: false,
      consultationHours: [{ startTime: "11:00", endTime: "12:30" }],
      expectedSchedule: "11:00–12:30",
      expectedSlots: ["11:00", "11:30", "12:00", "12:30"],
      outsideSlot: "09:00"
    }
  ];

  const createdDocs = [];
  for (const spec of sixDoctorSpecs) {
    const u = await User.create({
      name: spec.name,
      email: spec.email,
      phone: spec.phone,
      password: hashedPassword,
      role: "doctor"
    });
    const d = await Doctor.create({
      name: spec.name,
      specialization: spec.specialization,
      consultationFee: spec.consultationFee,
      isAvailable: spec.isAvailable,
      consultationHours: spec.consultationHours,
      userId: u._id
    });
    createdDocs.push({ spec, doc: d });
  }

  const login1 = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "p1.timetest@medislot.demo",
      password: "MediSlot@123"
    })
  });
  const pToken = login1.body.token;
  const targetDate = "2026-12-13";

  for (const { spec, doc } of createdDocs) {
    // DoctorCard schedule formatter matches backend slot API scheduleDisplay
    assert.equal(formatDoctorSchedule(doc), spec.expectedSchedule);

    const slotsRes = await apiFetch(`/doctors/${doc._id}/slots?date=${targetDate}`);
    assert.equal(slotsRes.status, 200);
    assert.equal(slotsRes.body.data.scheduleDisplay, spec.expectedSchedule);
    assert.deepEqual(slotsRes.body.data.allSlots, spec.expectedSlots);

    if (!spec.isAvailable) {
      assert.deepEqual(slotsRes.body.data.availableSlots, []);
      const unavailBook = await apiFetch("/appointments", {
        method: "POST",
        headers: { Authorization: `Bearer ${pToken}` },
        body: JSON.stringify({
          doctorId: doc._id.toString(),
          date: targetDate,
          timeSlot: spec.expectedSlots[0],
          visitType: "in-person"
        })
      });
      assert.equal(unavailBook.status, 400);
    } else {
      assert.deepEqual(slotsRes.body.data.availableSlots, spec.expectedSlots);

      if (spec.outsideSlot) {
        const outsideRes = await apiFetch("/appointments", {
          method: "POST",
          headers: { Authorization: `Bearer ${pToken}` },
          body: JSON.stringify({
            doctorId: doc._id.toString(),
            date: targetDate,
            timeSlot: spec.outsideSlot,
            visitType: "in-person"
          })
        });
        assert.equal(outsideRes.status, 400);
        assert.equal(
          outsideRes.body.message,
          "The selected time slot is outside this doctor's consultation hours."
        );
      }

      // Valid booking within doctor's consultation hours returns 201
      const okRes = await apiFetch("/appointments", {
        method: "POST",
        headers: { Authorization: `Bearer ${pToken}` },
        body: JSON.stringify({
          doctorId: doc._id.toString(),
          date: targetDate,
          timeSlot: spec.expectedSlots[0],
          visitType: "in-person"
        })
      });
      assert.equal(okRes.status, 201);
    }
  }
});
