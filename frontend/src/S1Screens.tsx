import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ApiError,
  academicsApi,
  attendanceApi,
  authApi,
  formatPersonName,
  formatStatusLabel,
  guardiansApi,
  initialsFor,
  notificationsApi,
  studentsApi,
  subjectsApi,
  toBackendStatus,
  useDebouncedValue,
  type AttendanceAuditRecord,
  type AttendanceRecord,
  type AttendanceStatus,
  type AttendanceSummary,
  type AuthUser,
  type BackendRole,
  type EnrollmentHistoryResponse,
  type GuardianLink,
  type NotificationRecord,
  type Role,
  type RosterEntry,
  type SchoolClass,
  type StudentRecord,
  type SubjectRecord,
} from "./api";
import {
  formatDate,
  formatMonthHeading,
  formatWeekday,
  getMonthCalendar,
  isoDate,
  localIsoDateKey,
  shiftCalendarMonth,
  todayInAddis,
  type CalendarSystem,
} from "./utils/calendar";

type Role = "Administrator" | "Office Clerk" | "Teacher" | "Student" | "Parent";
type StudentRecord = {
  id: string;
  name: string;
  grade: string;
  section: string;
  guardian: string;
  status: string;
  dateOfBirth?: string;
  phone?: string;
};

export function LandingPage({ onLogin, onSignUp }: { onLogin: () => void; onSignUp: () => void }) {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <a className="owler-brand" href="/" aria-label="Owlrn home">
          <span className="owler-mark"><GraduationCap size={19} /></span>
          <span>Owlrn</span>
        </a>
        <nav aria-label="Public navigation">
          <a href="#platform">Platform</a>
          <a href="#for-schools">For schools</a>
        </nav>
        <div className="landing-actions">
          <button className="landing-signin" onClick={onLogin}>Sign in</button>
          <button className="landing-cta" onClick={onSignUp}>Get started <ArrowRight size={15} /></button>
        </div>
      </header>
      <section className="landing-hero" id="platform">
        <img className="landing-photo" src="/owler-classroom.jpg" alt="Students learning together in a classroom" />
        <div className="landing-shade" />
        <div className="landing-copy">
          <span className="landing-kicker"><i /> SCHOOL, IN BETTER RHYTHM</span>
          <h1>Owlrn</h1>
          <p>One clear place for the people, learning, and everyday work that make a school.</p>
          <div className="landing-hero-actions">
            <button className="landing-cta landing-cta-light" onClick={onLogin}>Open your workspace <ArrowRight size={16} /></button>
            <button className="landing-text-link" onClick={onSignUp}>Need an account?</button>
          </div>
          <div className="landing-proof">
            <span><Check size={14} /> Role-aware workspace</span>
            <span><Check size={14} /> Local calendar support</span>
            <span><Check size={14} /> Designed for school teams</span>
          </div>
        </div>
        <div className="landing-caption">A school is more than its records. It is the people behind them.</div>
      </section>
      <section className="landing-below" id="for-schools">
        <div><p className="eyebrow">ONE SHARED VIEW</p><h2>Less chasing. More teaching.</h2></div>
        <p>Owlrn brings school administration, class routines, and family updates into a calmer daily workspace. Each role sees the tools and information relevant to them.</p>
      </section>
    </main>
  );
}

const syntheticStudents: StudentRecord[] = [
  { id: "HS/2019/0412", name: "Mekdes Alemayehu", grade: "Grade 9", section: "A", guardian: "Selam Alemayehu", status: "Active" },
  { id: "HS/2019/0187", name: "Nahom Tesfaye", grade: "Grade 9", section: "B", guardian: "Hanna Tesfaye", status: "Active" },
  { id: "HS/2019/0633", name: "Liya Bekele", grade: "Grade 10", section: "A", guardian: "Biruk Bekele", status: "Active" },
  { id: "HS/2019/0276", name: "Samuel Girma", grade: "Grade 8", section: "C", guardian: "Rahel Girma", status: "Review" },
];

const studentStorageKey = "hsms-demo-students";

function isStudentRecord(value: unknown): value is StudentRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return ["id", "name", "grade", "section", "guardian", "status"].every((key) => typeof record[key] === "string")
    && (record.dateOfBirth === undefined || typeof record.dateOfBirth === "string")
    && (record.phone === undefined || typeof record.phone === "string");
}

function loadDemoStudents(): StudentRecord[] {
  const stored = window.localStorage.getItem(studentStorageKey);
  if (stored === null) return syntheticStudents;

  try {
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.every(isStudentRecord)) return parsed;
    console.error("Saved demo students have an invalid format; using the sample student records.");
  } catch (error) {
    console.error("Could not read saved demo students; using the sample student records.", error);
  }
  return syntheticStudents;
}

const syntheticUsers = [
  { name: "Biniyam Kebede", username: "b.kebede", role: "Administrator", status: "Active" },
  { name: "Hassen Ahmed", username: "h.ahmed", role: "Office Clerk", status: "Active" },
  { name: "Eyuel Tadesse", username: "e.tadesse", role: "Teacher", status: "Active" },
  { name: "Sara Lemma", username: "s.lemma", role: "Student", status: "Inactive" },
];

