# Owlrn (HSMS) — User Guide

Guide for running **Owlrn** locally and using the connected **Sprint 1** and **Sprint 2** workflows.

---

## 1. Getting Started (Running Locally)

1. Install dependencies once:
   - Backend: `cd backend && npm install`
   - Frontend: `cd frontend && npm install`
2. Configure `backend/.env` from `backend/.env.example` and run database migrations:
   - `cd backend && npm run build && npm run typeorm -- migration:run -d dist/config/data-source.js`
3. Start the backend API (`http://localhost:3000`):
   - `cd backend && node --env-file-if-exists=.env dist/main.js`
4. Start the React/Vite frontend (`http://localhost:5173`):
   - `cd frontend && npm run dev`
5. Sign in with a seeded account (synthetic demo data only — see `backend/src/scripts/seed.ts`).

---

## 2. Role Workspaces

- **Administrator:** Overview, User management, **Staff & subjects**, Students, Attendance, **Gradebook**, Reports.
- **Office Clerk:** Overview, Students (including **Transfer & promote**), Attendance, Guardians.
- **Teacher:** Overview, My classes, Students, Take attendance, Attendance history (with **Correct** & **History** timeline), **Gradebook**.
- **Student:** Overview, My attendance, **My grades**, My classes.
- **Parent / Guardian:** Overview, Child attendance, Notifications.

All date views support switching between **Ethiopian** and **Gregorian** calendars in Addis Ababa time (`EAT`).

---

## 3. Staff, Subjects, and Teaching Assignments (Sprint 2 — `#15`, `#52`)

Available to **Administrators** under **Staff & subjects** (`/staff`):

1. **Staff profiles:** Search staff, create employment profiles for existing user accounts, and update department, position, employment status, hire date, leave balance days, and reference-only salary grade/monthly values (no payroll calculations are performed). Salary reference fields are hidden from non-administrators.
2. **Subjects:** Add configurable subjects by code, name, grade level, and department without code changes. Toggle active/inactive status or remove subjects (subjects referenced by existing records are deactivated rather than deleted).
3. **Teaching assignments:** Assign a teacher to a subject, grade, section, and academic year. Changes immediately update authorization scope for attendance and gradebook access.

---

## 4. Gradebook and Mark Entry (Sprint 2 — `#16`, `#17`, `#53`)

Available to **Teachers** (assigned classes & subjects only) and **Administrators** under **Gradebook** (`/gradebook`):

1. Choose **Class**, **Subject**, and **Semester** (`1` or `2`).
2. Add weighted assessments (`quiz`, `test`, `assignment`, `midterm`, `final`, `other`) with a max mark and percentage weight. Check the total weight badge (target: `100%`).
3. Enter marks inline for each enrolled student. Marks are validated against `0..maxMark` and live totals/letter grades update immediately.
4. **Automatic local drafts:** Unsaved marks are auto-saved in `localStorage` so brief disconnects do not lose work. Click **Save marks** to persist changes and clear the local draft.
5. **Audit trail:** Click the history icon on any assessment to view immutable create/update/delete mark audit records.
6. **Publication:** Toggle **Publish results** / **Unpublish results**. Unpublished subjects remain strictly hidden from students and parents.

---

## 5. Student Grades (Sprint 2 — `#18`)

Available to **Students** under **My grades** (`/grades`):

- Header shows student name, ID, grade/section, academic year, and semester selector.
- **Published** subjects display the teacher, assessment breakdown, exact weighted total (`/100`), letter grade, and `Published` badge.
- **Unpublished** subjects display `—` and `Not yet published`.
- The summary card shows published total, average, and class rank (`Pending final results` until all subjects are published).
- Use **Download** to export a CSV summary or **Print** for a print-friendly report card.

---

## 6. Attendance Corrections & Audit History (Sprint 2 — `#19`, `#54`)

On **Attendance calendar** (`/attendance-history` or `/attendance` for oversight roles):

1. Select a class and date on the Ethiopian or Gregorian calendar.
2. Click **History** on any saved record to open its immutable audit timeline (previous status, new status, reason, actor, and timestamp in EAT).
3. Roles with `attendance:correct` (Teachers) see a **Correct** button. Choose the new status (`Present`, `Absent`, `Late`, `Excused`) and enter a **mandatory non-empty reason** before saving. Corrections update `absent_dates` consistently and append an immutable audit log entry.

---

## 7. Student Transfers & Promotions (Sprint 2 — `#20`, `#55`)

Available to **Office Clerks** and **Administrators** inside any student profile modal on **Students** (`/students`):

- Choose **Internal transfer** (destination class + section), **External transfer** (destination school), or **Promote** (new academic year + class + section), along with effective academic year and optional reason.
- Prior enrollment, attendance, and grade records are never deleted or overwritten.
- The **Enrollment history** section displays preserved enrollments and the full transfer/promotion audit log.
