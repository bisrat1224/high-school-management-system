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

const ATTENDANCE_STATUSES: AttendanceStatus[] = ["Present", "Absent", "Late", "Excused"];

function statusChipClass(status: AttendanceStatus): string {
  switch (status) {
    case "Present":
      return "status-chip status-active";
    case "Absent":
      return "status-chip status-inactive";
    case "Late":
      return "status-chip status-late";
    case "Excused":
      return "status-chip status-excused";
  }
}

function handleApiError(err: unknown, onUnauthorized: () => void, fallback: string): string | null {
  if ((err as { name?: string })?.name === "AbortError") {
    return null;
  }
  if (err instanceof ApiError && err.status === 401) {
    onUnauthorized();
    return null;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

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

export function LoginScreen({ onLogin }: { onLogin: (user: AuthUser) => void | Promise<void> }) {
  const location = useLocation();
  const expired = new URLSearchParams(location.search).get("reason") === "expired";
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

  return (
    <FeaturePage title="Your profile" description="Review your account details and role in Owlrn.">
      <section className="profile-layout panel">
        <div className="profile-summary">
          <span className="profile-avatar">{initialsFor(fullName)}</span>
          <div>
            <strong>{fullName}</strong>
            <small>{role} · {user.username || user.email || "Active account"}</small>
          </div>
        </div>
        <form className="profile-form" onSubmit={submit}>
          <label>
            First name
            <input
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value);
                setStatusMessage("");
              }}
              readOnly={!canEdit}
              required
            />
          </label>
          <label>
            Father's name
            <input
              value={fathersName}
              onChange={(event) => {
                setFathersName(event.target.value);
                setStatusMessage("");
              }}
              readOnly={!canEdit}
              required
            />
          </label>
          <label>Username<input value={user.username ?? ""} readOnly /></label>
          <label>Email<input value={user.email ?? ""} readOnly /></label>
          <label>Role<input value={user.role ?? role} readOnly /></label>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <span className="profile-feedback" role="status">
              {statusMessage || (canEdit ? "Updates save directly to the school directory." : "Contact an administrator to edit account details.")}
            </span>
            {canEdit && (
              <button className="primary-button compact" type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save profile"}
              </button>
            )}
          </div>
        </form>
      </section>
    </FeaturePage>
  );
}