export function LoginScreen({ onLogin }: { onLogin: (role: Role) => void }) {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("Administrator");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError("Enter your username and password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const response = await authApi.login(cleanUsername, password);
      await onLogin(response.user);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Invalid username or password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="login-brand-mark"><GraduationCap size={26} /></div>
        <strong>Owlrn</strong>
        <span>School, in better rhythm.</span>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <p className="eyebrow">SECURE SCHOOL WORKSPACE</p>
        <h1 id="login-title">Welcome back.</h1>
        <p className="login-intro">Sign in with your school account to continue.</p>
        {expired && (
          <div className="info-note" role="status" style={{ marginBottom: 12 }}>
            Your session expired. Please sign in again.
          </div>
        )}
        <form onSubmit={submit} noValidate>
          <label>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              placeholder="e.g. dawit.bekele"
            />
          </label>
          <div className="password-group">
            <label htmlFor="login-password">Password</label>
            <span className="password-field">
              <input
                id="login-password"
                type={passwordVisible ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={passwordVisible ? "Hide password" : "Show password"}
                aria-pressed={passwordVisible}
                onClick={() => setPasswordVisible(!passwordVisible)}
              >
                {passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button" type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="login-footer"><ShieldCheck size={14} /> Role and access are assigned by your school</div>
        <p className="auth-switch">Need an account? <a href="/signup">How access works</a></p>
      </section>
    </main>
  );
}

export function SignUpScreen() {
  return (
    <main className="login-page signup-page">
      <section className="login-brand">
        <div className="login-brand-mark"><GraduationCap size={26} /></div>
        <strong>Owlrn</strong>
        <span>School, in better rhythm.</span>
      </section>
      <section className="login-card" aria-labelledby="signup-title">
        <p className="eyebrow">SCHOOL ACCOUNT ACCESS</p>
        <h1 id="signup-title">Accounts are school-issued.</h1>
        <p className="login-intro">
          To protect student data, self sign-up is disabled. Ask your school administrator or office clerk to create an account and assign your role.
        </p>
        <div className="info-note">
          Once your account is created, return to the sign-in screen and log in with your assigned username and password.
        </div>
        <p className="auth-switch" style={{ marginTop: 18 }}>
          Already have an account? <a href="/login">Sign in</a>
        </p>
      </section>
    </main>
  );
}

export function ProfileScreen({
  user,
  role,
  onUpdated,
  onUnauthorized,
}: {
  user: AuthUser;
  role: Role;
  onUpdated: (user: AuthUser) => void;
  onUnauthorized: () => void;
}) {
  const canEdit = Boolean(user.permissions?.includes("users:update"));
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [fathersName, setFathersName] = useState(user.fathersName ?? "");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setFirstName(user.firstName ?? "");
    setFathersName(user.fathersName ?? "");
  }, [user.firstName, user.fathersName]);

  const fullName = [firstName, fathersName, user.grandFathersname].filter(Boolean).join(" ") || user.username || "Your profile";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setError("");
    setStatusMessage("");
    try {
      const updated = await authApi.updateUser(user.id, {
        firstName: firstName.trim(),
        fathersName: fathersName.trim(),
      });
      onUpdated(updated);
      setStatusMessage("Profile updated.");
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not update profile.");
      if (msg) setError(msg);
    } finally {
      setSaving(false);
    }
  }
  return <div className="modal-scrim" role="presentation"><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="user-modal-title"><div className="modal-heading"><div><p className="eyebrow">ACCOUNT</p><h2 id="user-modal-title">{user.name ? "Edit user" : "Create user"}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>{saved ? <div className="success-state"><span><Check size={20} /></span><strong>User saved</strong><p>Changes are ready for the backend account service.</p><button className="primary-button compact" onClick={onClose}>Done</button></div> : <form className="modal-form" onSubmit={submit}><label>Full name<input defaultValue={user.name} required /></label><label>Username<input defaultValue={user.username} required /></label><label>Role<select defaultValue={user.role}><option>Administrator</option><option>Office Clerk</option><option>Teacher</option><option>Student</option><option>Parent</option></select></label><label>Password<input type="password" minLength={8} defaultValue="" placeholder="At least 8 characters" /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button compact">Save user</button></div></form>}</section></div>;
}

export function StudentScreen({ role, calendarSystem }: { role: Role; calendarSystem: CalendarSystem }) {
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState("All grades");
  const [students, setStudents] = useState<StudentRecord[]>(loadDemoStudents);
  const [selected, setSelected] = useState<StudentRecord | null>(null);
  useEffect(() => {
    window.localStorage.setItem(studentStorageKey, JSON.stringify(students));
  }, [students]);
  const filteredStudents = useMemo(() => students.filter((student) => `${student.name} ${student.id}`.toLowerCase().includes(query.toLowerCase()) && (grade === "All grades" || student.grade === grade)), [students, query, grade]);
  const canRegister = role === "Administrator" || role === "Office Clerk";

  return (
    <FeaturePage title="Students" description="Search permitted records and manage class placement.">
      <div className="feature-toolbar"><label className="feature-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or student ID" /></label><label className="filter-select"><span>Grade</span><select value={grade} onChange={(event) => setGrade(event.target.value)}><option>All grades</option><option>Grade 8</option><option>Grade 9</option><option>Grade 10</option></select></label>{canRegister && <button className="primary-button compact" onClick={() => setSelected({ id: "", name: "", grade: "Grade 9", section: "A", guardian: "", status: "Active" })}><Plus size={15} /> Register student</button>}</div>
      <div className="student-grid">{filteredStudents.map((student) => <article className="student-card panel" key={student.id}><div className="student-avatar">{student.name.split(" ").map((part) => part[0]).join("")}</div><div className="student-copy"><strong>{student.name}</strong><span>{student.id}</span><small>{student.grade} · Section {student.section}</small></div><button className="table-action" aria-label={`View ${student.name}`} onClick={() => setSelected(student)}><ChevronDown size={16} /></button></article>)}</div>
      {filteredStudents.length === 0 && <p className="empty-results">No students match those filters.</p>}
      {selected && <StudentModal student={selected} canEdit={canRegister} calendarSystem={calendarSystem} existingIds={students.map(({ id }) => id)} onSave={(updated) => setStudents((current) => current.some(({ id }) => id === updated.id) ? current.map((item) => item.id === updated.id ? updated : item) : [...current, updated])} onClose={() => setSelected(null)} />}
    </FeaturePage>
  );
}

