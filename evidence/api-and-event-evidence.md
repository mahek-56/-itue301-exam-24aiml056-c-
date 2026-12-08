# MediSlot — Verified Backend, Build & Performance Evidence

All outputs below were captured directly from running the MediSlot codebase in this workspace against local MongoDB 8.3 (`127.0.0.1:27017`).

---

## 1. Production Build Output (Vite) — Before vs After Lazy Loading

### Before Lazy Loading (temporary static `DoctorPanel` import)

```text
> medislot-frontend@1.0.0 build
> vite build

vite v6.4.6 building for production...
transforming...
✓ 2439 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.83 kB │ gzip:   0.48 kB
dist/assets/index-CWykNFL3.css   31.27 kB │ gzip:   5.95 kB
dist/assets/index-juxrYvOt.js   874.49 kB │ gzip: 251.41 kB
✓ built in 5.86s
```

### After Lazy Loading (`React.lazy(() => import("./pages/DoctorPanel"))` + `Suspense`)

```text
> medislot-frontend@1.0.0 build
> vite build

vite v6.4.6 building for production...
transforming...
✓ 2440 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                        0.83 kB │ gzip:   0.48 kB
dist/assets/index-CWykNFL3.css        31.27 kB │ gzip:   5.95 kB
dist/assets/DoctorPanel-BNfJuNCb.js   11.30 kB │ gzip:   3.26 kB
dist/assets/index-DNgpI-iw.js        864.78 kB │ gzip: 250.45 kB
✓ built in 5.84s
```

---

## 2. Cache Performance Measurements (`GET /api/v1/doctors`)

Measured via local HTTP requests against the Express server connected to MongoDB (`medislot`):

### Client HTTP Round-Trip Measurements

| Request | MISS time (ms) | HIT time (ms) |
|---|---:|---:|
| 1 | 18.84 | 7.46 |
| 2 | 19.37 | 13.39 |
| 3 | 13.87 | 13.80 |
| **Average** | **17.36** | **11.55** |

### Server Request Logger (`requestLogger.js`) Measurements

- `X-Cache: MISS`: `8 ms`, `2 ms`, `2 ms` (Average: `4.00 ms`)
- `X-Cache: HIT`: `1 ms`, `0 ms`, `1 ms` (Average: `0.67 ms`)

---

## 3. EventEmitter Non-Blocking Console Ordering

```text
[REMINDER] start 2026-12-08T08:32:35.986Z (simulated SMS for MS-1796718755973-2854)
[POST] [/api/v1/appointments] [201] [35 ms]
[REMINDER] done 2026-12-08T08:32:37.999Z (simulated SMS sent for MS-1796718755973-2854 - Dr. Aarav Shah at 10:00)
```

Notice `[POST] [/api/v1/appointments] [201] [35 ms]` completes ~2 seconds before `[REMINDER] done`.

---

## 4. Actual API Responses (201, 409 Conflict, and 400 Mongoose ValidationError)

### HTTP 201 Created (`POST /api/v1/appointments` — Video Consultation at 80% Fee)

```json
{
  "success": true,
  "message": "Appointment booked successfully.",
  "data": {
    "_id": "6b17c0a3bf67e062a24f3aa6",
    "appointmentNo": "MS-1796718755973-2854",
    "patientId": {
      "_id": "6b17be4f04501be0c882aec5",
      "email": "patient@medislot.demo",
      "name": "Aarohi Verma",
      "phone": "9876543210"
    },
    "doctorId": {
      "_id": "6b17be4f04501be0c882aec8",
      "consultationFee": 800,
      "name": "Dr. Aarav Shah",
      "specialization": "Cardiologist"
    },
    "date": "2026-12-20T00:00:00.000Z",
    "timeSlot": "10:00",
    "visitType": "video",
    "fee": 640,
    "status": "booked",
    "createdAt": "2026-12-08T08:32:35.974Z",
    "updatedAt": "2026-12-08T08:32:35.974Z",
    "__v": 0
  }
}
```

### HTTP 409 Conflict (Double-Booked Slot)

```json
{
  "success": false,
  "message": "This time slot is already booked for the selected doctor. Please choose another slot."
}
```

### HTTP 400 Mongoose ValidationError (`POST /api/v1/auth/register` with invalid 3-digit phone)

```json
{
  "success": false,
  "message": "Phone number must be exactly 10 digits"
}
```

---

## 5. Integration Test Suite Result (`node --test tests/api.integration.test.js`)

```text
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```