export function AdminUsersScreen({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AuthUser | "new" | null>(null);
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const PAGE_SIZE = 20;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    authApi
      .listUsers(debouncedQuery.trim() || undefined, controller.signal)
      .then((rows) => {
        setUsers(rows);
        setPage(1);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load users.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQuery, reloadTick, onUnauthorized]);

  const maxPage = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const safePage = Math.min(page, maxPage);
  const pagedUsers = users.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const start = users.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const end = Math.min(safePage * PAGE_SIZE, users.length);

  async function toggleStatus(target: AuthUser) {
    setError("");
    try {
      const updated = await authApi.setUserStatus(target.id, !target.isActive);
      setUsers((current) => current.map((u) => (u.id === target.id ? { ...u, isActive: updated.isActive } : u)));
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not update user status.");
      if (msg) setError(msg);
    }
  }

  return (
    <FeaturePage title="User management" description="Create accounts, update profiles, and manage active status.">
      <div className="feature-toolbar">
        <label className="feature-search">
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, username, or email" />
        </label>
        <button className="primary-button compact" onClick={() => setEditing("new")}>
          <Plus size={15} /> Create user
        </button>
      </div>
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className={`data-table-wrap panel ${loading ? "is-loading" : ""}`}>
        {users.length === 0 && !loading ? (
          <div className="empty-panel">No matching accounts found.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Username</th>
                <th>Role</th>
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {pagedUsers.map((user) => (
                <tr key={user.id} className="clickable-row" onClick={() => setEditing(user)}>
                  <td><strong>{formatPersonName(user) || user.username}</strong></td>
                  <td>{user.username || "—"}</td>
                  <td><span className="role-chip">{user.role ?? "—"}</span></td>
                  <td>
                    <button
                      type="button"
                      className={`status-chip ${user.isActive ? "status-active" : "status-inactive"}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        void toggleStatus(user);
                      }}
                      title="Toggle active status"
                    >
                      {user.isActive ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td>
                    <button
                      className="table-action"
                      aria-label={`Edit ${formatPersonName(user)}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setEditing(user);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

const STUDENTS_PAGE_SIZE = 12;

export function StudentScreen({
  user,
  role,
  calendarSystem,
  onUnauthorized,
}: {
  user?: AuthUser;
  role: Role;
  calendarSystem: CalendarSystem;
  onUnauthorized: () => void;
}) {
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [grade, setGrade] = useState("");
  const [classId, setClassId] = useState(searchParams.get("classId") ?? "");
  const [section, setSection] = useState("");
  const [page, setPage] = useState(1);
  const debouncedQuery = useDebouncedValue(query, 300);
  const debouncedGrade = useDebouncedValue(grade, 200);
  const debouncedClassId = useDebouncedValue(classId, 200);
  const debouncedSection = useDebouncedValue(section, 200);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<StudentRecord | null>(null);
  const [adding, setAdding] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const canEdit = role === "Administrator" || role === "Office Clerk";
  const canCreateAccount = Boolean(user?.permissions?.includes("users:create") || role === "Administrator");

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

  const sectionOptions = useMemo(() => {
    return [...new Set(classes.flatMap((c) => c.sections.map((s) => s.name)))].sort();
  }, [classes]);

  const maxPage = Math.max(1, Math.ceil(total / STUDENTS_PAGE_SIZE));
  const start = total === 0 ? 0 : (page - 1) * STUDENTS_PAGE_SIZE + 1;
  const end = Math.min(page * STUDENTS_PAGE_SIZE, total);

  return (
    <FeaturePage title="Students" description="Search permitted records and manage class placement.">
      <div className="feature-toolbar">
        <label className="feature-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search name or student ID"
          />
        </label>
        <label className="filter-select">
          <span>Grade</span>
          <select
            value={grade}
            onChange={(event) => {
              setGrade(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All grades</option>
            <option value="9">Grade 9</option>
            <option value="10">Grade 10</option>
            <option value="11">Grade 11</option>
            <option value="12">Grade 12</option>
          </select>
        </label>
        <label className="filter-select">
          <span>Class</span>
          <select
            value={classId}
            onChange={(event) => {
              setClassId(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>{cls.name} ({cls.academicYear})</option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span>Section</span>
          <select
            value={section}
            onChange={(event) => {
              setSection(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All sections</option>
            {sectionOptions.map((sec) => (
              <option key={sec} value={sec}>{sec}</option>
            ))}
          </select>
        </label>
        {canEdit && (
          <button type="button" className="primary-button compact" onClick={() => setAdding(true)}>
            <Plus size={15} /> Add student
          </button>
        )}
      </div>
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className={`student-grid ${loading ? "is-loading" : ""}`}>
        {students.map((student) => {
          const name = formatPersonName(student.user) || student.studentId;
          return (
            <button
              type="button"
              className="student-card panel clickable-card"
              key={student.id}
              aria-label={`View ${name}`}
              onClick={() => setSelected(student)}
            >
              <div className="student-avatar">{initialsFor(name)}</div>
              <div className="student-copy">
                <strong>{name}</strong>
                <span>{student.studentId}</span>
                <small>Grade {student.gradeLevel} · Section {student.section} · {student.enrollmentStatus}</small>
              </div>
              <span className="table-action" aria-hidden="true">
                <ChevronDown size={16} />
              </span>
            </button>
          );
        })}
        {students.length === 0 && !loading && (
          <div className="panel empty-panel">No students match your search.</div>
        )}
      </div>
      {total > 0 && (
        <div className="pager-bar">
          <span>Showing {start}–{end} of {total}</span>
          <div className="pager-actions">
            <button className="secondary-button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span>Page {page} of {maxPage}</span>
            <button className="secondary-button" disabled={page >= maxPage} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      )}
      {selected && (
        <StudentModal
          student={selected}
          canEdit={canEdit}
          calendarSystem={calendarSystem}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            setReloadTick((t) => t + 1);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
      {adding && (
        <AddStudentModal
          classes={classes}
          canCreateAccount={canCreateAccount}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            setReloadTick((t) => t + 1);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
    </FeaturePage>
  );
}

function AddStudentModal({
  classes,
  canCreateAccount,
  onClose,
  onSaved,
  onUnauthorized,
}: {
  classes: SchoolClass[];
  canCreateAccount: boolean;
  onClose: () => void;
  onSaved: () => void;
  onUnauthorized: () => void;
}) {
  const [mode, setMode] = useState<"new" | "existing">(canCreateAccount ? "new" : "existing");
  const [existingUserId, setExistingUserId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [fathersName, setFathersName] = useState("");
  const [grandFathersname, setGrandFathersname] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("+251911000000");
  const [dob, setDob] = useState("2011-05-01");
  const [sex, setSex] = useState<"male" | "female">("male");
  const [studentId, setStudentId] = useState("HS/2019/");
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [sectionId, setSectionId] = useState(classes[0]?.sections[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectedClass = classes.find((c) => c.id === classId) ?? classes[0] ?? null;

  useEffect(() => {
    if (!classId && classes[0]) {
      setClassId(classes[0].id);
      setSectionId(classes[0].sections[0]?.id ?? "");
    }
  }, [classes, classId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selectedClass || !sectionId) {
      setError("Select a class and section.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      let targetUserId = existingUserId.trim();
      if (mode === "new") {
        const createdUser = await authApi.registerUser({
          username: username.trim(),
          password,
          firstName: firstName.trim(),
          fathersName: fathersName.trim(),
          grandFathersname: grandFathersname.trim(),
          role: "student",
          DOB: dob,
          sex,
          phoneNumber: phoneNumber.trim(),
          subcity: "Bole",
          woreda: 3,
        });
        targetUserId = createdUser.id;
      }
      if (!targetUserId) {
        setError("Enter an existing account User ID.");
        setSaving(false);
        return;
      }
      const chosenSection = selectedClass.sections.find((s) => s.id === sectionId);
      await studentsApi.create({
        userId: targetUserId,
        studentId: studentId.trim(),
        gradeLevel: selectedClass.gradeLevel,
        section: chosenSection?.name ?? "A",
        academicYear: selectedClass.academicYear,
        classId: selectedClass.id,
        sectionId,
      });
      onSaved();
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not add student.");
      if (msg) setError(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-scrim" role="presentation" onClick={onClose}>
      <section className="modal-card student-modal" role="dialog" aria-modal="true" aria-labelledby="add-student-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">NEW STUDENT</p>
            <h2 id="add-student-title">Add student</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        {canCreateAccount && (
          <div className="s2-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === "new"} className={mode === "new" ? "s2-tab s2-tab-active" : "s2-tab"} onClick={() => setMode("new")}>Create account &amp; enroll</button>
            <button type="button" role="tab" aria-selected={mode === "existing"} className={mode === "existing" ? "s2-tab s2-tab-active" : "s2-tab"} onClick={() => setMode("existing")}>Link existing account</button>
          </div>
        )}
        <form className="modal-form" onSubmit={(e) => void submit(e)}>
          <div className="form-grid">
            {mode === "new" ? (
              <>
                <label>First name<input value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></label>
                <label>Father's name<input value={fathersName} onChange={(e) => setFathersName(e.target.value)} required /></label>
                <label>Grandfather's name<input value={grandFathersname} onChange={(e) => setGrandFathersname(e.target.value)} required /></label>
                <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. abel.tesfaye" required /></label>
                <label>Password<input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Upper, lower, digit, symbol" required /></label>
                <label>Phone<input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} required /></label>
                <label>Date of birth<input type="date" value={dob} onChange={(e) => setDob(e.target.value)} required /></label>
                <label>
                  Sex
                  <select value={sex} onChange={(e) => setSex(e.target.value as "male" | "female")}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </label>
              </>
            ) : (
              <label>
                Existing User ID (UUID)
                <input value={existingUserId} onChange={(e) => setExistingUserId(e.target.value)} placeholder="User UUID from administrator" required />
              </label>
            )}
            <label>Student ID<input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="HS/2019/0201" required /></label>
            <label>
              Class
              <select
                value={classId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setClassId(nextId);
                  const nextCls = classes.find((c) => c.id === nextId);
                  setSectionId(nextCls?.sections[0]?.id ?? "");
                }}
                required
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>{cls.name} ({cls.academicYear})</option>
                ))}
              </select>
            </label>
            <label>
              Section
              <select value={sectionId} onChange={(e) => setSectionId(e.target.value)} required>
                {(selectedClass?.sections ?? []).map((sec) => (
                  <option key={sec.id} value={sec.id}>Section {sec.name}</option>
                ))}
              </select>
            </label>
          </div>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button compact" disabled={saving}>{saving ? "Adding…" : "Save student"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function StudentModal({
  student,
  canEdit,
  calendarSystem,
  onClose,
  onSaved,
  onUnauthorized,
}: {
  student: StudentRecord;
  canEdit: boolean;
  calendarSystem: CalendarSystem;
  onClose: () => void;
  onSaved: () => void;
  onUnauthorized: () => void;
}) {
  const [gradeLevel, setGradeLevel] = useState(String(student.gradeLevel));
  const [section, setSection] = useState(student.section);
  const [enrollmentStatus, setEnrollmentStatus] = useState(student.enrollmentStatus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<EnrollmentHistoryResponse | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [moveMode, setMoveMode] = useState<"none" | "transfer_internal" | "transfer_external" | "promotion">("none");
  const [effectiveYear, setEffectiveYear] = useState(student.academicYear);
  const [destClassId, setDestClassId] = useState("");
  const [destSectionId, setDestSectionId] = useState("");
  const [destSchool, setDestSchool] = useState("");
  const [moveReason, setMoveReason] = useState("");
  const [moveSaving, setMoveSaving] = useState(false);
  const [moveNotice, setMoveNotice] = useState("");
  const name = formatPersonName(student.user) || student.studentId;

  useEffect(() => {
    const controller = new AbortController();
    academicsApi
      .getStudentEnrollments(student.id, controller.signal)
      .then((res) => setHistory(res))
      .catch(() => null);
    if (canEdit) {
      academicsApi
        .listClasses(controller.signal)
        .then((rows) => {
          setClasses(rows);
          if (rows[0]) {
            setDestClassId((c) => c || rows[0].id);
            if (rows[0].sections[0]) setDestSectionId((s) => s || rows[0].sections[0].id);
          }
        })
        .catch(() => null);
    }
    return () => controller.abort();
  }, [student.id, canEdit]);

  const selectedDestClass = classes.find((c) => c.id === destClassId) ?? null;

  async function submitMove(event: FormEvent) {
    event.preventDefault();
    if (moveMode === "none") return;
    setMoveSaving(true);
    setError("");
    setMoveNotice("");
    try {
      if (moveMode === "promotion") {
        await academicsApi.promoteStudent(student.id, {
          classId: destClassId,
          sectionId: destSectionId,
          effectiveAcademicYear: effectiveYear.trim(),
          reason: moveReason.trim() || undefined,
        });
        setMoveNotice("Student promoted. Prior enrollment preserved.");
      } else if (moveMode === "transfer_internal") {
        await academicsApi.transferStudent(student.id, {
          type: "transfer_internal",
          classId: destClassId,
          sectionId: destSectionId,
          effectiveAcademicYear: effectiveYear.trim(),
          reason: moveReason.trim() || undefined,
        });
        setMoveNotice("Internal transfer recorded. History preserved.");
      } else {
        await academicsApi.transferStudent(student.id, {
          type: "transfer_external",
          destinationSchool: destSchool.trim(),
          effectiveAcademicYear: effectiveYear.trim(),
          reason: moveReason.trim() || undefined,
        });
        setMoveNotice("External transfer recorded. History preserved.");
      }
      setMoveMode("none");
      setMoveReason("");
      setDestSchool("");
      const updated = await academicsApi.getStudentEnrollments(student.id);
      setHistory(updated);
      onSaved();
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not record transfer or promotion.");
      if (msg) setError(msg);
    } finally {
      setMoveSaving(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await studentsApi.update(student.id, {
        gradeLevel: Number(gradeLevel),
        section: section.trim(),
        enrollmentStatus,
      });
      onSaved();
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not update student.");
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
    <div className="modal-scrim" onClick={onClose}>
      <section className="modal-card student-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">STUDENT PROFILE</p>
            <h2 id="student-modal-title">{name}</h2>
          </div>
          <button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        <form className="modal-form" onSubmit={submit}>
          <div className="form-grid">
            <label>Full name<input value={name} readOnly /></label>
            <label>Student ID<input value={student.studentId} readOnly /></label>
            <label>
              Grade
              <select value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} disabled={!canEdit}>
                <option value="9">Grade 9</option>
                <option value="10">Grade 10</option>
                <option value="11">Grade 11</option>
                <option value="12">Grade 12</option>
              </select>
            </label>
            <label>Section<input value={section} onChange={(e) => setSection(e.target.value)} readOnly={!canEdit} required /></label>
            <label>
              Enrollment status
              <select
                value={enrollmentStatus}
                onChange={(e) => setEnrollmentStatus(e.target.value as StudentRecord["enrollmentStatus"])}
                disabled={!canEdit}
              >
                <option value="active">Active</option>
                <option value="transferred">Transferred</option>
                <option value="graduated">Graduated</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
            </label>
            <label>
              Academic year
              <input value={student.academicYear} readOnly />
              <small className="field-help">Calendar display is set to {calendarSystem}.</small>
            </label>
            {student.guardianName && <label>Primary guardian<input value={student.guardianName} readOnly /></label>}
            {student.guardianPhone && <label>Guardian phone<input value={student.guardianPhone} readOnly /></label>}
          </div>
          {error && <div className="inline-error" role="alert">{error}</div>}
          {canEdit ? (
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
              <button type="submit" className="primary-button compact" disabled={saving}>
                {saving ? "Saving…" : "Save student"}
              </button>
            </div>
          ) : (
            <div className="read-only-note">This profile is read-only for your role.</div>
          )}
        </form>

        {canEdit && (
          <div className="s2-modal-section">
            <div className="s2-section-head">
              <strong>Transfer or promote</strong>
              <div className="s2-pill-row">
                <button type="button" className="secondary-button" onClick={() => setMoveMode(moveMode === "transfer_internal" ? "none" : "transfer_internal")}>Internal transfer</button>
                <button type="button" className="secondary-button" onClick={() => setMoveMode(moveMode === "transfer_external" ? "none" : "transfer_external")}>External transfer</button>
                <button type="button" className="secondary-button" onClick={() => setMoveMode(moveMode === "promotion" ? "none" : "promotion")}>Promote</button>
              </div>
            </div>
            {moveNotice && <div className="info-note" role="status">{moveNotice}</div>}
            {moveMode !== "none" && (
              <form className="s2-move-form" onSubmit={(e) => void submitMove(e)}>
                <div className="form-grid">
                  <label>Effective academic year<input value={effectiveYear} onChange={(e) => setEffectiveYear(e.target.value)} required /></label>
                  {moveMode === "transfer_external" ? (
                    <label>Destination school<input value={destSchool} onChange={(e) => setDestSchool(e.target.value)} placeholder="School name" required /></label>
                  ) : (
                    <>
                      <label>
                        Destination class
                        <select
                          value={destClassId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setDestClassId(nextId);
                            const nextCls = classes.find((c) => c.id === nextId);
                            setDestSectionId(nextCls?.sections[0]?.id ?? "");
                          }}
                          required
                        >
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>{c.name} ({c.academicYear})</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Destination section
                        <select value={destSectionId} onChange={(e) => setDestSectionId(e.target.value)} required>
                          {(selectedDestClass?.sections ?? []).map((sec) => (
                            <option key={sec.id} value={sec.id}>Section {sec.name}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  <label>Reason (optional)<input value={moveReason} onChange={(e) => setMoveReason(e.target.value)} placeholder="Reason for change" /></label>
                </div>
                <div className="modal-actions">
                  <button type="button" className="secondary-button" onClick={() => setMoveMode("none")}>Cancel</button>
                  <button type="submit" className="primary-button compact" disabled={moveSaving}>
                    {moveSaving ? "Recording…" : moveMode === "promotion" ? "Confirm promotion" : "Confirm transfer"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <div className="s2-modal-section">
          <strong>Enrollment history</strong>
          {!history || (history.enrollments.length === 0 && history.transfers.length === 0) ? (
            <p className="field-help">No historical enrollments recorded yet.</p>
          ) : (
            <div className="s2-timeline">
              {history.enrollments.map((enr) => (
                <div className="s2-timeline-item" key={enr.id}>
                  <strong>{enr.academicYear} · {enr.class?.name ?? "Class"} · Sec {enr.section?.name ?? "—"}</strong>
                  <span className={`status-chip ${enr.status === "active" ? "status-active" : "status-late"}`}>{enr.status}</span>
                </div>
              ))}
              {history.transfers.map((tr) => (
                <div className="s2-timeline-item" key={tr.id}>
                  <strong>{tr.type.replace("_", " ")} ({tr.effectiveAcademicYear})</strong>
                  <span>
                    {tr.fromClass?.name ?? "—"} → {tr.destinationSchool ?? tr.toClass?.name ?? "—"}
                    {tr.reason ? ` · ${tr.reason}` : ""}
                  </span>
                  <small>{formatPersonName(tr.recordedBy) || tr.recordedBy?.username || "Staff"} · {formatDate(new Date(tr.recordedAt), calendarSystem)}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function TeacherAttendanceScreen({
  calendarSystem,
  onUnauthorized,
}: {
  calendarSystem: CalendarSystem;
  setCalendarSystem?: (system: CalendarSystem) => void;
  onUnauthorized: () => void;
}) {
  const [searchParams] = useSearchParams();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState(searchParams.get("classId") ?? "");
  const [date, setDate] = useState(() => searchParams.get("date") || isoDate(todayInAddis()));
  const debouncedClassId = useDebouncedValue(selectedClassId, 200);
  const debouncedDate = useDebouncedValue(date, 200);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [hasExisting, setHasExisting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [error, setError] = useState("");

  const draftKey = selectedClassId && date ? `owlrn-attendance-draft:${selectedClassId}:${date}` : "";

  useEffect(() => {
    const controller = new AbortController();
    academicsApi
      .listClasses(controller.signal)
      .then((rows) => {
        setClasses(rows);
        if (rows[0]) setSelectedClassId((curr) => curr || rows[0].id);
        else setLoading(false);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load assigned classes.");
        if (msg) setError(msg);
        setLoading(false);
      });
    return () => controller.abort();
  }, [onUnauthorized]);

  useEffect(() => {
    if (!debouncedClassId || !debouncedDate) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setSavedMessage("");

    Promise.all([
      academicsApi.getRoster(debouncedClassId, controller.signal),
      attendanceApi.getClassAttendance(
        debouncedClassId,
        { date: debouncedDate },
        controller.signal,
      ),
    ])
      .then(([rosterRows, existingRows]) => {
        setRoster(rosterRows);
        setHasExisting(existingRows.length > 0);
        const existingMap = new Map(existingRows.map((row) => [row.studentId, formatStatusLabel(row.status)]));
        let draftMarks: Record<string, AttendanceStatus> = {};
        let draftNotes: Record<string, string> = {};
        try {
          const rawDraft = window.localStorage.getItem(
            `owlrn-attendance-draft:${debouncedClassId}:${debouncedDate}`,
          );
          if (rawDraft && existingRows.length === 0) {
            const parsed = JSON.parse(rawDraft) as { marks?: Record<string, AttendanceStatus>; notes?: Record<string, string> };
            draftMarks = parsed.marks ?? {};
            draftNotes = parsed.notes ?? {};
          }
        } catch {
          // Ignore malformed local draft
        }

        const nextMarks: Record<string, AttendanceStatus> = {};
        for (const entry of rosterRows) {
          nextMarks[entry.studentId] = existingMap.get(entry.studentId) ?? draftMarks[entry.studentId] ?? "Present";
        }
        setMarks(nextMarks);
        setNotes(draftNotes);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load roster.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedClassId, debouncedDate, onUnauthorized]);

  useEffect(() => {
    if (!draftKey || roster.length === 0 || hasExisting) return;
    window.localStorage.setItem(draftKey, JSON.stringify({ marks, notes }));
  }, [draftKey, roster.length, hasExisting, marks, notes]);

  function markAll(status: AttendanceStatus) {
    setSavedMessage("");
    setMarks(Object.fromEntries(roster.map((entry) => [entry.studentId, status])));
  }

  async function save() {
    if (!selectedClassId || roster.length === 0) return;
    setSaving(true);
    setError("");
    setSavedMessage("");
    try {
      const result = await attendanceApi.record({
        classId: selectedClassId,
        date,
        allowUpdate: hasExisting,
        records: roster.map((entry) => {
          const reason = (notes[entry.studentId] ?? "").trim();
          return {
            studentId: entry.studentId,
            status: toBackendStatus(marks[entry.studentId] ?? "Present"),
            ...(reason ? { reason } : {}),
          };
        }),
      });
      setHasExisting(true);
      if (draftKey) window.localStorage.removeItem(draftKey);
      setSavedMessage(`Saved (${result.recorded} recorded, ${result.updated} updated).`);
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not save attendance.");
      if (msg) setError(msg);
    } finally {
      setSaving(false);
    }
  }

  const displayDate = date ? new Date(`${date}T12:00:00Z`) : todayInAddis();

  return (
    <FeaturePage title="Take attendance" description="Mark your assigned class and save directly to the school record.">
      <div className="attendance-toolbar">
        <label className="filter-select">
          <span>Assigned class</span>
          <select value={selectedClassId} onChange={(event) => setSelectedClassId(event.target.value)}>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>{cls.name} ({cls.academicYear})</option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span>Date</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <div className="date-readout">
          <span>Display</span>
          <strong>{formatDate(displayDate, calendarSystem)}</strong>
        </div>
        <button className="secondary-button" onClick={() => markAll("Present")}>Mark all present</button>
        <button className="secondary-button" onClick={() => markAll("Absent")}>Mark all absent</button>
      </div>
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className={`attendance-panel-list panel ${loading ? "is-loading" : ""}`}>
        <div className="attendance-head">
          <strong>Student</strong>
          <strong>Note</strong>
          <strong>Status</strong>
        </div>
        {roster.length === 0 && !loading ? (
          <div className="empty-panel">No enrolled students found for this class.</div>
        ) : (
          roster.map((entry) => {
            const name = formatPersonName(entry.student?.user) || entry.student?.studentId || entry.studentId;
            const code = entry.student?.studentId ?? entry.studentId;
            return (
              <div className="attendance-row" key={entry.studentId}>
                <div className="student-mini">
                  <span className="student-avatar small">{initialsFor(name)}</span>
                  <div><strong>{name}</strong><small>{code}</small></div>
                </div>
                <input
                  type="text"
                  className="attendance-note-input"
                  placeholder="Optional note"
                  aria-label={`Note for ${name}`}
                  value={notes[entry.studentId] ?? ""}
                  onChange={(event) => {
                    setNotes((curr) => ({ ...curr, [entry.studentId]: event.target.value }));
                    setSavedMessage("");
                  }}
                />
                <div className="mark-toggle" role="group" aria-label={`Attendance for ${name}`}>
                  {ATTENDANCE_STATUSES.map((status) => (
                    <button
                      type="button"
                      key={status}
                      className={marks[entry.studentId] === status ? "selected" : ""}
                      onClick={() => {
                        setMarks((current) => ({ ...current, [entry.studentId]: status }));
                        setSavedMessage("");
                      }}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="attendance-actions">
        {savedMessage ? (
          <div className="save-confirmation"><Check size={15} /> {savedMessage}</div>
        ) : (
          <span>{hasExisting ? "Editing saved records (changes are audit logged)" : "Draft auto-saved on this device"}</span>
        )}
        <button className="primary-button compact" disabled={saving || roster.length === 0} onClick={() => void save()}>
          {saving ? "Saving…" : "Save attendance"}
        </button>
      </div>
    </FeaturePage>
  );
}

function summarizeDayMarker(records: AttendanceRecord[]): AttendanceStatus | null {
  if (records.length === 0) return null;
  if (records.some((r) => r.status === "ABSENT")) return "Absent";
  if (records.some((r) => r.status === "LATE")) return "Late";
  if (records.some((r) => r.status === "EXCUSED")) return "Excused";
  return "Present";
}

export function AttendanceHistoryScreen({
  user,
  role,
  calendarSystem,
  onUnauthorized,
}: {
  user?: AuthUser;
  role: Role;
  calendarSystem: CalendarSystem;
  setCalendarSystem?: (system: CalendarSystem) => void;
  onUnauthorized: () => void;
}) {
  const navigate = useNavigate();
  const canCorrect = Boolean(user?.permissions?.includes("attendance:correct") || role === "Teacher");
  const [month, setMonth] = useState(() => todayInAddis());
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

  return (
    <FeaturePage className={role === "Teacher" ? "teacher-attendance-history" : undefined} title="Attendance calendar" description="Scan class attendance by day, open a date, and review each roll.">
      <div className="calendar-toolbar">
        {role !== "Student" && (
          <label className="filter-select">
            <span>Class</span>
            <select value={selectedClassId} onChange={(event) => setSelectedClassId(event.target.value)}>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>{cls.name} ({cls.academicYear})</option>
              ))}
            </select>
          </label>
        )}
        <span className="calendar-scope">
          {loading ? "Updating…" : `${records.length} record${records.length === 1 ? "" : "s"} in view · Dates shown in ${calendarSystem === "ethiopian" ? "Ethiopian (EC)" : "Gregorian (GC)"}`}
        </span>
      </div>
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className={`history-layout ${loading ? "is-loading" : ""}`}>
        <section className="history-calendar panel" aria-label="Attendance calendar">
          <div className="calendar-heading">
            <div>
              <p className="eyebrow">MONTH VIEW</p>
              <h2>{formatMonthHeading(month, calendarSystem)}</h2>
              <p>Choose a day to inspect the roll.</p>
            </div>
            <div className="calendar-nav">
              <button className="icon-button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button>
              <button className="icon-button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="calendar-grid calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-grid calendar-days">
            {cells.map((cell) => {
              const marker = summarizeDayMarker(recordsByDay.get(cell.isoDate) ?? []);
              const selected = cell.isoDate === selectedISO;
              return (
                <button
                  key={cell.isoDate}
                  className={`calendar-day ${cell.inMonth ? "" : "calendar-day-muted"} ${selected ? "calendar-day-selected" : ""} ${cell.isToday ? "calendar-day-today" : ""}`}
                  aria-label={`${formatDate(cell.date, calendarSystem)}: ${marker ?? "No class"}`}
                  aria-pressed={selected}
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
          <h2>{formatDate(selectedDate, calendarSystem, { weekday: true })}</h2>
          <p className="day-detail-caption">{role === "Student" ? "My record" : selectedClassName}</p>
          <div className="day-stats">
            <div><strong>{selectedCounts.Present}</strong><span>Present</span></div>
            <div><strong>{selectedCounts.Absent}</strong><span>Absent</span></div>
            <div><strong>{selectedCounts.Late}</strong><span>Late</span></div>
            <div><strong>{selectedCounts.Excused}</strong><span>Excused</span></div>
          </div>
          <h3>Class roll</h3>
          {role === "Teacher" && selectedClassId && (
            <button
              type="button"
              className="secondary-button"
              style={{ marginBottom: 10 }}
              onClick={() => navigate(`/attendance?classId=${encodeURIComponent(selectedClassId)}&date=${encodeURIComponent(selectedISO)}`)}
            >
              Take / edit attendance for this day
            </button>
          )}
          <div className="day-roll">
            {selectedRows.length === 0 ? (
              <div className="empty-panel">No attendance recorded for this date.</div>
            ) : (
              selectedRows.map((row) => {
                const status = formatStatusLabel(row.status);
                const name = formatPersonName(row.student?.user) || row.student?.studentId || row.studentId;
                return (
                  <div className="day-roll-row" key={row.id}>
                    <span className="day-roll-name"><i className={`attendance-marker marker-${status.toLowerCase()}`} />{name}</span>
                    <span className="s2-roll-actions">
                      <span className={statusChipClass(status)}>{status}</span>
                      {role !== "Student" && (
                        <button type="button" className="s2-mini-btn" onClick={() => void openHistory(row)}>History</button>
                      )}
                      {canCorrect && role !== "Student" && (
                        <button
                          type="button"
                          className="s2-mini-btn"
                          onClick={() => {
                            setCorrecting(row);
                            setCorrectionStatus(status);
                            setCorrectionReason("");
                            setCorrectionError("");
                          }}
                        >
                          Correct
                        </button>
                      )}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {correcting && (
        <div className="modal-scrim" role="presentation" onClick={() => setCorrecting(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="correct-attendance-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">ATTENDANCE CORRECTION</p>
                <h2 id="correct-attendance-title">{formatPersonName(correcting.student?.user) || "Student"}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setCorrecting(null)}><X size={18} /></button>
            </div>
            <form className="modal-form" onSubmit={(e) => void submitCorrection(e)}>
              <label>
                New status
                <select value={correctionStatus} onChange={(e) => setCorrectionStatus(e.target.value as AttendanceStatus)}>
                  {ATTENDANCE_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </label>
              <label>
                Reason for correction (required)
                <textarea
                  rows={3}
                  value={correctionReason}
                  onChange={(e) => {
                    setCorrectionReason(e.target.value);
                    setCorrectionError("");
                  }}
                  placeholder="Explain why this saved record is being changed"
                />
              </label>
              {correctionError && <div className="inline-error" role="alert">{correctionError}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setCorrecting(null)}>Cancel</button>
                <button type="submit" className="primary-button compact" disabled={correctionSaving}>
                  {correctionSaving ? "Saving…" : "Save correction"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {auditTarget && (
        <div className="modal-scrim" role="presentation" onClick={() => setAuditTarget(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="audit-history-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">AUDIT TIMELINE</p>
                <h2 id="audit-history-title">{formatPersonName(auditTarget.student?.user) || "Attendance record"}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setAuditTarget(null)}><X size={18} /></button>
            </div>
            {auditRows.length === 0 ? (
              <div className="empty-panel">No audit entries found.</div>
            ) : (
              <div className="s2-timeline">
                {auditRows.map((entry) => (
                  <div className="s2-timeline-item" key={entry.id}>
                    <strong>{entry.previousStatus ? `${formatStatusLabel(entry.previousStatus)} → ` : "Initial: "}{formatStatusLabel(entry.newStatus)}</strong>
                    <span>{entry.reason || "No reason provided"}</span>
                    <small>
                      {formatPersonName(entry.changedBy) || entry.changedBy?.username || "Staff"} ·{" "}
                      {formatDate(new Date(entry.changedAt), calendarSystem)}{" "}
                      {new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" }).format(new Date(entry.changedAt))}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </FeaturePage>
  );
}

export function GuardiansScreen({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [links, setLinks] = useState<GuardianLink[]>([]);
  const [infoMessage, setInfoMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    studentsApi
      .search({ q: debouncedSearch.trim() || undefined, page: 1, limit: 10 }, controller.signal)
      .then((res) => {
        setStudents(res.items);
        setSelectedStudent((curr) => curr ?? res.items[0] ?? null);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load students.");
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [debouncedSearch, onUnauthorized]);

  useEffect(() => {
    if (!selectedStudent) return;
    const controller = new AbortController();
    guardiansApi
      .getLinksForStudent(selectedStudent.id, controller.signal)
      .then((rows) => setLinks(rows))
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load guardian links.");
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [selectedStudent, onUnauthorized]);

  async function verify(linkId: string) {
    try {
      const updated = await guardiansApi.verifyLink(linkId);
      setLinks((curr) => curr.map((l) => (l.id === linkId ? { ...l, isVerified: updated.isVerified } : l)));
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not verify link.");
      if (msg) setError(msg);
    }
  }

  async function toggleNotifications(link: GuardianLink) {
    try {
      const updated = await guardiansApi.setNotifications(link.id, !link.notificationsEnabled);
      setLinks((curr) =>
        curr.map((l) => (l.id === link.id ? { ...l, notificationsEnabled: updated.notificationsEnabled } : l)),
      );
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not update preference.");
      if (msg) setError(msg);
    }
  }

  return (
    <FeaturePage title="Guardian links" description="Manage verified parent-student relationships and notification preferences.">
      <div className="feature-toolbar">
        <label className="feature-search">
          <Search size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student" />
        </label>
        <label className="filter-select">
          <span>Student</span>
          <select
            value={selectedStudent?.id ?? ""}
            onChange={(e) => setSelectedStudent(students.find((s) => s.id === e.target.value) ?? null)}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>{formatPersonName(s.user)} ({s.studentId})</option>
            ))}
          </select>
        </label>
      </div>
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      {infoMessage && <div className="info-note" role="status" style={{ marginBottom: 12 }}>{infoMessage}</div>}
      <section className="guardian-layout">
        {selectedStudent && (
          <div className="guardian-student panel">
            <p className="eyebrow">SELECTED STUDENT</p>
            <div className="student-profile-line">
              <span className="student-avatar">{initialsFor(formatPersonName(selectedStudent.user))}</span>
              <div>
                <strong>{formatPersonName(selectedStudent.user)}</strong>
                <small>{selectedStudent.studentId} · Grade {selectedStudent.gradeLevel}{selectedStudent.section}</small>
              </div>
            </div>
          </div>
        )}
        {links.length === 0 ? (
          <div className="panel empty-panel">No guardian links found for this student.</div>
        ) : (
          links.map((link) => {
            const guardianName = formatPersonName(link.guardian?.user) || "Guardian";
            const phone = link.guardian?.emergencyPhone ?? link.guardian?.user?.phoneNumber ?? "—";
            return (
              <div className="guardian-card panel" key={link.id}>
                <div className="guardian-card-head">
                  <span className="guardian-icon"><Users size={18} /></span>
                  <div>
                    <strong>{guardianName}</strong>
                    <small>{link.relationship} · {phone}</small>
                  </div>
                </div>
                <div className="preference-row">
                  <div><strong>Relationship verified</strong><small>Identity and consent confirmed</small></div>
                  <button
                    className={`toggle-switch ${link.isVerified ? "toggle-on" : ""}`}
                    aria-label="Verify relationship"
                    onClick={() => {
                      if (link.isVerified) {
                        setInfoMessage(`${guardianName} is already verified for this student.`);
                        return;
                      }
                      setInfoMessage("");
                      void verify(link.id);
                    }}
                  >
                    <span />
                  </button>
                </div>
                <div className="preference-row">
                  <div><strong>Absence notifications</strong><small>Notify when attendance is marked absent</small></div>
                  <button
                    className={`toggle-switch ${link.notificationsEnabled ? "toggle-on" : ""}`}
                    aria-label="Toggle absence notifications"
                    onClick={() => void toggleNotifications(link)}
                  >
                    <span />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </FeaturePage>
  );
}

export function NotificationsScreen({
  user,
  role,
  calendarSystem = "ethiopian",
  onUnauthorized,
}: {
  user: AuthUser;
  role: Role;
  calendarSystem?: CalendarSystem;
  onUnauthorized: () => void;
}) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [links, setLinks] = useState<GuardianLink[]>([]);
  const [selectedNotif, setSelectedNotif] = useState<NotificationRecord | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    notificationsApi
      .listForRecipient(user.id, controller.signal)
      .then((rows) => setNotifications(rows))
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load notifications.");
        if (msg) setError(msg);
      });
    if (role === "Parent") {
      guardiansApi
        .getMyLinks(controller.signal)
        .then((rows) => setLinks(rows))
        .catch(() => null);
    }
    return () => controller.abort();
  }, [user.id, role, onUnauthorized]);

  async function toggleLink(link: GuardianLink) {
    try {
      const updated = await guardiansApi.setNotifications(link.id, !link.notificationsEnabled);
      setLinks((curr) =>
        curr.map((l) => (l.id === link.id ? { ...l, notificationsEnabled: updated.notificationsEnabled } : l)),
      );
    } catch (err) {
      const msg = handleApiError(err, onUnauthorized, "Could not update preference.");
      if (msg) setError(msg);
    }
  }

  return (
    <FeaturePage title="Notifications" description="Review absence alerts and manage notification preferences.">
      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      {links.length > 0 && (
        <div className="notification-settings panel" style={{ marginBottom: 16 }}>
          {links.map((link) => (
            <div className="preference-row" key={link.id}>
              <span className="guardian-icon"><Bell size={18} /></span>
              <div>
                <strong>{formatPersonName(link.student?.user) || "Linked learner"}</strong>
                <small>Receive absence alerts</small>
              </div>
              <button
                className={`toggle-switch ${link.notificationsEnabled ? "toggle-on" : ""}`}
                aria-label="Toggle absence alerts"
                onClick={() => void toggleLink(link)}
              >
                <span />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="data-table-wrap panel">
        {notifications.length === 0 ? (
          <div className="empty-panel">No notifications yet.</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Message</th><th>Channel</th><th>Sent</th></tr></thead>
            <tbody>
              {notifications.map((item) => (
                <tr key={item.id} className="clickable-row" onClick={() => setSelectedNotif(item)}>
                  <td>{item.message}</td>
                  <td><span className="role-chip">{item.channel}</span></td>
                  <td>{formatDate(new Date(item.sentAt), calendarSystem)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {selectedNotif && (
        <div className="modal-scrim" role="presentation" onClick={() => setSelectedNotif(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="notif-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">NOTIFICATION</p>
                <h2 id="notif-modal-title">{selectedNotif.channel} update</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setSelectedNotif(null)}><X size={18} /></button>
            </div>
            <p style={{ margin: "0 0 12px", fontSize: 13, lineHeight: 1.5 }}>{selectedNotif.message}</p>
            <small className="field-help">{formatDate(new Date(selectedNotif.sentAt), calendarSystem, { weekday: true })}</small>
            <div className="modal-actions" style={{ marginTop: 14 }}>
              <button type="button" className="primary-button compact" onClick={() => setSelectedNotif(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </FeaturePage>
  );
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

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      studentsApi.search({ page: 1, limit: 1 }, controller.signal),
      academicsApi.listClasses(controller.signal),
      attendanceApi.getDailySummary(todayIso, controller.signal),
    ])
      .then(([studentsRes, classesRes, dailyRes]) => {
        setTotalStudents(studentsRes.total);
        setTotalClasses(classesRes.length);
        setSummary(dailyRes);
      })
      .catch((err) => {
        const msg = handleApiError(err, onUnauthorized, "Could not load report summaries.");
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [todayIso, onUnauthorized]);

  const rate =
    summary.total > 0
      ? `${Math.round(((summary.presentCount + summary.lateCount + summary.excusedCount) / summary.total) * 100)}%`
      : "—";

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

function FeaturePage({ title, description, children, className }: { title: string; description: string; children: ReactNode; className?: string }) {
  return (
    <section className={className ? `feature-page ${className}` : "feature-page"}>
      <div className="feature-heading">
        <p className="eyebrow">WORKSPACE</p>
        <h1>{title}<span className="greeting-period">.</span></h1>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}