function StudentModal({ student, canEdit, calendarSystem, existingIds, onSave, onClose }: { student: StudentRecord; canEdit: boolean; calendarSystem: CalendarSystem; existingIds: string[]; onSave: (student: StudentRecord) => void; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const isNew = !student.id;
  const [form, setForm] = useState(() => ({
    id: student.id,
    name: student.name,
    grade: student.grade,
    section: student.section,
    guardian: student.guardian,
    dateOfBirth: student.dateOfBirth ?? "",
    phone: student.phone ?? "",
  }));
  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }
  return (
    <div className="modal-scrim">
      <section className="modal-card student-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title">
        <div className="modal-heading"><div><p className="eyebrow">STUDENT PROFILE</p><h2 id="student-modal-title">{isNew ? "Register student" : student.name}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        {saved ? <div className="success-state"><span><Check size={20} /></span><strong>Student saved</strong><p>This sample student is saved in this browser for the demo.</p><button className="primary-button compact" onClick={onClose}>Done</button></div> : (
          <form className="modal-form" onSubmit={(event) => {
            event.preventDefault();
            const id = form.id.trim();
            if (isNew && existingIds.includes(id)) {
              setError("A student with this ID already exists.");
              return;
            }
            onSave({ ...form, id, name: form.name.trim(), guardian: form.guardian.trim(), status: student.status || "Active" });
            setSaved(true);
          }}>
            <div className="form-grid">
              <label>Full name<input value={form.name} onChange={(event) => updateField("name", event.target.value)} required /></label>
              <label>Student ID<input value={form.id} onChange={(event) => updateField("id", event.target.value)} placeholder="HS/YYYY/####" required /></label>
              <label>Grade<select value={form.grade} onChange={(event) => updateField("grade", event.target.value)}><option>Grade 8</option><option>Grade 9</option><option>Grade 10</option></select></label>
              <label>Section<select value={form.section} onChange={(event) => updateField("section", event.target.value)}><option>A</option><option>B</option><option>C</option></select></label>
              <label>Guardian<input value={form.guardian} onChange={(event) => updateField("guardian", event.target.value)} /></label>
              <label>Date of birth (Gregorian)<input type="date" value={form.dateOfBirth} onChange={(event) => updateField("dateOfBirth", event.target.value)} /><small className="field-help">Stored as Gregorian; other dates display in {calendarSystem}.</small></label>
              <label>Phone<input type="tel" value={form.phone} onChange={(event) => updateField("phone", event.target.value)} pattern="^(\\+251|09|07)[0-9 +()-]+$" /></label>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            {canEdit ? <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button compact">Save student</button></div> : <div className="read-only-note">This profile is read-only for the current role.</div>}
          </form>
        )}
      </div>
      {users.length > PAGE_SIZE && (
        <div className="pager-bar">
          <span>Showing {start}–{end} of {users.length}</span>
          <div className="pager-actions">
            <button type="button" className="secondary-button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span>Page {safePage} of {maxPage}</span>
            <button type="button" className="secondary-button" disabled={safePage >= maxPage} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      )}
      {editing && (
        <UserModal
          user={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setReloadTick((t) => t + 1);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
    </FeaturePage>
  );
}

const BACKEND_ROLES: BackendRole[] = [
  "school administrator",
  "office clerk",
  "guidance counselor",
  "teacher",
  "student",
  "class representative",
  "guardian",
];

function UserModal({
  user,
  onClose,
  onSaved,
  onUnauthorized,
}: {
  user: AuthUser | null;
  onClose: () => void;
  onSaved: () => void;
  onUnauthorized: () => void;
}) {
  const isNew = !user;
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [fathersName, setFathersName] = useState(user?.fathersName ?? "");
  const [grandFathersname, setGrandFathersname] = useState(user?.grandFathersname ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phoneNumber, setPhoneNumber] = useState("+251911000000");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [role, setRole] = useState<BackendRole>(user?.role ?? "teacher");
  const [dob, setDob] = useState("2000-01-01");
  const [subcity, setSubcity] = useState("Bole");
  const [woreda, setWoreda] = useState("3");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (isNew) {
        await authApi.registerUser({
          username: username.trim(),
          password,
          firstName: firstName.trim(),
          fathersName: fathersName.trim(),
          grandFathersname: grandFathersname.trim(),
          role,
          DOB: dob,
          sex: "male",
          phoneNumber: phoneNumber.trim(),
          email: email.trim() || undefined,
          subcity,
          woreda: Number(woreda),
        });
      } else {
        await authApi.updateUser(user.id, {
          firstName: firstName.trim(),
          fathersName: fathersName.trim(),
          grandFathersname: grandFathersname.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
        });
      }
      onSaved();
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not save user.");
      if (msg) setError(msg);
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-scrim" role="presentation" onClick={onClose}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="user-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">ACCOUNT</p>
            <h2 id="user-modal-title">{isNew ? "Create user" : "Edit user"}</h2>
          </div>
          <button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        <form className="modal-form" onSubmit={submit}>
          <div className="form-grid">
            <label>First name<input value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></label>
            <label>Father's name<input value={fathersName} onChange={(e) => setFathersName(e.target.value)} required /></label>
            <label>Grandfather's name<input value={grandFathersname} onChange={(e) => setGrandFathersname(e.target.value)} required /></label>
            <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            {isNew && (
              <>
                <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} required /></label>
                <label>
                  Role
                  <select value={role} onChange={(e) => setRole(e.target.value as BackendRole)}>
                    {BACKEND_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </label>
                <label>Phone<input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} required /></label>
                <label>Date of birth<input type="date" value={dob} onChange={(e) => setDob(e.target.value)} required /></label>
                <label>Subcity<input value={subcity} onChange={(e) => setSubcity(e.target.value)} required /></label>
                <label>Woreda<input type="number" min={1} max={15} value={woreda} onChange={(e) => setWoreda(e.target.value)} required /></label>
                <div className="password-group">
                  <label htmlFor="modal-password">Password</label>
                  <span className="password-field">
                    <input
                      id="modal-password"
                      type={passwordVisible ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      placeholder="Upper, lower, digit, symbol"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={passwordVisible ? "Hide password" : "Show password"}
                      onClick={() => setPasswordVisible(!passwordVisible)}
                    >
                      {passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </div>
              </>
            )}
          </div>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button compact" disabled={saving}>
              {saving ? "Saving…" : "Save user"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function TeacherAttendanceScreen({ calendarSystem }: { calendarSystem: CalendarSystem }) {
  const [selectedClass, setSelectedClass] = useState("Grade 9A");
  const [marks, setMarks] = useState<Record<string, string>>(() => Object.fromEntries(syntheticStudents.map((student) => [student.id, "Present"])));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    academicsApi
      .listClasses(controller.signal)
      .then((rows) => setClasses(rows))
      .catch((err) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (err instanceof ApiError && err.status === 401) onUnauthorized();
      });
    return () => controller.abort();
  }, [onUnauthorized]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    studentsApi
      .search(
        {
          q: debouncedQuery.trim() || undefined,
          gradeLevel: debouncedGrade ? Number(debouncedGrade) : undefined,
          classId: debouncedClassId || undefined,
          section: debouncedSection || undefined,
          page,
          limit: STUDENTS_PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        setStudents(result.items);
        setTotal(result.total);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load students.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQuery, debouncedGrade, debouncedClassId, debouncedSection, page, reloadTick, onUnauthorized]);

  return <FeaturePage title="Take attendance" description="Mark your assigned class and preserve the draft locally."><div className="attendance-toolbar"><label className="filter-select"><span>Assigned class</span><select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)}><option>Grade 9A</option><option>Grade 9B</option></select></label><div className="date-readout"><span>Date</span><strong>{formatDate(todayInAddis(), calendarSystem)}</strong></div><button className="secondary-button" onClick={() => markAll("Present")}>Mark all present</button><button className="secondary-button" onClick={() => markAll("Absent")}>Mark all absent</button></div><div className="attendance-panel-list panel"><div className="attendance-head"><strong>Student</strong><strong>Status</strong></div>{syntheticStudents.map((student) => <div className="attendance-row" key={student.id}><div className="student-mini"><span className="student-avatar small">{student.name.split(" ").map((part) => part[0]).join("")}</span><div><strong>{student.name}</strong><small>{student.id}</small></div></div><div className="mark-toggle" role="group" aria-label={`Attendance for ${student.name}`}>{["Present", "Absent", "Late"].map((status) => <button key={status} className={marks[student.id] === status ? "selected" : ""} onClick={() => { setMarks((current) => ({ ...current, [student.id]: status })); setSaved(false); }}>{status}</button>)}</div></div>)}</div><div className="attendance-actions">{saved ? <div className="save-confirmation"><Check size={15} /> Attendance saved</div> : <span>Draft saved on this device</span>}<button className="primary-button compact" onClick={() => setSaved(true)}>Save attendance</button></div></FeaturePage>;
}

export function AttendanceHistoryScreen({ role, calendarSystem }: { role: Role; calendarSystem: CalendarSystem }) {
  const [month, setMonth] = useState(() => new Date());
  const [selectedISO, setSelectedISO] = useState(() => isoDate(todayInAddis()));
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [correcting, setCorrecting] = useState<AttendanceRecord | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState<AttendanceStatus>("Present");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState("");
  const [correctionSaving, setCorrectionSaving] = useState(false);
  const [auditTarget, setAuditTarget] = useState<AttendanceRecord | null>(null);
  const [auditRows, setAuditRows] = useState<AttendanceAuditRecord[]>([]);

  const cells = useMemo(() => getMonthCalendar(month, calendarSystem), [month, calendarSystem]);
  const fromDate = cells[0]?.isoDate;
  const toDate = cells[cells.length - 1]?.isoDate;
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    formatWeekday(new Date(Date.UTC(2024, 0, index + 1, 12)), calendarSystem),
  );

  useEffect(() => {
    if (role === "Student") return;
    const controller = new AbortController();
    academicsApi
      .listClasses(controller.signal)
      .then((rows) => {
        setClasses(rows);
        if (rows[0]) setSelectedClassId((curr) => curr || rows[0].id);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load classes.");
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [role, onUnauthorized]);

  useEffect(() => {
    if (!fromDate || !toDate) return;
    if (role !== "Student" && !selectedClassId) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const request =
      role === "Student"
        ? attendanceApi.getMyAttendance({ fromDate, toDate }, controller.signal)
        : attendanceApi.getClassAttendance(selectedClassId, { fromDate, toDate }, controller.signal);
    request
      .then((rows) => setRecords(rows))
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load attendance history.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [role, selectedClassId, fromDate, toDate, reloadTick, onUnauthorized]);

  async function submitCorrection(event: FormEvent) {
    event.preventDefault();
    if (!correcting) return;
    const cleanReason = correctionReason.trim();
    if (!cleanReason) {
      setCorrectionError("A non-empty reason is required to correct attendance.");
      return;
    }
    setCorrectionSaving(true);
    setCorrectionError("");
    try {
      await attendanceApi.correct(correcting.id, toBackendStatus(correctionStatus), cleanReason);
      setCorrecting(null);
      setCorrectionReason("");
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not correct attendance.");
      if (msg) setCorrectionError(msg);
    } finally {
      setCorrectionSaving(false);
    }
  }

  async function openHistory(row: AttendanceRecord) {
    setAuditTarget(row);
    setAuditRows([]);
    try {
      const rows = await attendanceApi.getHistory(row.id);
      setAuditRows(rows);
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not load correction history.");
      if (msg) setError(msg);
    }
  }

  const recordsByDay = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const record of records) {
      const key = localIsoDateKey(record.date);
      const list = map.get(key) ?? [];
      list.push(record);
      map.set(key, list);
    }
    return map;
  }, [records]);

  const selectedDate = new Date(`${selectedISO}T12:00:00Z`);
  const selectedRows = recordsByDay.get(selectedISO) ?? [];
  const selectedCounts = useMemo(() => {
    const counts = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
    for (const row of selectedRows) {
      counts[formatStatusLabel(row.status)] += 1;
    }
    return counts;
  }, [selectedRows]);
  const selectedClassName = classes.find((c) => c.id === selectedClassId)?.name ?? "Selected class";

  function moveMonth(amount: number) {
    const next = shiftCalendarMonth(month, calendarSystem, amount);
    setMonth(next);
    setSelectedISO(isoDate(next));
  }

  return <FeaturePage title="Attendance calendar" description="Scan class attendance by day, open a date, and see who needs follow-up.">
    <div className="calendar-toolbar">
      <label className="filter-select"><span>Class or section</span><select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)}><option>All classes</option><option>Grade 9A</option><option>Grade 9B</option><option>Grade 10A</option></select></label>
      <span className="calendar-scope">Showing {selectedClass.toLowerCase()} · sample records</span>
    </div>
    <div className="history-layout">
      <section className="history-calendar panel" aria-label="Attendance calendar">
        <div className="calendar-heading"><div><p className="eyebrow">MONTH VIEW</p><h2>{formatMonthHeading(month, calendarSystem)}</h2><p>Choose a day to inspect the roll.</p></div><div className="calendar-nav"><button className="icon-button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button><button className="icon-button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button></div></div>
        <div className="calendar-grid calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid calendar-days">{cells.map((cell) => {
          const status = statusForDay(cell.date);
          const selected = cell.isoDate === selectedISO;
          return <button key={cell.isoDate} className={`calendar-day ${cell.inMonth ? "" : "calendar-day-muted"} ${selected ? "calendar-day-selected" : ""} ${cell.isToday ? "calendar-day-today" : ""}`} aria-label={`${formatDate(cell.date, calendarSystem)}: ${status ?? "No class"}`} aria-pressed={selected} onClick={() => setSelectedISO(cell.isoDate)}><span>{cell.day}</span>{status && <i className={`attendance-marker marker-${status.toLowerCase()}`} />}</button>;
        })}</div>
        <div className="calendar-legend"><span><i className="attendance-marker marker-present" /> Present</span><span><i className="attendance-marker marker-late" /> Late</span><span><i className="attendance-marker marker-absent" /> Absent</span></div>
      </section>
    </FeaturePage>
  );
}

