# MediSlot — Your Health, Your Time

A full-stack MERN smart multi-speciality clinic appointment booking and management platform built for the **ITUE301 AWDF Practical Examination (Set B)**.

---

## 1. Project Name & Description

**MediSlot — Your Health, Your Time** digitizes multi-speciality clinic appointment scheduling across three dedicated user roles (**Patient**, **Doctor**, and **Admin**). It eliminates manual register conflicts through MongoDB-level partial unique indexing, caches frequent doctor directory queries with `node-cache`, processes simulated SMS reminders asynchronously via Node.js `EventEmitter`, and delivers a responsive React + Vite healthcare interface with lazy-loaded doctor tools.

---

## 2. Problem Statement

Manual clinic appointment tracking via phone calls and paper registers causes duplicate slot bookings, slow doctor lookup, inconsistent visit status tracking, and poor visibility for clinic administrators. MediSlot replaces this manual workflow with real-time slot availability checks, atomic database concurrency protection, role-based portals, and live operational analytics.

---

## 3. Project Objectives

- Enable patients to register, log in, filter specialists, book in-person or video slots, track status timelines, and cancel eligible appointments.
- Enable doctors to manage their live availability and advance assigned appointments through a strict clinical workflow (`booked` -> `checked-in` -> `in-consultation` -> `completed`).
- Enable administrators to monitor clinic-wide patient, doctor, and appointment distributions from real MongoDB aggregations.
- Prevent double bookings through backend validation, atomic updates, and a MongoDB partial unique compound index.
- Improve read throughput using a 60-second `node-cache` layer and offload reminder notifications using non-blocking `EventEmitter` listeners.

---

## 4. Main Features

- **Role-Based Authentication**: JWT (1-hour expiry) + `bcrypt` password hashing with strict backend role enforcement (`patient`, `doctor`, `admin`).
- **4-Step Appointment Booking**: Doctor search/filtering, past-date prevention (`Asia/Kolkata`), 8 fixed clinic slots (`09:00`–`12:30`), real-time occupied-slot disabling, live fee derivation (`80%` rounded for `video` visits), and printable appointment confirmation slip.
- **My Appointments Management**: Skeleton loading, `AppointmentCard` progress timeline, combined client-side status + visit-type filters (zero extra API calls), confirmation modal, and in-place state update on cancellation.
- **Lazy-Loaded Doctor Panel**: Separate Vite code chunk via `React.lazy` + `Suspense`, live availability toggle (`PATCH /api/v1/doctors/:id`) with cache invalidation, and sequential status progression.
- **Admin Operations Dashboard**: Real MongoDB counts, status and visit-type Recharts visualizations, doctor availability overview, and searchable recent appointments table.
- **Theme & Accessibility**: Functional light/dark mode toggle, collapsible sidebar, mobile drawer, toast notifications, and error retry actions.

---

## 5. Technology Stack

- **Frontend**: React 18, Vite 6, React Router DOM 6, React Context API, Axios, Tailwind CSS 3, Lucide React, Framer Motion, Recharts.
- **Backend**: Node.js, Express.js, `jsonwebtoken`, `bcrypt`, `node-cache`, native Node.js `EventEmitter`, `dotenv`, `cors`.
- **Database**: MongoDB + Mongoose ODM (`User`, `Doctor`, `Appointment` collections).
- **Testing & Tooling**: Node.js built-in test runner (`node:test`), Postman collection, MongoDB Compass.

---

## 6. System Architecture

```text
React SPA (Vite + Context + Axios)
   │  Authorization: Bearer <JWT>
   ▼
Express REST API (/api/v1)
   ├── requestLogger -> authGuard -> authorize(...roles) -> validateAppointment
   ├── Controllers (Auth, Doctor, Appointment, Admin)
   │      ├── node-cache (key: "doctors:all", TTL: 60s)
   │      └── appointmentEvents.emit("appointment-booked") ──▶ reminderListener (async 2s simulated SMS)
   └── Mongoose ODM ──▶ MongoDB (User, Doctor, Appointment + partial unique slot index)
```

---

## 7. Folder Structure

