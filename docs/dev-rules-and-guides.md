# HSMS Developer Rules & Team Guide

Welcome to the **High School Management System (HSMS)** repository!  
This guide is our single playbook for writing code, using Git & GitHub, reviewing each other's work, and keeping student data safe.

> **New to coding or working in a team?** That's completely normal—this guide is written so you can follow it step by step without guessing. Keep it open while you work, and **ask questions early**: asking on day one saves an hour; guessing for three days costs a sprint.

---

## Table of Contents

1. [Our Team & Golden Principles](#1-our-team--golden-principles)
2. [Day-One Local Setup](#2-day-one-local-setup)
3. [How We Pick Work (Sprints & FIFA Roles)](#3-how-we-pick-work-sprints--fifa-roles)
4. [Git & Branching Step-by-Step](#4-git--branching-step-by-step)
5. [Commit Messages & Pull Requests](#5-commit-messages--pull-requests)
6. [Code Review: How We Help Each Other](#6-code-review-how-we-help-each-other)
7. [Coding Rules for `backend/` and `frontend/`](#7-coding-rules-for-backend-and-frontend)
8. [Protecting Student Data & Secrets (Non-Negotiable)](#8-protecting-student-data--secrets-non-negotiable)
9. [Ethiopian School & Field Constraints](#9-ethiopian-school--field-constraints)
10. [Testing & Definition of Done](#10-testing--definition-of-done)
11. [Quick Troubleshooting & Emergency Playbook](#11-quick-troubleshooting--emergency-playbook)

---

## 1. Our Team & Golden Principles

### Who Does What
- **Product Owner (`Eyuel`):** Prioritizes backlog items, clarifies school requirements, and verifies finished features at Sprint Review.
- **Scrum Master (`Bisrat`):** Facilitates sprint planning/check-ins and helps clear technical or team blockers.
- **Dev Team (`Azariel`, `Bemnet`, `Biniyam`, `Hassen` + PO/SM):** Everyone builds, tests, documents, and reviews code together. No one works in isolation without peer review.

### Five Principles We Live By
1. **Small, reviewed changes beat big heroics.** A 150-line Pull Request (PR) gets reviewed in 20 minutes. A 1,500-line PR sits unreviewed for days and hides bugs.
2. **Every line in `main` is read by at least one teammate.** Code review is how we catch bugs early and learn from each other—never an attack on you.
3. **We protect minor students' data.** Treat every student, parent, and teacher record as confidential. Never use real student info in code, tests, tickets, or screenshots.
4. **The school's phones and internet are the real test.** A feature that only works on a fast laptop with broadband isn't finished if it breaks on an Android phone over slow mobile data.
5. **Never stay stuck silently.** If you are blocked for more than half a day, post in the team chat so someone can pair with you.

---

## 2. Day-One Local Setup

Do these steps once before writing your first line of code:

### 1. Configure Git on Your Computer
```bash
git config --global user.name "Your Full Name"
git config --global user.email "your-github-email@example.com"
git config --global pull.rebase true
git config --global init.defaultBranch main
```

### 2. Clone & Explore the Repository Layout
```text
high-school-management-system/
├── backend/        # Node.js + TypeScript server (src/config, core, modules, utils, tests)
├── frontend/       # Web client application (src/config, core, modules, utils, public, tests)
├── docs/           # Project Proposal, SRS, Agile Product Spec & diagrams
├── scripts/        # Setup, seed, backup, and utility scripts
├── README.md
└── dev-rules-and-guides.md
```

### 3. Install Dependencies & Check `.env`
- Check `backend/.env` (and any `.env.example` files as we add them). **Never commit real passwords or keys.**
- Install packages inside `backend/` and `frontend/` (using `npm install` once dependencies are added) and verify the app runs locally before making changes.
- Turn on **format on save** in VS Code (or your editor) so you never have to argue about spacing or indentation.

---

## 3. How We Pick Work (Sprints & FIFA Roles)

All tasks live in **GitHub Issues** (`#1`–`#43`). Before writing code:

1. **Pick from the active Sprint first (`S1` -> `S2` -> `S3` -> `S4` -> `S5`).**
2. **Prioritize by FIFA squad role label:**
   - `crucial` — Core foundation / security / MVP blockers. Tackle these first.
   - `important` — High-priority everyday school workflows.
   - `rotation` — Supporting features, automated tests, and documentation.
   - `sporadic` — Secondary workflows (great once `crucial`/`important` items are moving).
   - `prospect` — Later-phase / stretch items (do **not** let these delay MVP!).
3. **One ticket = one deliverable.** If an issue has multiple big pieces, agree with your teammates before starting or split it cleanly.
4. **Assign yourself on GitHub** (or comment `"Working on this"`) so two people don't accidentally build the same feature.
5. **Update status when things change**, not only right before a deadline.

> **Out of Scope Reminder:** Do **not** build fee collection/payments, payroll calculations, bus/transport routing, library lending, pre-enrollment admissions, or full offline sync—our SRS and Proposal explicitly exclude them.

---

## 4. Git & Branching Step-by-Step

We use **Trunk-Based Development**. That just means:
- **`main` is sacred.** It should always run without crashing. **Never push directly to `main`.**
- All work happens on a **short-lived branch** created from `main` (aim to finish and merge within **1–3 days**, max 5 days).

### Branch Naming Rule
```text
<type>/<issue-number>-<short-description>
```
Examples:
- `feat/3-login-logout-endpoints`
- `feat/9-teacher-attendance-ui`
- `fix/17-weighted-grade-rounding`
- `docs/14-sprint1-user-guide`
- `test/13-auth-integration-tests`

### Your Daily Git Workflow (Copy & Paste)

**Step 1: Start from an up-to-date `main`**
```bash
git checkout main
git pull origin main
```

**Step 2: Create your feature branch**
```bash
git checkout -b feat/3-login-logout-endpoints
```

**Step 3: Work in small steps & save often**
```bash
git status
git add .
git commit -m "feat(backend): add login and logout endpoints"
```

**Step 4: Keep your branch updated with `main` (do this daily!)**
If teammates merged changes while you were working, pull them cleanly using **rebase** (this puts your commits cleanly on top of the latest `main`):
```bash
git fetch origin
git rebase origin/main
```
> **Got a merge conflict?** Don't panic, and **never blindly delete someone else's code**. Ask in the team chat and resolve it together with the person who touched that file.

**Step 5: Push your branch & open a Pull Request (PR) on GitHub**
```bash
git push -u origin feat/3-login-logout-endpoints
```
*(If you rebased after pushing earlier, push with `git push --force-with-lease` — never plain `--force`.)*

**Step 6: After PR approval, Squash & Merge**
- On GitHub, click **Squash and merge** (so `main` keeps one clean commit per PR) and **delete the branch** afterward.

---

## 5. Commit Messages & Pull Requests

### Conventional Commit Format
Write commit messages and PR titles in this format:
```text
<type>(<scope>): <short lowercase description without a period>
```

| Type | When to use it | Example |
| --- | --- | --- |
| `feat` | Adding a new feature | `feat(backend): add student search endpoint` |
| `fix` | Fixing a bug | `fix(frontend): prevent duplicate attendance submit` |
| `docs` | Updating documentation or guides | `docs(docs): update login guide for teachers` |
| `test` | Adding or fixing tests | `test(backend): add rbac permission tests` |
| `refactor` | Cleaning up code without changing behavior | `refactor(backend): extract grade calculation helper` |
| `style` | Formatting only (whitespace, quotes) | `style(frontend): format attendance table` |
| `chore` | Setup, config, dependencies | `chore(deps): add express and zod to backend` |

**Valid scopes for HSMS:** `backend`, `frontend`, `docs`, `scripts`, `ci`, `deps`, or a module name like `auth`, `students`, `attendance`, `grades`.

**Avoid bad messages like:** `update code`, `fixed bug`, `asdf`, `WIP`, `final changes v2`. (Small `WIP` commits inside your own branch are okay while working, because **Squash and merge** turns the PR title into the final `main` commit!)

### Pull Request Rules
1. **PR Title = Conventional Commit** (since squash-merge uses the PR title on `main`).
2. **Keep PRs small** (aim for under ~400 changed lines). Don't mix big formatting cleanups with feature logic.
3. **Always fill in the PR description:**
   - **What changed & why** (2–3 sentences)
   - **Linked issue:** `Closes #3` (this auto-closes the GitHub issue on merge!)
   - **How to test:** exact steps a teammate can run to verify it works
   - **Screenshots / screen recording:** required for any `frontend/` UI change (showing desktop + mobile)
4. **Open a Draft PR early** if you aren't sure about your approach and want early feedback.

---

## 6. Code Review: How We Help Each Other

### How Many Approvals Are Needed?
- **1 teammate approval:** Normal features, UI pages, bug fixes, tests, refactoring, documentation.
- **2 teammate approvals:** Database schemas/migrations, login/auth/RBAC changes, anything touching student grades, attendance, disciplinary records, or backup/deployment scripts.

Reviewers should aim to respond within **1 working day** (or let the author know in the PR if they are busy so someone else can review).

### Use Friendly Comment Prefixes
When reviewing a teammate's PR, start each comment with one of these labels so the author knows what's mandatory vs. optional:
- **`blocker:`** Must be fixed before merging (bug, security gap, missing permission check, broken requirement).
- **`suggestion:`** A better idea worth considering; the author decides.
- **`nit:`** Tiny cosmetic detail (naming/typos); never blocks merging.
- **`question:`** Need clarification to understand how something works.
- **`praise:`** Call out good work! Encouragement builds the team.

Example:
> `blocker:` This endpoint checks if the user is logged in, but doesn't check if the teacher is assigned to this class. Anyone logged in as a teacher could mark another teacher's class.  
> `praise:` The bulk "Mark All Present" button makes taking attendance super fast!

### Rules for Authors & Reviewers
- **Authors:** Reply to every comment (even `"Fixed in latest commit"`). Push new fix commits during review instead of force-pushing so reviewers can see what changed.
- **Reviewers:** Always explain *why* something needs changing (or suggest how to fix it). Approve when it is **good enough and safe**, not only when it's "perfect."

---

## 7. Coding Rules for `backend/` and `frontend/`

### Universal Code Style
- **Clear names:** Name variables and functions for what they hold (`enrolledStudents`, `calculateWeightedAverage`), never `data2`, `temp`, or `arr`.
- **One job per function:** If a function grows past ~30–40 lines or needs section comments to explain parts of it, split it into smaller helper functions.
- **No magic numbers:** Use named constants (`MAX_FAILED_LOGINS = 5`, `SESSION_TIMEOUT_MINUTES = 15`), not unexplained numbers scattered in code.
- **Comments explain *why*, not *what*:**
  ```ts
  // Bad: increment failedAttempts by 1
  // Good: Lock account for 15 minutes after 5 failed attempts per SRS NFR-9.3
  ```
- **No dead code or stray debug logs:** Remove unused variables, commented-out blocks, and `console.log` statements before requesting review (Git remembers old code if we ever need it).
- **Consistent project structure:** Put business logic inside `modules/` or `core/` services—keep route handlers/controllers thin (validate input -> call service -> return response).

### TypeScript (`backend/`) Rules
- Keep TypeScript `strict` mode on; avoid `any` (if truly unavoidable, add a short comment explaining why).
- Validate every incoming request body/param/query at the API boundary (never trust data sent from the browser).
- Return consistent JSON error responses with clear, **non-technical** messages to users (never leak stack traces or SQL errors in API responses, per SRS NFR-3.3.5-2).
- **Always use parameterized queries / ORM methods** for the database—never build SQL queries with string concatenation (`"SELECT ... " + userInput`).

### Database & Schema Rules
- Use consistent naming (`snake_case` for SQL tables/columns, plural table names like `students`, `attendance_records`, with explicit primary keys, foreign keys, `created_at`, and `updated_at`).
- Every schema change must be tracked as a migration or versioned SQL script in the repo—never edit a shared database manually without committing the change.
- **Keep audit trails:** Score and attendance creations/edits/deletions must record **who**, **what changed**, **when**, and (for attendance corrections) **why** (SRS `BR14`, `NFR-9.7`).

### Frontend (`frontend/`) Rules
- Follow the shared HSMS UI conventions (SRS Section 3.4.4):
  - Consistent header bar (school name, user name & role, Log out) + left-hand role-based menu + page title.
  - Primary actions = filled buttons; secondary actions (`Cancel`, `Print`, `Download`) = outlined buttons.
  - Read-only prefilled fields = greyed out.
  - Status always shown as a text label (`Published`, `Pending`, `In Progress`, `Completed`, `Conflict`), never color alone.
- Keep components focused and readable; check desktop **and** mobile screen sizes before opening a PR.

---

## 8. Protecting Student Data & Secrets (Non-Negotiable)

HSMS handles personal information for **minors** (students), parents, and school staff. Under our SRS Ethical Considerations and Ethiopia's Personal Data Protection Proclamation (No. 1321/2024):

1. **NEVER commit secrets or real `.env` files.**
   - `.env` is in `.gitignore`. Keep a `.env.example` with dummy placeholder values (e.g., `DB_PASSWORD=change_me`) so teammates know what variables they need.
   - Never send database passwords, JWT secrets, or API keys in Discord/Telegram/WhatsApp/GitHub comments.
   - **Accidentally committed a secret?** Tell the team lead/Scrum Master immediately and rotate/change the password/key right away. Deleting the commit later does not undo an exposed key.
2. **NEVER use real student, parent, or teacher records during development or testing.**
   - Use realistic **synthetic sample data** (fake Ethiopian names, sample IDs like `HS/2019/0412`, test `+251` numbers) in seed scripts, tests, issues, and PR screenshots.
3. **Check authorization on every API endpoint, not just by hiding UI buttons!**
   - Hiding a menu link in `frontend/` is NOT security. Every `backend/` endpoint must verify:
     - *Is the user logged in?* (`401` if not)
     - *Does their role allow this action?* (`403` if not)
     - *Do they own or have assignment to THIS specific record?* (e.g., a Student sees only their own grades; a Parent sees only their *verified* children; a Teacher marks attendance only for their *assigned* classes—SRS `BR02`).
4. **Never log personal data or put it in URLs.**
   - Log internal IDs (`student_id: 42`), never student names, phone numbers, or passwords.
   - Never pass passwords or personal details in URL query strings.
5. **Security baseline from SRS `3.3.9`:**
   - Passwords >= 8 chars with letters + numbers, stored only as secure one-way hashes.
   - Lock account for 15 minutes after 5 failed logins; auto-logout after 15 minutes of inactivity.

---

## 9. Ethiopian School & Field Constraints

Keep these real-world constraints in mind on every feature (from SRS `3.3.8`, `3.4.4.3`, and the handbook):

1. **Ethiopian Calendar & Local Time (`EAT`, UTC+3):**
   - **Rule:** Always store dates/timestamps in the database in **UTC ISO-8601** (Gregorian).
   - Convert to the **Ethiopian calendar** and **Ethiopian local time** only in the UI/presentation layer using **one shared conversion utility**—never write ad-hoc date math in components (remember the 13th month, Pagume!).
2. **Phone Numbers:**
   - Both `09...` (Ethio Telecom) and `07...` (Safaricom Ethiopia) are valid. Accept local `09`/`07` and `+251` formats and normalize them consistently.
3. **Names:**
   - Ethiopian names use Given Name + Father's Name (and Grandfather's Name)—never require a Western "last name" assumption or use a person's name as a unique key. Support both Latin and Ethiopic/Amharic text cleanly (UTF-8 end-to-end).
4. **Slow Mobile Data & Brief Connection Drops:**
   - Keep pages lightweight (**<= 1 MB**, load within 5s on 1 Mbps mobile, SRS `NFR-8.4`). Paginate lists rather than returning 1,000 rows at once.
   - For attendance and mark-entry forms, temporarily save unsent form state in browser storage so if a teacher's Wi-Fi/data drops, they don't have to retype 40 students' entries (`NFR-8.6`).

---

## 10. Testing & Definition of Done

### What Needs Automated Tests?
You don't need 100% test coverage on boilerplate, **but you MUST test the risky parts**:
- **Auth & RBAC:** Proving unauthorized roles (and wrong students/parents/teachers) get `401`/`403` blocked.
- **Business calculations & rules:** Weighted grade calculations (must match manual calculation 100%!), duplicate attendance prevention, timetable conflict detection.
- **Validation & error paths:** Invalid marks (e.g., `-5` or `105/100`), missing required fields, deactivated accounts.
- **Bug fixes:** Write a test that reproduces the bug (fails before fix, passes after fix).

### Before You Open a PR — Quick Checklist ("Definition of Done")
- [ ] All Acceptance Criteria on the linked GitHub issue are met.
- [ ] `backend` builds/typechecks (`npm run build` / `tsc`) and all tests pass.
- [ ] Tested manually in the browser on **desktop and mobile screen widths** (using sample data only).
- [ ] No hardcoded secrets, no real student data, no leftover `console.log`s or commented-out code.
- [ ] Authorization checked on the backend for the specific resource (`student_id`, `class_id`, verified child).
- [ ] Relevant docs or `.env.example` updated if you added new config or endpoints.
- [ ] PR title follows Conventional Commits, links `Closes #<issue>`, and includes screenshots for UI work.

---

## 11. Quick Troubleshooting & Emergency Playbook

| Situation | What to Do |
| --- | --- |
| **Stuck on a bug for > 3–4 hours** | Post what you tried + the exact error in the team chat and ask to pair with a teammate. |
| **Accidentally committed to `main` locally** | Don't push! Run `git checkout -b feat/<num>-my-work`, then reset local `main` to `origin/main` (`git checkout main && git reset --hard origin/main`). |
| **Accidentally pushed a password or `.env` to GitHub** | Tell `Bisrat` (Scrum Master) / `Eyuel` (PO) **immediately** and change/rotate the password or secret key right away. |
| **Someone else's code broke `main`** | Post in the team chat with the error, tag the PR author, and either submit a small `fix(...)` PR or revert the breaking commit—don't silently work around it. |
| **Unsure if a feature is in scope** | Check [Group_5_SRS.pdf](docs/Group_5_SRS.pdf) Section 1.2 / 3.4.2.6 or ask `Eyuel` (PO) before building it. |