export function CalendarModeSwitch({ value, onChange }: { value: CalendarSystem; onChange: (system: CalendarSystem) => void }) {
  return <div className="calendar-toggle" role="group" aria-label="Calendar system">
    <button type="button" title="Gregorian calendar" aria-label="Gregorian calendar" aria-pressed={value === "gregorian"} className={value === "gregorian" ? "calendar-toggle-active" : ""} onClick={() => onChange("gregorian")}>G.C.</button>
    <button type="button" title="Ethiopian calendar" aria-label="Ethiopian calendar" aria-pressed={value === "ethiopian"} className={value === "ethiopian" ? "calendar-toggle-active" : ""} onClick={() => onChange("ethiopian")}>E.C.</button>
  </div>;
}

export function StudentAttendanceScreen({
  calendarSystem,
  onUnauthorized,
}: {
  calendarSystem: CalendarSystem;
  setCalendarSystem?: (system: CalendarSystem) => void;
  onUnauthorized: () => void;
}) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | null>(null);
  const [month, setMonth] = useState(() => todayInAddis());
  const [selectedISO, setSelectedISO] = useState(() => isoDate(todayInAddis()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    attendanceApi
      .getMyAttendance({}, controller.signal)
      .then((rows) => setRecords(rows))
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load your attendance.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [onUnauthorized]);

  const counts = useMemo(() => {
    const acc = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
    for (const row of records) acc[formatStatusLabel(row.status)] += 1;
    return acc;
  }, [records]);
  const filteredRecords = useMemo(
    () => (statusFilter ? records.filter((row) => formatStatusLabel(row.status) === statusFilter) : records),
    [records, statusFilter],
  );
  const recordsByDay = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const record of filteredRecords) {
      const key = localIsoDateKey(record.date);
      const list = map.get(key) ?? [];
      list.push(record);
      map.set(key, list);
    }
    return map;
  }, [filteredRecords]);

  const cells = useMemo(() => getMonthCalendar(month, calendarSystem), [month, calendarSystem]);
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    formatWeekday(new Date(Date.UTC(2024, 0, index + 1, 12)), calendarSystem),
  );
  const selectedRows = recordsByDay.get(selectedISO) ?? [];
  const pct = (value: number) => (records.length > 0 ? `${Math.round((value / records.length) * 100)}%` : "0%");

  return (
    <FeaturePage title="My attendance" description="Click any status card to filter your attendance calendar.">
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className={`summary-cards ${loading ? "is-loading" : ""}`}>
        {ATTENDANCE_STATUSES.map((status) => (
          <button
            type="button"
            key={status}
            className={`summary-card clickable-card ${statusFilter === status ? "summary-card-active" : ""}`}
            aria-pressed={statusFilter === status}
            onClick={() => setStatusFilter((curr) => (curr === status ? null : status))}
          >
            <span>{status}</span>
            <strong>{counts[status]}</strong>
            <small>{pct(counts[status])} of recorded days</small>
          </button>
        ))}
      </div>
      <div className={`history-layout ${loading ? "is-loading" : ""}`}>
        <section className="history-calendar panel" aria-label="My attendance calendar">
          <div className="calendar-heading">
            <div>
              <p className="eyebrow">MONTH VIEW</p>
              <h2>{formatMonthHeading(month, calendarSystem)}</h2>
              <p>{statusFilter ? `Showing ${statusFilter} days only` : "Choose a day to see your status."}</p>
            </div>
            <div className="calendar-nav">
              <button type="button" className="icon-button" aria-label="Previous month" onClick={() => setMonth((m) => shiftCalendarMonth(m, calendarSystem, -1))}><ChevronLeft size={18} /></button>
              <button type="button" className="icon-button" aria-label="Next month" onClick={() => setMonth((m) => shiftCalendarMonth(m, calendarSystem, 1))}><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="calendar-grid calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-grid calendar-days">
            {cells.map((cell) => {
              const marker = summarizeDayMarker(recordsByDay.get(cell.isoDate) ?? []);
              const selected = cell.isoDate === selectedISO;
              return (
                <button
                  type="button"
                  key={cell.isoDate}
                  className={`calendar-day ${cell.inMonth ? "" : "calendar-day-muted"} ${selected ? "calendar-day-selected" : ""} ${cell.isToday ? "calendar-day-today" : ""}`}
                  aria-label={`${formatDate(cell.date, calendarSystem)}: ${marker ?? "No record"}`}
                  onClick={() => setSelectedISO(cell.isoDate)}
                >
                  <span>{cell.day}</span>
                  {marker && <i className={`attendance-marker marker-${marker.toLowerCase()}`} />}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span><i className="attendance-marker marker-present" /> Present</span>
            <span><i className="attendance-marker marker-late" /> Late</span>
            <span><i className="attendance-marker marker-absent" /> Absent</span>
            <span><i className="attendance-marker marker-excused" /> Excused</span>
          </div>
        </section>
        <aside className="day-detail panel">
          <p className="eyebrow">SELECTED DAY</p>
          <h2>{formatDate(new Date(`${selectedISO}T12:00:00Z`), calendarSystem, { weekday: true })}</h2>
          <p className="day-detail-caption">{filteredRecords.length} record{filteredRecords.length === 1 ? "" : "s"} matching current view</p>
          {selectedRows.length === 0 ? (
            <div className="empty-panel">No attendance record on this date.</div>
          ) : (
            <div className="day-roll">
              {selectedRows.map((row) => {
                const st = formatStatusLabel(row.status);
                return (
                  <div className="day-roll-row" key={row.id}>
                    <span className="day-roll-name"><i className={`attendance-marker marker-${st.toLowerCase()}`} />School day</span>
                    <span className={statusChipClass(st)}>{st}</span>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </FeaturePage>
  );
}

const SAMPLE_PREVIEW_CLASSES: SchoolClass[] = [
  { id: "preview-9", name: "Grade 9 (Sample preview)", gradeLevel: 9, academicYear: "2026/2027", sections: [{ id: "p9a", name: "A", classId: "preview-9" }, { id: "p9b", name: "B", classId: "preview-9" }] },
  { id: "preview-10", name: "Grade 10 (Sample preview)", gradeLevel: 10, academicYear: "2026/2027", sections: [{ id: "p10a", name: "A", classId: "preview-10" }, { id: "p10b", name: "B", classId: "preview-10" }] },
];

export function ClassesScreen({ role, onUnauthorized }: { role: Role; onUnauthorized: () => void }) {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [selectedClass, setSelectedClass] = useState<SchoolClass | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      academicsApi.listClasses(controller.signal),
      subjectsApi.list({}, controller.signal).catch(() => []),
    ])
      .then(([classRows, subjectRows]) => {
        setClasses(classRows);
        setSubjects(subjectRows);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load classes.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [onUnauthorized]);

  const displayedClasses = classes.length > 0 ? classes : !loading ? SAMPLE_PREVIEW_CLASSES : [];

  return (
    <FeaturePage title="My classes" description="Click any class to inspect its Ethiopian curriculum subjects and open actions.">
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      {classes.length === 0 && !loading && (
        <div className="info-note" style={{ marginBottom: 12 }}>
          No live classes are assigned to this account yet — showing sample placeholder classes below.
        </div>
      )}
      <div className={`class-grid ${loading ? "is-loading" : ""}`}>
        {displayedClasses.map((item) => {
          const gradeSubjects = subjects.filter((s) => s.gradeLevel === item.gradeLevel);
          return (
            <button
              type="button"
              className="class-card panel clickable-card"
              key={item.id}
              onClick={() => setSelectedClass(item)}
            >
              <span className="class-icon"><GraduationCap size={18} /></span>
              <div style={{ minWidth: 0 }}>
                <strong>{item.name}</strong>
                <small>{item.academicYear} · Sections: {item.sections?.map((s) => s.name).join(", ") || "—"}</small>
                <div className="s2-subject-chips">
                  {(gradeSubjects.length > 0 ? gradeSubjects.slice(0, 4) : [{ id: "m", name: "Mathematics" }, { id: "e", name: "English" }, { id: "p", name: "Physics" }]).map((s) => (
                    <span className="s2-subject-pill" key={s.id}>{s.name}</span>
                  ))}
                  {gradeSubjects.length > 4 && <span className="s2-subject-pill">+{gradeSubjects.length - 4} more</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
      {selectedClass && (
        <div className="modal-scrim" role="presentation" onClick={() => setSelectedClass(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="class-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">CLASS OVERVIEW</p>
                <h2 id="class-modal-title">{selectedClass.name}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setSelectedClass(null)}><X size={18} /></button>
            </div>
            <p className="field-help" style={{ marginBottom: 10 }}>
              Academic year {selectedClass.academicYear} · Sections: {selectedClass.sections?.map((s) => s.name).join(", ") || "—"}
            </p>
            <div className="s2-subject-chips" style={{ marginBottom: 16 }}>
              {subjects.filter((s) => s.gradeLevel === selectedClass.gradeLevel).map((s) => (
                <span className="s2-subject-pill" key={s.id}>{s.code} · {s.name}</span>
              ))}
            </div>
            <div className="modal-actions">
              {role === "Student" ? (
                <>
                  <button type="button" className="secondary-button" onClick={() => navigate("/my-attendance")}>My attendance</button>
                  <button type="button" className="primary-button compact" onClick={() => navigate("/grades")}>My grades</button>
                </>
              ) : (
                <>
                  <button type="button" className="secondary-button" onClick={() => navigate(`/students?classId=${encodeURIComponent(selectedClass.id)}`)}>View students</button>
                  <button type="button" className="primary-button compact" onClick={() => navigate("/gradebook")}>Open gradebook</button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </FeaturePage>
  );
}

export function ReportsScreen({ onUnauthorized }: { onUnauthorized: () => void }) {
  const navigate = useNavigate();
  const [totalStudents, setTotalStudents] = useState(0);
  const [totalClasses, setTotalClasses] = useState(0);
  const [summary, setSummary] = useState<AttendanceSummary>({
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    excusedCount: 0,
    total: 0,
  });
  const [error, setError] = useState("");
  const todayIso = isoDate(todayInAddis());

export function StudentAttendanceScreen({ calendarSystem }: { calendarSystem: CalendarSystem }) {
  const [month, setMonth] = useState(() => todayInAddis());
  const cells = useMemo(() => getMonthCalendar(month, calendarSystem), [month, calendarSystem]);
  const weekdays = Array.from({ length: 7 }, (_, index) => formatWeekday(new Date(Date.UTC(2024, 0, index + 1, 12)), calendarSystem));
  function moveMonth(amount: number) {
    setMonth((current) => shiftCalendarMonth(current, calendarSystem, amount));
  }

  return <FeaturePage title="My attendance" description="Review your attendance record and see your pattern over time.">
    <div className="summary-cards"><article className="summary-card"><span>Present</span><strong>49</strong><small>96% of marked school days</small></article><article className="summary-card"><span>Absent</span><strong>1</strong><small>One day needs a note</small></article><article className="summary-card"><span>Late</span><strong>1</strong><small>Arrived after the bell</small></article></div>
    <section className="history-calendar attendance-month panel" aria-label="My attendance calendar">
      <div className="calendar-heading"><div><p className="eyebrow">MONTH VIEW</p><h2>{formatMonthHeading(month, calendarSystem)}</h2><p>Sample attendance record</p></div><div className="calendar-nav"><button className="icon-button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button><button className="icon-button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button></div></div>
      <div className="calendar-grid calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="calendar-grid calendar-days" aria-label="Attendance by date">{cells.map((cell) => {
        const status = statusForDay(cell.date);
        return <div key={cell.isoDate} className={`attendance-calendar-day ${cell.inMonth ? "" : "calendar-day-muted"} ${cell.isToday ? "calendar-day-today" : ""}`} aria-label={`${formatDate(cell.date, calendarSystem)}: ${status ?? "No class"}`}><span>{cell.day}</span>{status && <i className={`attendance-marker marker-${status.toLowerCase()}`} />}</div>;
      })}</div>
      <div className="calendar-legend"><span><i className="attendance-marker marker-present" /> Present</span><span><i className="attendance-marker marker-late" /> Late</span><span><i className="attendance-marker marker-absent" /> Absent</span></div>
    </section>
  </FeaturePage>;
}

export function ClassesScreen({ role }: { role: Role }) {
  const classes = role === "Student"
    ? [
        { name: "Mathematics", detail: "Algebra and functions · Mon/Wed · Room 04" },
        { name: "English", detail: "Reading and writing · Tue/Thu · Room 08" },
        { name: "Physics", detail: "Motion and energy · Friday · Science lab" },
      ]
    : [
        { name: "Grade 9A Mathematics", detail: "42 students · Mon/Wed · Room 04" },
        { name: "Grade 9B Mathematics", detail: "38 students · Tue/Thu · Room 04" },
      ];
  return <FeaturePage title="My classes" description="Your timetable and class details. Sample information for preview."><div className="class-grid">{classes.map((item) => <article className="class-card panel" key={item.name}><span className="class-icon"><BookIcon /></span><div><strong>{item.name}</strong><small>{item.detail}</small></div></article>)}</div></FeaturePage>;
}

  return (
    <FeaturePage title="Reports" description="Click any summary card to inspect the underlying records.">
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="summary-cards">
        <button type="button" className="summary-card clickable-card" onClick={() => navigate("/students")}><span>Enrollment</span><strong>{totalStudents}</strong><small>Across {totalClasses} classes</small></button>
        <button type="button" className="summary-card clickable-card" onClick={() => navigate("/attendance")}><span>Today's rate</span><strong>{rate}</strong><small>{summary.total} marked today</small></button>
        <button type="button" className="summary-card clickable-card" onClick={() => navigate("/attendance")}><span>Present / Late</span><strong>{summary.presentCount} / {summary.lateCount}</strong><small>{summary.excusedCount} excused</small></button>
        <button type="button" className="summary-card clickable-card" onClick={() => navigate("/attendance")}><span>Absent today</span><strong>{summary.absentCount}</strong><small>Needs follow-up</small></button>
      </div>
    </FeaturePage>
  );
}

export function ComingSoonScreen() {
  const modules = [
    {
      title: "Learning progress",
      description: "Follow grades, assessments, and term progress in one place.",
      status: "Planned",
      sprint: "Sprint 2",
      details: "Teachers will enter assessment scores with automatic weighted averages, and students/guardians will view report cards once published.",
    },
    {
      title: "School timetable",
      description: "See class schedules, room changes, and important school dates.",
      status: "Planned",
      sprint: "Sprint 3",
      details: "Conflict-checked schedules for teachers, rooms, and sections with clear mobile views for students and parents.",
    },
    {
      title: "Family messages",
      description: "Keep school announcements and family conversations together.",
      status: "In discovery",
      sprint: "Sprint 3",
      details: "Role-scoped announcements and direct threads between verified guardians and school staff.",
    },
    {
      title: "Clubs and activities",
      description: "Browse student groups, participation, and upcoming events.",
      status: "Planned",
      sprint: "Sprint 4",
      details: "Manage school clubs, advisors, student officers, and event participation logs.",
    },
  ];
  const [selected, setSelected] = useState<(typeof modules)[number] | null>(null);

  return (
    <FeaturePage title="More for your school" description="Select any card to see what is planned for future releases.">
      <div className="future-grid">
        {modules.map((module) => (
          <button
            type="button"
            className="future-card panel clickable-card"
            key={module.title}
            onClick={() => setSelected(module)}
          >
            <span className="future-icon"><GraduationCap size={19} /></span>
            <span className="future-status">{module.status}</span>
            <h2>{module.title}</h2>
            <p>{module.description}</p>
            <span className="future-link">View details <span aria-hidden="true">↗</span></span>
          </button>
        ))}
      </div>
      {selected && (
        <div className="modal-scrim" role="presentation" onClick={() => setSelected(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="roadmap-modal-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">ROADMAP</p>
                <h2 id="roadmap-modal-title">{selected.title}</h2>
              </div>
              <button className="icon-button" aria-label="Close" onClick={() => setSelected(null)}><X size={18} /></button>
            </div>
            <div style={{ display: "grid", gap: 12 }}>
              <span className="roadmap-meta">{selected.status} · Target {selected.sprint}</span>
              <p style={{ margin: 0, color: "#4d5e54", fontSize: 13, lineHeight: 1.5 }}>{selected.details}</p>
              <div className="modal-actions">
                <button type="button" className="primary-button compact" onClick={() => setSelected(null)}>Close</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </FeaturePage>
  );
}

export function ChildAttendanceScreen({
  calendarSystem = "ethiopian",
  onUnauthorized,
}: {
  calendarSystem?: CalendarSystem;
  onUnauthorized: () => void;
}) {
  const [links, setLinks] = useState<GuardianLink[]>([]);
  const [recordsByStudent, setRecordsByStudent] = useState<Record<string, AttendanceRecord[]>>({});
  const [selectedLink, setSelectedLink] = useState<GuardianLink | null>(null);
  const [modalMonth, setModalMonth] = useState(() => todayInAddis());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    guardiansApi
      .getMyLinks(controller.signal)
      .then(async (rows) => {
        setLinks(rows);
        const verified = rows.filter((r) => r.isVerified && r.student?.id);
        const entries = await Promise.all(
          verified.map(async (link) => {
            const recs = await attendanceApi
              .getStudentAttendance(link.student!.id, {}, controller.signal)
              .catch(() => []);
            return [link.student!.id, recs] as const;
          }),
        );
        setRecordsByStudent(Object.fromEntries(entries));
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load linked learners.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [onUnauthorized]);

  return (
    <FeaturePage title="Child attendance" description="Click any learner to view their full attendance history.">
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className={`student-grid ${loading ? "is-loading" : ""}`}>
        {links.length === 0 && !loading ? (
          <div className="panel empty-panel">No linked learners found for your account.</div>
        ) : (
          links.map((link) => {
            const name = formatPersonName(link.student?.user) || link.student?.studentId || "Learner";
            const recs = link.student?.id ? recordsByStudent[link.student.id] ?? [] : [];
            const counts = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
            for (const row of recs) counts[formatStatusLabel(row.status)] += 1;
            return (
              <button
                type="button"
                className="student-card panel clickable-card"
                key={link.id}
                onClick={() => setSelectedLink(link)}
              >
                <div className="student-avatar">{initialsFor(name)}</div>
                <div className="student-copy">
                  <strong>{name}</strong>
                  <span>{link.student?.studentId ?? "—"}</span>
                  <small>
                    {recs.length > 0
                      ? `Present ${counts.Present} · Late ${counts.Late} · Absent ${counts.Absent} · Excused ${counts.Excused}`
                      : link.isVerified
                        ? "No attendance recorded yet"
                        : "Pending office verification"}
                  </small>
                </div>
                <span className={`status-chip ${link.isVerified ? "status-active" : "status-late"}`}>
                  {link.isVerified ? "Verified" : "Pending"}
                </span>
              </button>
            );
          })
        )}
      </div>
      {selectedLink && (
        <div className="modal-scrim" role="presentation" onClick={() => setSelectedLink(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="child-modal-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">ATTENDANCE HISTORY</p>
                <h2 id="child-modal-title">{formatPersonName(selectedLink.student?.user) || "Learner"}</h2>
              </div>
              <button className="icon-button" aria-label="Close" onClick={() => setSelectedLink(null)}><X size={18} /></button>
            </div>
            {!selectedLink.isVerified ? (
              <div className="info-note">This link is pending verification by the school office before attendance records can be shown.</div>
            ) : (recordsByStudent[selectedLink.student?.id ?? ""] ?? []).length === 0 ? (
              <div className="empty-panel">No attendance records yet for this learner.</div>
            ) : (
              <ChildCalendarView
                records={recordsByStudent[selectedLink.student?.id ?? ""] ?? []}
                month={modalMonth}
                setMonth={setModalMonth}
                calendarSystem={calendarSystem}
              />
            )}
            <div className="modal-actions" style={{ marginTop: 14 }}>
              <button type="button" className="primary-button compact" onClick={() => setSelectedLink(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </FeaturePage>
  );
}

function ChildCalendarView({
  records,
  month,
  setMonth,
  calendarSystem,
}: {
  records: AttendanceRecord[];
  month: Date;
  setMonth: (next: Date) => void;
  calendarSystem: CalendarSystem;
}) {
  const cells = useMemo(() => getMonthCalendar(month, calendarSystem), [month, calendarSystem]);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    formatWeekday(new Date(Date.UTC(2024, 0, i + 1, 12)), calendarSystem),
  );
  const byDay = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const r of records) {
      const k = localIsoDateKey(r.date);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return map;
  }, [records]);
  return (
    <div className="s2-mini-calendar">
      <div className="calendar-heading" style={{ marginBottom: 4 }}>
        <h2 style={{ fontSize: 15 }}>{formatMonthHeading(month, calendarSystem)}</h2>
        <div className="calendar-nav">
          <button type="button" className="icon-button" aria-label="Previous month" onClick={() => setMonth(shiftCalendarMonth(month, calendarSystem, -1))}><ChevronLeft size={16} /></button>
          <button type="button" className="icon-button" aria-label="Next month" onClick={() => setMonth(shiftCalendarMonth(month, calendarSystem, 1))}><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="calendar-grid calendar-weekdays">{weekdays.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="calendar-grid">
        {cells.map((cell) => {
          const marker = summarizeDayMarker(byDay.get(cell.isoDate) ?? []);
          return (
            <div key={cell.isoDate} className={`calendar-day ${cell.inMonth ? "" : "calendar-day-muted"}`} title={`${formatDate(cell.date, calendarSystem)}: ${marker ?? "No record"}`}>
              <span>{cell.day}</span>
              {marker && <i className={`attendance-marker marker-${marker.toLowerCase()}`} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FeaturePage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="feature-page">
      <div className="feature-heading">
        <p className="eyebrow">WORKSPACE</p>
        <h1>{title}<span className="greeting-period">.</span></h1>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}
