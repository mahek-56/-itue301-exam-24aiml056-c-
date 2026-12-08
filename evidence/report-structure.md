# Examination Report Structure (`[RollNo]_SetB_Report.pdf`)

Use this checklist and step-by-step capture guide to assemble `[RollNo]_SetB_Report.pdf`.

## Status of Evidence

- **Captured in workspace (`evidence/api-and-event-evidence.md`)**:
  - Production build output showing separate `DoctorPanel-BNfJuNCb.js` chunk (`11.30 kB`) vs before lazy loading (`874.49 kB` -> `864.78 kB` main bundle).
  - HTTP 201, HTTP 409 double-booking conflict, and HTTP 400 Mongoose `ValidationError` JSON responses.
  - Console log showing `[POST] [/api/v1/appointments] [201] [35 ms]` logged before `[REMINDER] done`.
  - Measured cache MISS (`17.36 ms` avg HTTP / `4.00 ms` avg server) and cache HIT (`11.55 ms` avg HTTP / `0.67 ms` avg server) timings.
  - 16/16 passing automated API integration tests.
- **Pending manual GUI screenshots** (must be captured directly in Postman, Browser DevTools, and MongoDB Compass before submitting `[RollNo]_SetB_Report.pdf`):

| # | Required Screenshot | Status | Manual Capture Steps |
|---|---|---|---|
| 1 | `MyAppointmentsPage` with `AppointmentCard`s, colored status badges, and both filters | Pending GUI capture | Start backend & frontend, sign in as `patient@medislot.demo`, book 2 appointments (one `video`, one `in-person`), open `/my-appointments`, select filters, and capture screenshot. |
| 2 | Postman showing `POST /api/v1/appointments` returning HTTP 201 | Pending GUI capture | Import `postman/MediSlot.postman_collection.json`, run **Login Patient**, then run **Book Appointment** and capture screenshot showing `201 Created` and response JSON. |
| 3 | Postman showing HTTP 409 for double-booked slot | Pending GUI capture | Re-run **Book Appointment** with the exact same `doctorId`, `date`, and `timeSlot`; capture screenshot showing `409 Conflict`. |
| 4 | Production build output showing separate `DoctorPanel` chunk | Ready (terminal output in `evidence/api-and-event-evidence.md`) | Optionally re-run `cd frontend && npm run build` and screenshot terminal output. |
| 5 | Browser DevTools Network tab under Slow 3G demonstrating lazy loading | Pending GUI capture | Run `cd frontend && npm run preview`, open Chrome DevTools -> Network -> check **Disable cache** and set throttling to **Slow 3G**. Sign in as `aarav.shah@medislot.demo` and observe `DoctorPanel-*.js` is NOT loaded on `/` and downloads only after navigating to `/doctor`. |
| 6 | Postman showing `X-Cache: MISS` | Pending GUI capture | Call `GET /api/v1/doctors` after server restart or doctor availability update; open **Headers** tab in Postman response and screenshot `X-Cache: MISS`. |
| 7 | Postman showing `X-Cache: HIT` | Pending GUI capture | Immediately repeat `GET /api/v1/doctors` within 60 seconds; open **Headers** tab and screenshot `X-Cache: HIT`. |
| 8 | Console log showing POST 201 before `[REMINDER] done` | Ready (captured in `evidence/api-and-event-evidence.md`) | Optionally screenshot backend terminal during a live `POST /api/v1/appointments` request. |
| 9 | MongoDB Compass or Atlas showing saved `Appointment` document | Pending GUI capture | Open MongoDB Compass, connect to `mongodb://127.0.0.1:27017`, open `medislot` -> `Appointment` collection, and screenshot a saved document. |
| 10 | At least one actual database error response | Ready (captured in `evidence/api-and-event-evidence.md`) | Trigger `POST /api/v1/auth/register` with an invalid phone number (`123`) or duplicate email in Postman and screenshot the HTTP 400/409 JSON response. |
