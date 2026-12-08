const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

// Configure isolated test database before loading server modules
process.env.MONGO_URI =
  process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/medislot_test";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "medislot_integration_test_secret";
process.env.PORT = "0";

const mongoose = require(path.resolve(__dirname, "../backend/node_modules/mongoose"));
const bcrypt = require(path.resolve(__dirname, "../backend/node_modules/bcrypt"));
const jwt = require(path.resolve(__dirname, "../backend/node_modules/jsonwebtoken"));

const connectDB = require("../backend/config/db");
const User = require("../backend/models/User");
const Doctor = require("../backend/models/Doctor");
const Appointment = require("../backend/models/Appointment");
const { cache, CACHE_KEYS } = require("../backend/services/cacheService");
const { createApp } = require("../backend/server");

let server;
let baseUrl;
let doctors = [];
let doctorAaravToken;
let doctorMeeraToken;
let adminToken;
let patientToken;
let patientId;
let secondPatientToken;
let secondPatientId;

function getFutureDateYMD(daysAhead = 5) {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
}

function getPastDateYMD(daysBack = 2) {
  const d = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
}

async function apiFetch(endpoint, options = {}) {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
}

test.before(async () => {
  await connectDB();
  await Promise.all([
    User.deleteMany({}),
    Doctor.deleteMany({}),
    Appointment.deleteMany({})
  ]);
  cache.flushAll();

  const hashedPassword = await bcrypt.hash("MediSlot@123", 4);

  const aaravUser = await User.create({
    name: "Dr. Aarav Shah",
    email: "aarav.test@medislot.demo",
    phone: "9876543211",
    password: hashedPassword,
    role: "doctor"
  });
  const meeraUser = await User.create({
    name: "Dr. Meera Patel",
    email: "meera.test@medislot.demo",
    phone: "9876543212",
    password: hashedPassword,
    role: "doctor"
  });
  const neelUser = await User.create({
    name: "Dr. Neel Trivedi",
    email: "neel.test@medislot.demo",
    phone: "9876543216",
    password: hashedPassword,
    role: "doctor"
  });
  const adminUser = await User.create({
    name: "Admin User",
    email: "admin.test@medislot.demo",
    phone: "9876543200",
    password: hashedPassword,
    role: "admin"
  });

  const aaravDoc = await Doctor.create({
    name: "Dr. Aarav Shah",
    specialization: "Cardiologist",
    consultationFee: 800,
    isAvailable: true,
    userId: aaravUser._id
  });
  const meeraDoc = await Doctor.create({
    name: "Dr. Meera Patel",
    specialization: "Dermatologist",
    consultationFee: 600,
    isAvailable: true,
    userId: meeraUser._id
  });
  const neelDoc = await Doctor.create({
    name: "Dr. Neel Trivedi",
    specialization: "Neurologist",
    consultationFee: 1200,
    isAvailable: false,
    userId: neelUser._id
  });

  doctors = [aaravDoc, meeraDoc, neelDoc];

  const app = createApp();
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;

  // Login seeded doctor & admin users
  const aaravLogin = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "aarav.test@medislot.demo",
      password: "MediSlot@123"
    })
  });
  doctorAaravToken = aaravLogin.body.token;

  const meeraLogin = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "meera.test@medislot.demo",
      password: "MediSlot@123"
    })
  });
  doctorMeeraToken = meeraLogin.body.token;

  const adminLogin = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "admin.test@medislot.demo",
      password: "MediSlot@123"
    })
  });
  adminToken = adminLogin.body.token;
});

test.after(async () => {
  // Allow any pending 2s reminder timers to finish cleanly before exit
  await new Promise((resolve) => setTimeout(resolve, 2200));
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

test("Authentication & Authorization Suite", async (t) => {
  await t.test("registers a patient and ignores client-supplied role", async () => {
    const res = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Patient One",
        email: "PATIENT1@Example.com",
        phone: "9876500001",
        password: "Password@123",
        role: "admin"
      })
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.role, "patient");
    assert.equal(res.body.user.email, "patient1@example.com");
    assert.equal(res.body.user.password, undefined);
    patientId = res.body.user.id;
  });

  await t.test("rejects duplicate email registration with 409", async () => {
    const res = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Duplicate",
        email: "patient1@example.com",
        phone: "9876500002",
        password: "Password@123"
      })
    });
    assert.equal(res.status, 409);
  });

  await t.test("rejects invalid email or phone with 400", async () => {
    const badPhone = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Bad Phone",
        email: "badphone@example.com",
        phone: "12345",
        password: "Password@123"
      })
    });
    assert.equal(badPhone.status, 400);

    const badEmail = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Bad Email",
        email: "not-an-email",
        phone: "9876500003",
        password: "Password@123"
      })
    });
    assert.equal(badEmail.status, 400);
  });

  await t.test("registers second patient and logs in both patients", async () => {
    const reg2 = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Patient Two",
        email: "patient2@example.com",
        phone: "9876500004",
        password: "Password@123"
      })
    });
    assert.equal(reg2.status, 201);
    secondPatientId = reg2.body.user.id;

    const login1 = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "patient1@example.com",
        password: "Password@123"
      })
    });
    assert.equal(login1.status, 200);
    assert.ok(login1.body.token);
    assert.equal(login1.body.user.password, undefined);
    patientToken = login1.body.token;

    const login2 = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "patient2@example.com",
        password: "Password@123"
      })
    });
    assert.equal(login2.status, 200);
    secondPatientToken = login2.body.token;
  });

  await t.test("returns 401 for wrong password, missing JWT, and expired JWT", async () => {
    const wrongPass = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "patient1@example.com",
        password: "WrongPassword"
      })
    });
    assert.equal(wrongPass.status, 401);

    const missingJwt = await apiFetch("/appointments/my");
    assert.equal(missingJwt.status, 401);

    const expiredJwt = jwt.sign(
      { id: patientId, role: "patient" },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await apiFetch("/appointments/my", {
      headers: { Authorization: `Bearer ${expiredJwt}` }
    });
    assert.equal(expiredRes.status, 401);
  });

  await t.test("returns 403 for unauthorized role access", async () => {
    const res = await apiFetch("/appointments/doctor", {
      headers: { Authorization: `Bearer ${patientToken}` }
    });
    assert.equal(res.status, 403);

    const adminRes = await apiFetch("/admin/dashboard", {
      headers: { Authorization: `Bearer ${patientToken}` }
    });
    assert.equal(adminRes.status, 403);
  });
});

