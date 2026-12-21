# Sprint 2 Checklist — Academic Grading & Staff Management

Actionable checklist generated from all **12 open GitHub issues** labeled `S2` (`#15`–`#21`, `#52`–`#56`) and aligned with [dev-rules-and-guides.md](dev-rules-and-guides.md).

---

## Current Baseline (Already in Repo)

Items below already exist partially from Sprint 1 and should be extended rather than rebuilt:

- `Subject` and `TeacherSubject` entities exist under `backend/src/modules/subjects/` (no CRUD API or UI yet — extend for `#15`).
- `AttendanceAuditLog` entity and `GET /attendance/:attendanceId/history` exist in `backend/src/modules/attendance/` (`POST /attendance` with `allowUpdate: true` logs changes, **but** `#19`'s dedicated `PATCH /attendance/:id/correct` enforcing a non-empty reason is still pending).
- `Enrollment` entity preserves `(student_id, academic_year)` uniqueness — ready for transfer/promotion history (`#20`, `#55`).
- `Role`/`Permission` RBAC, `Teachers`, `OfficeClerks`, `GuidanceCounselors`, and `SchoolAdministrators` entities exist.
- Note on API paths: current backend routes do not use an `/api/v1` global prefix (`/auth`, `/students`, `/academics`, `/attendance`, `/guardians`, `/notifications`) — align any new Sprint 2 endpoints with the existing convention (or agree on prefixing before building `#15`–`#20`).

---

## Dependency Order

```mermaid
flowchart LR
  I15["#15 Staff/Subjects/Assignments API"] --> I52["#52 Admin Staff & Assignments UI"]
  I15 --> I16["#16 Assessments & Marks API"]
  I16 --> I53["#53 Teacher Gradebook UI"]
  I16 --> I17["#17 Weighted Grades & Publish API"]
  I17 --> I18["#18 Student Grades UI"]
  I19["#19 Attendance Correction API"] --> I54["#54 Attendance Correction UI"]
  I20["#20 Transfer & Promotion API"] --> I55["#55 Clerk Transfer/Promote UI"]
  I15 & I16 & I17 & I19 & I20 --> I21["#21 Backend S2 Tests"]
  I52 & I53 & I18 & I54 & I55 --> I56["#56 Frontend S2 Tests & Docs"]
```

**Recommended build order:**
1. Parallel start: `#15` (crucial blocker), `#19`, `#20`
2. Then: `#16` + `#52` + `#54` + `#55`
3. Then: `#17` + `#53`
4. Then: `#18`
5. Close out: `#21` + `#56`

---

## Backend Checklist (6 Issues)

### 1. `#15` — Staff profile, subject, and teaching-assignment API (`crucial`, 2 reviewers)
> Epic `EP-02` · `US-04` · `FR-4`, `FR-5`, `BR17`, `BR18`, `BR20`, `BR31`, `NFR-7.1` · Depends on: `#1`, `#5`

- [x] Add/extend `Staff` (with non-payroll leave/salary reference fields), `Subject`, and `TeachingAssignment` entities with versioned TypeORM migrations (`BR20`).
- [x] Add CRUD endpoints for staff profiles, configurable subjects (add/remove without code changes, `NFR-7.1`), and teacher-to-class/subject assignments per academic period.
- [x] Ensure assigning a teacher immediately updates authorization scope for attendance and gradebook.
- [x] Keep leave/salary fields reference-only — **no payroll calculations** (`BR31`).
- [x] Enforce RBAC on staff search (`BR18`) and store UTC ISO-8601 dates / UTF-8 names.

### 2. `#16` — Assessment and mark-entry API (`crucial`, 2 reviewers)
> Epic `EP-04` · `US-07` (Part 1) · `FR-9`, `BR12` · Depends on: `#5`, `#15`

- [x] Add `Assessment` and `Mark` entities via versioned TypeORM migrations (`BR12`).
- [x] Allow teachers to create assessments only for their assigned classes/subjects (`BR02`, `BR12`).
- [x] Validate `0 <= score <= max_mark` and reject marks for students not actively enrolled in that class.
- [x] Record actor attribution (`recordedById`) on every mark write; support safe/idempotent updates.

### 3. `#17` — Weighted grade calculation, publication gating, and mark audit trail (`crucial`, 2 reviewers)
> Epic `EP-04` · `US-07` (Part 2) · `FR-10`, `BR01`, `BR11`, `NFR-6.3`, `NFR-9.7` · Depends on: `#16`

- [x] Compute weighted subject totals (out of 100), averages, and letter grades using integer/decimal arithmetic (no floating-point rounding drift) matching manual calculation in 100% of test cases (`NFR-6.3`).
- [x] Hide unpublished results strictly from Student and Parent APIs (`BR11`).
- [x] Restrict publish/unpublish actions to the responsible teacher or designated reviewer (`BR11`).
- [x] Write an immutable audit trail (user, timestamp, old value, new value) on every mark create/edit/delete for 12-month retention (`BR01`, `NFR-9.7`).

### 4. `#19` — Attendance correction API with immutable audit history (`rotation`, 2 reviewers, 1.5 SP)
> Epic `EP-03` · `FR-6`, `BR14`, `NFR-9.7` · Depends on: `#8`, `#9`

- [x] Add `PATCH /attendance/:id/correct` (or `/api/v1/...` if prefixed) requiring a **non-empty reason** (`BR14`).
- [x] Preserve `previous_status`, `new_status`, `reason`, `changed_by`, and `changed_at` in immutable `attendance_audit_logs` (`BR14`, `NFR-9.7`).
- [x] Confirm `GET /attendance/:id/history` allows Principal, delegated VP, and Unit Leader oversight within scope (currently only checks `attendance:view_summary` — verify role/assignment scope).
- [x] Verify `LATE` and `EXCUSED` corrections work cleanly with `absent_dates` and audit logs.

### 5. `#20` — Student transfer and promotion API (`sporadic`, 2 reviewers, 1.5 SP)
> Epic `EP-02` · `BR19`, `BR05` · Depends on: `#5`, `#6`

- [x] Add transfer/promotion endpoints recording effective academic year, source class, and destination class or external school (`BR19`).
- [x] Preserve all prior enrollment, attendance, and grade records intact and queryable (never overwrite historical rows, `BR19`).
- [x] Restrict endpoints to authorized Clerks and Admins (`BR19`).
- [x] Confirm batch 1,000-student rollover stays out of scope (tracked in `#36`).

### 6. `#21` — Sprint 2 backend tests (`rotation`, 1 reviewer, 1.5 SP)
> Sprint 2 QA (Backend) · `NFR-6.3` · Depends on: `#15`, `#16`, `#17`, `#19`, `#20`

- [x] Unit tests prove weighted totals, averages, and letter grades match manual calculation in 100% of cases, including rounding edge cases (`NFR-6.3`).
- [x] Integration tests verify unpublished marks never leak to students/parents, unassigned teachers cannot create assessments/enter marks, and attendance corrections require a reason and preserve prior values.
- [x] Staff assignment authorization and transfer/promotion history preservation tests pass using synthetic data only.

---

## Frontend Checklist (6 Issues)

### 7. `#52` — Admin staff, subject, and teaching-assignment UI (`crucial`, 2 reviewers)
> Epic `EP-02` · `US-04` · `FR-4`, `BR20` · Depends on: `#4`, `#15`

- [x] Build Admin screens to create/edit staff profiles (non-payroll leave/salary reference fields) and search staff within RBAC limits.
- [x] Build Subject management (add/remove subjects) and teacher-class-subject assignment forms per academic period (`US-04`).
- [x] Confirm newly assigned classes appear immediately on the teacher's class/roster/attendance views.
- [x] Wire into Owlrn sidebar navigation and verify desktop + mobile layouts.

### 8. `#53` — Teacher gradebook UI with draft retention (`crucial`, 2 reviewers)
> Epic `EP-04` · `US-07` (Part 1) · `FR-9`, `BR12`, `NFR-8.6` · Depends on: `#4`, `#16`

- [x] Show only the teacher's assigned classes/subjects and actively enrolled students (`BR12`).
- [x] Support creating/configuring weighted assessments (quiz, test, exam, max mark, weight).
- [x] Validate mark bounds (`0` to `max_mark`) inline with clear error messages.
- [x] Auto-save unsent mark drafts locally so brief connection drops don't lose work and teachers can submit within 10 minutes of reconnecting (`NFR-8.6`).
- [x] Responsive table/card layout for phones.

### 9. `#18` — Student published semester grades UI (`important`, 2 reviewers, 3 SP)
> Epic `EP-04` · `US-08` · `FR-11`, `BR02`, `BR11` · Depends on: `#4`, `#17` · Ref: `docs/Group_5_SRS.pdf` Figure 3.5

- [x] Show student header (name, ID, grade & section, academic year, semester selector).
- [x] Published subjects show teacher, component marks, total/100, letter grade, and text status `Published`; unreleased subjects show `—` and `Not yet published` (`BR11`).
- [x] Summary panel shows published total, average, and class rank (`Pending final results` until all subjects are finalized).
- [x] Working Download and Print actions; confirm a student cannot access another student's grades (`BR02`).
- [x] Show status as text labels (not color alone) and stay within the `<= 1 MB` page budget.

### 10. `#54` — Attendance correction UI and audit timeline (`rotation`, 2 reviewers, 1.5 SP)
> Epic `EP-03` · `FR-6`, `BR14` · Depends on: `#10`, `#19`

- [x] Add a **Correct** action on saved attendance entries prompting for new status (`Present` / `Absent` / `Late` / `Excused`) and a **required reason** (`BR14`).
- [x] Render correction timeline with original status, new status, reason, editor, and Ethiopian/Gregorian timestamp respecting the calendar toggle (local EAT time).
- [x] Hide/disable correction action for roles without `attendance:correct`.

### 11. `#55` — Clerk transfer and promotion UI (`sporadic`, 2 reviewers, 1.5 SP)
> Epic `EP-02` · `BR19` · Depends on: `#6`, `#20`

- [x] Add **Transfer** and **Promote** actions on Student Management / student profile modal capturing effective academic year and destination class or external school (`BR19`).
- [x] Display read-only historical enrollments cleanly on the student profile with Ethiopian academic year labels.

### 12. `#56` — Sprint 2 frontend tests and user guide updates (`rotation`, 1 reviewer, 1.5 SP)
> Sprint 2 QA & Docs (Frontend) · `NFR-3.3.2` · Depends on: `#18`, `#52`, `#53`, `#54`, `#55`

- [x] Vitest UI tests cover Student Grades (`Not yet published` mask, print/download), Teacher Gradebook draft retention (`NFR-8.6`), Staff Assignment forms, and Attendance Correction modal.
- [x] Verify desktop and mobile layouts cleanly, including Ethiopian calendar dates and text-only status clarity.
- [x] Update [USER_GUIDE.md](USER_GUIDE.md) for Staff Assignment, Mark Entry, Student Grades, and Attendance Corrections (`NFR-3.3.2`).

---

## Sprint 2 Definition of Done & Guardrails

- [ ] **Branching & PRs:** Feature branches from `main`, Conventional Commit PR titles, linked `Closes #<issue>`, **2 teammate approvals** on all PRs touching staff, grades, enrollments, or attendance (`#15`–`#20`, `#52`–`#55`); 1 reviewer for `#21` and `#56`.
- [ ] **Security & privacy:** Synthetic data only in seeds, tests, and screenshots; authorization enforced server-side on every endpoint (`401`/`403` + ownership/class assignment scope); no real secrets committed.
- [ ] **Exact arithmetic & audit:** Decimal/integer math for weighted grades (`NFR-6.3`), zero unpublished grade leakage (`BR11`), required reason + immutable audit trail for attendance/mark edits (`BR14`, `NFR-9.7`).
- [ ] **Offline & localization:** Draft retention for mark entry (`NFR-8.6`), UTC storage with Ethiopian/Gregorian toggle in UI, `<= 1 MB` page budget on slow mobile data.
- [ ] **Checks passing before merge:**
  - Backend: `cd backend && npm run lint && npm run build && npm test && npm run test:e2e`
  - Frontend: `cd frontend && npm run build && npm test`
  - Database migrations tested `up` and `down` cleanly.