```text
MediSlot/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppLayout.jsx
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── BrandLogo.jsx
│   │   │   ├── ConfirmModal.jsx
│   │   │   ├── DoctorCard.jsx
│   │   │   ├── EmptyState.jsx
│   │   │   ├── LoadingSpinner.jsx
│   │   │   ├── NavBar.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── StatusBadge.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   ├── ThemeContext.jsx
│   │   │   └── ToastContext.jsx
│   │   ├── pages/
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── DoctorPanel.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── MyAppointmentsPage.jsx
│   │   │   ├── NotFoundPage.jsx
│   │   │   └── RegisterPage.jsx
│   │   ├── services/api.js
│   │   ├── styles/index.css
│   │   ├── utils/formatters.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── appointmentController.js
│   │   ├── authController.js
│   │   └── doctorController.js
│   ├── events/appointmentEvents.js
│   ├── listeners/reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── scripts/seed.js
│   ├── services/cacheService.js
│   ├── utils/
│   │   ├── constants.js
│   │   └── dateUtils.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── tests/api.integration.test.js
├── postman/MediSlot.postman_collection.json
├── evidence/
│   ├── api-and-event-evidence.md
│   └── report-structure.md
├── .gitignore
└── README.md
```

---

## 8. Prerequisites

- Node.js v18+ (verified on v24.19.0)
- npm v9+
- MongoDB Community Server (verified on v8.3) or MongoDB Atlas cluster

---

## 9. MongoDB Setup

1. Ensure MongoDB is running locally on `mongodb://127.0.0.1:27017` (or copy your MongoDB Atlas SRV connection string).
2. Create the database automatically via `npm run seed` in `backend/`. The Mongoose connection initializes the `User`, `Doctor`, and `Appointment` collections and builds all compound/partial indexes before accepting traffic.

---

## 10. Environment Variable Setup

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/medislot
JWT_SECRET=replace_with_a_secure_secret
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## 11. Frontend Installation & Run Instructions

```bash
cd frontend
npm install
npm run dev
```

For production build & preview:

```bash
npm run build
npm run preview
```

---

## 12. Backend Installation & Run Instructions

```bash
cd backend
npm install
npm start
```

For development auto-reload:

```bash
npm run dev
```

---

## 13. Database Seed Instructions

```bash
cd backend
npm run seed
```

The seed script is idempotent and seeds 6 doctors (5 available, 1 unavailable), 6 linked doctor login accounts, 3 patient demo accounts, 1 admin demo account, and 9 realistic sample appointments across all statuses (`booked`, `checked-in`, `in-consultation`, `completed`, `cancelled`) and both visit types (`in-person`, `video`) for live demonstration.

---

## 14. Demo Account Setup

All seeded development accounts default to the password set in `SEED_DEMO_PASSWORD` (default dev password: `MediSlot@123`).

| Role | Email | Linked Doctor / Profile | Availability |
|---|---|---|---|
| Patient | `patient@medislot.demo` | Aarohi Verma (Primary demo patient, 5 appointments) | — |
| Patient | `rohan.kapoor@medislot.demo` | Rohan Kapoor | — |
| Patient | `kavya.nair@medislot.demo` | Kavya Nair | — |
| Doctor | `aarav.shah@medislot.demo` | Dr. Aarav Shah (Cardiologist, ₹800) | Available |
| Doctor | `meera.patel@medislot.demo` | Dr. Meera Patel (Dermatologist, ₹600) | Available |
| Doctor | `riya.desai@medislot.demo` | Dr. Riya Desai (General Physician, ₹500) | Available |
| Doctor | `vivaan.joshi@medislot.demo` | Dr. Vivaan Joshi (Orthopedic, ₹1000) | Available |
| Doctor | `ananya.mehta@medislot.demo` | Dr. Ananya Mehta (Pediatrician, ₹700) | Available |
| Doctor | `neel.trivedi@medislot.demo` | Dr. Neel Trivedi (Neurologist, ₹1200) | Unavailable |
| Admin | `admin@medislot.demo` | Clinic Administrator | — |

---

## 15. Complete REST API Endpoint Table

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | Register a new `patient` account (ignores client role) |
| POST | `/api/v1/auth/login` | Public | Authenticate user and issue 1-hour JWT |
| GET | `/api/v1/auth/me` | Protected | Return authenticated user profile |
| GET | `/api/v1/doctors` | Public | List all doctors (`node-cache` 60s TTL, `X-Cache` header) |
| GET | `/api/v1/doctors/me` | Doctor | Retrieve logged-in doctor's Doctor document |
| GET | `/api/v1/doctors/:id/slots?date=YYYY-MM-DD` | Public | Read-only occupied time slots for a doctor and date |
| PATCH | `/api/v1/doctors/:id` | Doctor | Toggle own availability and invalidate `doctors:all` cache |
| POST | `/api/v1/appointments` | Patient | Book slot with server-side fee calculation and double-booking check |
| GET | `/api/v1/appointments/my` | Patient | Fetch authenticated patient's appointments |
| GET | `/api/v1/appointments/doctor` | Doctor | Fetch appointments assigned to authenticated doctor |
| PATCH | `/api/v1/appointments/:id/cancel` | Owner Patient | Cancel a `booked` appointment atomically |
| PATCH | `/api/v1/appointments/:id/status` | Doctor | Advance status (`booked -> checked-in -> in-consultation -> completed`) |
| GET | `/api/v1/admin/dashboard` | Admin | Clinic KPIs, distributions, doctors, and recent appointments |
| GET | `/api/v1/admin/appointments` | Admin | List all clinic appointments |
| GET | `/api/v1/admin/doctors` | Admin | List all clinic doctors |
| GET | `/api/v1/health` | Public | Service health check |