test("Appointment Booking, Concurrency, Cancellation & Fee Rules", async (t) => {
  const futureDate = getFutureDateYMD(5);
  const aaravId = doctors[0]._id.toString();
  const meeraId = doctors[1]._id.toString();
  const neelId = doctors[2]._id.toString();
  let bookedAppointmentId;

  await t.test("books video appointment at 80% fee and ignores client overrides", async () => {
    const startMs = Date.now();
    const res = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: futureDate,
        timeSlot: "10:00",
        visitType: "video",
        fee: 1,
        patientId: secondPatientId,
        status: "completed"
      })
    });
    const elapsedMs = Date.now() - startMs;

    assert.equal(res.status, 201);
    assert.equal(res.body.data.fee, 640); // 80% of ₹800
    assert.equal(res.body.data.patientId._id, patientId);
    assert.equal(res.body.data.status, "booked");
    assert.match(res.body.data.appointmentNo, /^MS-\d+-\d{4}$/);
    // Must respond immediately without waiting for 2000ms reminder
    assert.ok(elapsedMs < 1500, `Expected non-blocking response, took ${elapsedMs}ms`);

    bookedAppointmentId = res.body.data._id;
  });

  await t.test("prevents double booking same doctor, date, and slot with 409", async () => {
    const res = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${secondPatientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: futureDate,
        timeSlot: "10:00",
        visitType: "in-person"
      })
    });
    assert.equal(res.status, 409);
  });

  await t.test("prevents concurrent double booking under simultaneous requests", async () => {
    const concurrentDate = getFutureDateYMD(6);
    const payload = JSON.stringify({
      doctorId: meeraId,
      date: concurrentDate,
      timeSlot: "11:00",
      visitType: "in-person"
    });

    const [r1, r2] = await Promise.all([
      apiFetch("/appointments", {
        method: "POST",
        headers: { Authorization: `Bearer ${patientToken}` },
        body: payload
      }),
      apiFetch("/appointments", {
        method: "POST",
        headers: { Authorization: `Bearer ${secondPatientToken}` },
        body: payload
      })
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);
  });

  await t.test("validates doctor availability, IDs, dates, slots, and visit types", async () => {
    const unavailableRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: neelId,
        date: futureDate,
        timeSlot: "09:00",
        visitType: "in-person"
      })
    });
    assert.equal(unavailableRes.status, 400);

    const nonexistentRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: new mongoose.Types.ObjectId().toString(),
        date: futureDate,
        timeSlot: "09:00",
        visitType: "in-person"
      })
    });
    assert.equal(nonexistentRes.status, 400);

    const invalidIdRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: "not-an-object-id",
        date: futureDate,
        timeSlot: "09:00",
        visitType: "in-person"
      })
    });
    assert.equal(invalidIdRes.status, 400);

    const invalidDateRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: "2026-02-30",
        timeSlot: "09:00",
        visitType: "in-person"
      })
    });
    assert.equal(invalidDateRes.status, 400);

    const pastDateRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: getPastDateYMD(3),
        timeSlot: "09:00",
        visitType: "in-person"
      })
    });
    assert.equal(pastDateRes.status, 400);

    const invalidSlotRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: futureDate,
        timeSlot: "14:00",
        visitType: "in-person"
      })
    });
    assert.equal(invalidSlotRes.status, 400);

    const invalidVisitRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: futureDate,
        timeSlot: "09:00",
        visitType: "chat"
      })
    });
    assert.equal(invalidVisitRes.status, 400);
  });

  await t.test("cancellation rules: 403 for non-owner, owner cancels, slot re-bookable", async () => {
    const nonOwnerCancel = await apiFetch(
      `/appointments/${bookedAppointmentId}/cancel`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${secondPatientToken}` }
      }
    );
    assert.equal(nonOwnerCancel.status, 403);

    const ownerCancel = await apiFetch(
      `/appointments/${bookedAppointmentId}/cancel`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${patientToken}` }
      }
    );
    assert.equal(ownerCancel.status, 200);
    assert.equal(ownerCancel.body.data.status, "cancelled");

    // Another patient can now book the previously cancelled slot
    const rebook = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${secondPatientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: futureDate,
        timeSlot: "10:00",
        visitType: "in-person"
      })
    });
    assert.equal(rebook.status, 201);
    assert.equal(rebook.body.data.fee, 800);
  });
});

test("Doctor Workflow, Status Transitions, Cache & Admin Endpoints", async (t) => {
  const futureDate = getFutureDateYMD(7);
  const aaravId = doctors[0]._id.toString();
  const meeraId = doctors[1]._id.toString();
  let flowAppointmentId;

  await t.test("caching returns MISS then HIT, and invalidates on doctor update", async () => {
    cache.del(CACHE_KEYS.DOCTORS_ALL);

    const miss1 = await apiFetch("/doctors");
    assert.equal(miss1.status, 200);
    assert.equal(miss1.headers.get("x-cache"), "MISS");

    const hit1 = await apiFetch("/doctors");
    assert.equal(hit1.status, 200);
    assert.equal(hit1.headers.get("x-cache"), "HIT");

    // Patient cannot update doctor availability
    const patientPatch = await apiFetch(`/doctors/${aaravId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({ isAvailable: false })
    });
    assert.equal(patientPatch.status, 403);

    // Doctor cannot update another doctor's availability
    const wrongDocPatch = await apiFetch(`/doctors/${meeraId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${doctorAaravToken}` },
      body: JSON.stringify({ isAvailable: false })
    });
    assert.equal(wrongDocPatch.status, 403);

    // Doctor updates own availability -> invalidates cache
    const docPatch = await apiFetch(`/doctors/${aaravId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${doctorAaravToken}` },
      body: JSON.stringify({ isAvailable: false })
    });
    assert.equal(docPatch.status, 200);

    const afterInvalidate = await apiFetch("/doctors");
    assert.equal(afterInvalidate.headers.get("x-cache"), "MISS");

    // Restore availability
    await apiFetch(`/doctors/${aaravId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${doctorAaravToken}` },
      body: JSON.stringify({ isAvailable: true })
    });
  });

  await t.test("enforces sequential doctor status updates and blocks cancelling completed", async () => {
    const bookRes = await apiFetch("/appointments", {
      method: "POST",
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: aaravId,
        date: futureDate,
        timeSlot: "09:30",
        visitType: "in-person"
      })
    });
    assert.equal(bookRes.status, 201);
    flowAppointmentId = bookRes.body.data._id;

    // Another doctor cannot manage Aarav's appointment
    const wrongDoctor = await apiFetch(
      `/appointments/${flowAppointmentId}/status`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${doctorMeeraToken}` },
        body: JSON.stringify({ status: "checked-in" })
      }
    );
    assert.equal(wrongDoctor.status, 403);

    // Skipped status returns 400
    const skipRes = await apiFetch(
      `/appointments/${flowAppointmentId}/status`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${doctorAaravToken}` },
        body: JSON.stringify({ status: "in-consultation" })
      }
    );
    assert.equal(skipRes.status, 400);

    // Valid progression: booked -> checked-in -> in-consultation -> completed
    const step1 = await apiFetch(
      `/appointments/${flowAppointmentId}/status`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${doctorAaravToken}` },
        body: JSON.stringify({ status: "checked-in" })
      }
    );
    assert.equal(step1.status, 200);
    assert.equal(step1.body.data.status, "checked-in");

    const step2 = await apiFetch(
      `/appointments/${flowAppointmentId}/status`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${doctorAaravToken}` },
        body: JSON.stringify({ status: "in-consultation" })
      }
    );
    assert.equal(step2.status, 200);
    assert.equal(step2.body.data.status, "in-consultation");

    // Backward status returns 400
    const backwardRes = await apiFetch(
      `/appointments/${flowAppointmentId}/status`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${doctorAaravToken}` },
        body: JSON.stringify({ status: "checked-in" })
      }
    );
    assert.equal(backwardRes.status, 400);

    const step3 = await apiFetch(
      `/appointments/${flowAppointmentId}/status`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${doctorAaravToken}` },
        body: JSON.stringify({ status: "completed" })
      }
    );
    assert.equal(step3.status, 200);
    assert.equal(step3.body.data.status, "completed");

    // Completed appointment cannot be cancelled
    const cancelCompleted = await apiFetch(
      `/appointments/${flowAppointmentId}/cancel`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${patientToken}` }
      }
    );
    assert.equal(cancelCompleted.status, 400);

    // Admin dashboard returns real stats
    const adminRes = await apiFetch("/admin/dashboard", {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(adminRes.status, 200);
    assert.ok(adminRes.body.data.stats.totalAppointments >= 1);
    assert.ok(adminRes.body.data.stats.completedAppointments >= 1);
  });
});