---

## 16. Authentication & Authorization Workflow

1. Public registration hashes passwords with `bcrypt` (10 salt rounds) and forces `role: "patient"`.
2. Login verifies the password against the explicitly selected `password` hash and returns a JWT signed with `JWT_SECRET` (`expiresIn: "1h"`) containing `{ id, role }`.
3. `authGuard.js` validates the `Bearer` token on protected routes and attaches `req.user = { id, role }`.
4. `authorize.js` checks `req.user.role` against allowed roles and returns `403 Forbidden` otherwise.
5. On the frontend, `AuthContext.jsx` persists `{ user, token, role }` and clears the session on token expiry or HTTP `401`.

---

## 17. Database Schema Descriptions

All schemas use `{ timestamps: true }` and explicit collection names:

- **`User` (`User` collection)**: `name`, `email` (unique, lowercase), `password` (`select: false`), `phone` (`/^\d{10}$/`), `role` (`patient | doctor | admin`).
- **`Doctor` (`Doctor` collection)**: `name`, `specialization`, `consultationFee` (`100`–`5000`), `isAvailable` (`Boolean`), `userId` (unique sparse `ObjectId` ref to `User`).
- **`Appointment` (`Appointment` collection)**: `appointmentNo` (unique), `patientId` (ref `User`), `doctorId` (ref `Doctor`), `date` (normalized midnight UTC), `timeSlot` (8 allowed slots), `visitType` (`in-person | video`), `fee` (`>= 0`), `status` (`booked | checked-in | in-consultation | completed | cancelled`).
  - Indexes: `idx_doctor_date_slot` (`{ doctorId: 1, date: 1, timeSlot: 1 }`), `idx_patient_date` (`{ patientId: 1, date: -1 }`), and `uniq_active_doctor_date_slot` (partial unique on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status: { $in: ["booked", "checked-in", "in-consultation", "completed"] }`).

---

## 18. Business Rules

- **Permitted Time Slots**: `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`.
- **Past-Date Prevention**: Validated against `Asia/Kolkata` calendar date; stored at `00:00:00.000Z`.
- **Fee Calculation**: Server computes `visitType === "video" ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee`, ignoring any client-supplied fee or patientId.
- **Cancellation**: Owner only, allowed strictly when `status === "booked"`, releasing the slot for re-booking.
- **Doctor Status Progression**: Strictly `booked -> checked-in -> in-consultation -> completed` via atomic `findOneAndUpdate`.

---

## 19. Caching Implementation

`backend/services/cacheService.js` creates a shared `NodeCache({ stdTTL: 60 })` instance using cache key `doctors:all`. `GET /api/v1/doctors` sets `X-Cache: HIT` when served from memory and `X-Cache: MISS` when queried from MongoDB. `PATCH /api/v1/doctors/:id` deletes `doctors:all` immediately after updating availability.

---

## 20. EventEmitter Implementation

`backend/events/appointmentEvents.js` exports a singleton `AppointmentEvents extends EventEmitter`. `backend/listeners/reminderListener.js` is registered once at startup in `server.js` and listens for `appointment-booked`, logging `[REMINDER] start`, simulating a 2-second asynchronous SMS delay via `setTimeout`, and logging `[REMINDER] done` after the API has already returned HTTP `201`.

---

## 21. Lazy-Loading Implementation

`DoctorPanel` is loaded dynamically in `frontend/src/App.jsx` using `React.lazy(() => import("./pages/DoctorPanel"))` and wrapped in `<Suspense fallback={<LoadingSpinner label="Loading doctor tools..." />}>` so patient and admin visitors never download doctor-only code upfront.

---

## 22. Before-and-After Bundle-Size Measurement Table

Measured using `npm run build` (`vite build`) in `frontend/`:

| Build configuration | Main JS bundle size |
|---|---|
| Before lazy loading | 874.49 kB (gzip: 251.41 kB) |
| After lazy loading | 864.78 kB (gzip: 250.45 kB) + `DoctorPanel-BNfJuNCb.js` 11.30 kB (gzip: 3.26 kB) |

---

## 23. Cache MISS and HIT Measurement Table

Measured against local Express + MongoDB using genuine cache invalidation (`PATCH /api/v1/doctors/:id` / cold cache) before each MISS:

| Request | MISS time (ms) | HIT time (ms) |
|---|---:|---:|
| 1 | 18.84 | 7.46 |
| 2 | 19.37 | 13.39 |
| 3 | 13.87 | 13.80 |
| **Average** | **17.36** | **11.55** |

Server-side `requestLogger` processing times dropped from an average of **4.00 ms** on cache MISS (`8, 2, 2 ms`) to **0.67 ms** on cache HIT (`1, 0, 1 ms`), demonstrating faster in-memory reads without MongoDB round-trips.

---

## 24. Richardson Maturity Model Level

MediSlot achieves **Richardson Maturity Model Level 2** because it exposes resource-oriented endpoints (`/doctors`, `/appointments`), applies proper HTTP methods (`GET`, `POST`, `PATCH`), and returns accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). Level 3 is not claimed because hypermedia HATEOAS control links are not embedded in JSON responses.

---

## 25. Scaling Analysis

Running MediSlot across three backend instances behind a load balancer exposes two in-process limitations: `node-cache` maintains separate per-process memory (causing stale doctor availability across instances) and `EventEmitter` is neither durable nor distributed across processes. To scale horizontally, replace `node-cache` with a shared **Redis** cache using coordinated invalidation, and replace in-process `EventEmitter` with a durable message queue such as **Redis + BullMQ** or **RabbitMQ**. Concurrent slot race conditions across instances are already prevented by MongoDB's partial unique compound index (`uniq_active_doctor_date_slot`) and atomic `findOneAndUpdate` transitions, while stateless JWT authentication allows any instance to verify requests without sticky sessions.

---

## 26. Testing Instructions & Actual Results

Run the automated integration suite against local MongoDB:

```bash
node --test tests/api.integration.test.js
```

**Actual Result**: `16` tests run, `16` passed, `0` failed — covering registration role enforcement, duplicate email `409`, validation `400`, JWT auth/expiry `401`, role authorization `403`, 80% video fee calculation, concurrent double-booking protection (`[201, 409]`), cancellation & slot re-booking, sequential doctor status workflow, cache MISS/HIT/invalidation, and admin dashboard metrics.

---

## 27. Screenshots & Evidence References

- Captured build outputs, cache measurements, EventEmitter console ordering, and actual HTTP 201/409/400 JSON responses are stored in [api-and-event-evidence.md](file:///c:/Users/ASUS/OneDrive/Desktop/MediSlot/evidence/api-and-event-evidence.md).
- Report compilation guide and pending GUI screenshot steps (Postman, Browser DevTools Slow 3G, MongoDB Compass) are documented in [report-structure.md](file:///c:/Users/ASUS/OneDrive/Desktop/MediSlot/evidence/report-structure.md).
- Importable Postman collection: [MediSlot.postman_collection.json](file:///c:/Users/ASUS/OneDrive/Desktop/MediSlot/postman/MediSlot.postman_collection.json).

---

## 28. Examination Submission Checklist

- [x] Task 1: React component architecture, `AuthContext`, `ProtectedRoute`, `AppointmentCard`, Patient Dashboard, Book Appointment flow
- [x] Task 2: `MyAppointmentsPage` combined client-side filters, `DoctorPanel` lazy loading + before/after build measurements
- [x] Task 3: All 8 mandatory REST endpoints + 6 middleware modules + JWT/bcrypt auth
- [x] Task 4: MongoDB `User`, `Doctor`, `Appointment` schemas, partial unique index, booking/cancel/status rules, idempotent seed script
- [x] Task 5: `node-cache` 60s TTL + invalidation, `EventEmitter` async simulated SMS listener, scaling analysis
- [x] Admin Dashboard + Print-friendly Appointment Confirmation
- [x] Automated integration tests (`16/16` passing) + Postman collection
- [ ] Manual GUI screenshots captured into `[RollNo]_SetB_Report.pdf` (Postman, Browser DevTools Slow 3G, MongoDB Compass)
- [ ] Public GitHub repository `itue301-exam-[roll-number]-[batch]` pushed by student and final `git rev-parse HEAD` recorded
