import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  ArrowRight,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatDate, formatMonthHeading, formatWeekday, getMonthCalendar, isoDate, shiftCalendarMonth, todayInAddis, type CalendarSystem } from "./utils/calendar";

type Role = "Administrator" | "Office Clerk" | "Teacher" | "Student" | "Parent";

export function LandingPage({ onLogin, onSignUp }: { onLogin: () => void; onSignUp: () => void }) {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <a className="owler-brand" href="/" aria-label="Owlrn home"><span className="owler-mark"><GraduationCap size={19} /></span><span>Owlrn</span></a>
        <nav aria-label="Public navigation"><a href="#platform">Platform</a><a href="#for-schools">For schools</a></nav>
        <div className="landing-actions"><button className="landing-signin" onClick={onLogin}>Sign in</button><button className="landing-cta" onClick={onSignUp}>Get started <ArrowRight size={15} /></button></div>
      </header>
      <section className="landing-hero" id="platform">
        <img className="landing-photo" src="/owler-classroom.jpg" alt="Students learning together in a classroom" />
        <div className="landing-shade" />
        <div className="landing-copy">
          <span className="landing-kicker"><i /> SCHOOL, IN BETTER RHYTHM</span>
          <h1>Owlrn</h1>
          <p>One clear place for the people, learning, and everyday work that make a school.</p>
          <div className="landing-hero-actions"><button className="landing-cta landing-cta-light" onClick={onLogin}>Open your workspace <ArrowRight size={16} /></button><button className="landing-text-link" onClick={onSignUp}>Create an account</button></div>
          <div className="landing-proof"><span><Check size={14} /> Role-aware workspace</span><span><Check size={14} /> Local calendar support</span><span><Check size={14} /> Designed for school teams</span></div>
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

const syntheticStudents = [
  { id: "HS/2019/0412", name: "Mekdes Alemayehu", grade: "Grade 9", section: "A", guardian: "Selam Alemayehu", status: "Active" },
  { id: "HS/2019/0187", name: "Nahom Tesfaye", grade: "Grade 9", section: "B", guardian: "Hanna Tesfaye", status: "Active" },
  { id: "HS/2019/0633", name: "Liya Bekele", grade: "Grade 10", section: "A", guardian: "Biruk Bekele", status: "Active" },
  { id: "HS/2019/0276", name: "Samuel Girma", grade: "Grade 8", section: "C", guardian: "Rahel Girma", status: "Review" },
];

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
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!username.trim() || password.length < 8) {
      setError("Enter a username and a password with at least 8 characters.");
      return;
    }
    setError("");
    onLogin(role);
    navigate("/dashboard", { replace: true });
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
        <p className="login-intro">Sign in to your role-specific workspace.</p>
        <form onSubmit={submit} noValidate>
          <label>Username<input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" placeholder="name@school.edu" /></label>
          <div className="password-group"><label htmlFor="login-password">Password</label><span className="password-field"><input id="login-password" type={passwordVisible ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="At least 8 characters" /><button type="button" className="password-toggle" aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible(!passwordVisible)}>{passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></div>
          <label>Demo role<select value={role} onChange={(event) => setRole(event.target.value as Role)}><option>Administrator</option><option>Office Clerk</option><option>Teacher</option><option>Student</option><option>Parent</option></select></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button" type="submit">Sign in</button>
        </form>
        <div className="login-footer"><ShieldCheck size={14} /> Demo sign-in only · no real account is created</div>
        <p className="auth-switch">New to Owlrn? <a href="/signup">Create an account</a></p>
      </section>
    </main>
  );
}

export function SignUpScreen({ onLogin }: { onLogin: (role: Role, name: string) => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !email.includes("@") || password.length < 8) {
      setError("Add your name, a valid email address, and a password of at least 8 characters.");
      return;
    }
    setError("");
    onLogin("Teacher", name.trim());
    navigate("/dashboard", { replace: true });
  }

  return (
    <main className="login-page signup-page">
      <section className="login-brand"><div className="login-brand-mark"><GraduationCap size={26} /></div><strong>Owlrn</strong><span>School, in better rhythm.</span></section>
      <section className="login-card" aria-labelledby="signup-title">
        <p className="eyebrow">JOIN YOUR SCHOOL WORKSPACE</p><h1 id="signup-title">Make room to learn.</h1><p className="login-intro">Create a demo account to explore Owlrn.</p>
        <form onSubmit={submit} noValidate>
          <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Your name" /></label>
          <label>School email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@school.edu" /></label>
          <div className="password-group"><label htmlFor="signup-password">Password</label><span className="password-field"><input id="signup-password" type={passwordVisible ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" placeholder="At least 8 characters" /><button type="button" className="password-toggle" aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible(!passwordVisible)}>{passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button" type="submit">Create demo account</button>
        </form>
        <div className="login-footer"><ShieldCheck size={14} /> Demo only · this does not create a real account</div>
        <p className="auth-switch">Already have a workspace? <a href="/login">Sign in</a></p>
      </section>
    </main>
  );
}

export function ProfileScreen({ name, role, onSave }: { name: string; role: Role; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(false);
  return <FeaturePage title="Your profile" description="Manage the name and role shown in your Owlrn workspace.">
    <section className="profile-layout panel"><div className="profile-summary"><span className="profile-avatar">{value.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><div><strong>{value || "Your name"}</strong><small>{role} · Horizon Secondary</small></div></div><form className="profile-form" onSubmit={(event) => { event.preventDefault(); onSave(value.trim()); setSaved(true); }}><label>Display name<input value={value} onChange={(event) => { setValue(event.target.value); setSaved(false); }} required /></label><label>Role<input value={role} readOnly /></label><div className="modal-actions"><span className="profile-feedback" role="status">{saved ? "Profile updated" : "Changes are saved on this device"}</span><button className="primary-button compact" type="submit">Save profile</button></div></form></section>
  </FeaturePage>;
}

export function AdminUsersScreen() {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<(typeof syntheticUsers)[number] | null>(null);
  const users = syntheticUsers.filter((user) => `${user.name} ${user.username}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <FeaturePage title="User management" description="Create accounts and control role access.">
      <div className="feature-toolbar"><label className="feature-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search users" /></label><button className="primary-button compact" onClick={() => setEditing({ name: "", username: "", role: "Teacher", status: "Active" })}><Plus size={15} /> Create user</button></div>
      <div className="data-table-wrap panel"><table className="data-table"><thead><tr><th>User</th><th>Username</th><th>Role</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{users.map((user) => <tr key={user.username}><td><strong>{user.name}</strong></td><td>{user.username}</td><td><span className="role-chip">{user.role}</span></td><td><span className={`status-chip ${user.status === "Active" ? "status-active" : "status-inactive"}`}>{user.status}</span></td><td><button className="table-action" aria-label={`Edit ${user.name}`} onClick={() => setEditing(user)}><Pencil size={15} /></button></td></tr>)}</tbody></table></div>
      {editing && <UserModal user={editing} onClose={() => setEditing(null)} />}
    </FeaturePage>
  );
}

function UserModal({ user, onClose }: { user: (typeof syntheticUsers)[number]; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(true);
  }
  return <div className="modal-scrim" role="presentation"><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="user-modal-title"><div className="modal-heading"><div><p className="eyebrow">ACCOUNT</p><h2 id="user-modal-title">{user.name ? "Edit user" : "Create user"}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>{saved ? <div className="success-state"><span><Check size={20} /></span><strong>User saved</strong><p>Changes are ready for the backend account service.</p><button className="primary-button compact" onClick={onClose}>Done</button></div> : <form className="modal-form" onSubmit={submit}><label>Full name<input defaultValue={user.name} required /></label><label>Username<input defaultValue={user.username} required /></label><label>Role<select defaultValue={user.role}><option>Administrator</option><option>Office Clerk</option><option>Teacher</option><option>Student</option><option>Parent</option></select></label><label>Password<input type="password" minLength={8} defaultValue="" placeholder="At least 8 characters" /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button compact">Save user</button></div></form>}</section></div>;
}

export function StudentScreen({ role, calendarSystem }: { role: Role; calendarSystem: CalendarSystem }) {
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState("All grades");
  const [selected, setSelected] = useState<(typeof syntheticStudents)[number] | null>(null);
  const students = useMemo(() => syntheticStudents.filter((student) => `${student.name} ${student.id}`.toLowerCase().includes(query.toLowerCase()) && (grade === "All grades" || student.grade === grade)), [query, grade]);
  const canRegister = role === "Administrator" || role === "Office Clerk";

  return (
    <FeaturePage title="Students" description="Search permitted records and manage class placement.">
      <div className="feature-toolbar"><label className="feature-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or student ID" /></label><label className="filter-select"><span>Grade</span><select value={grade} onChange={(event) => setGrade(event.target.value)}><option>All grades</option><option>Grade 8</option><option>Grade 9</option><option>Grade 10</option></select></label>{canRegister && <button className="primary-button compact" onClick={() => setSelected({ id: "", name: "", grade: "Grade 9", section: "A", guardian: "", status: "Active" })}><Plus size={15} /> Register student</button>}</div>
      <div className="student-grid">{students.map((student) => <article className="student-card panel" key={student.id}><div className="student-avatar">{student.name.split(" ").map((part) => part[0]).join("")}</div><div className="student-copy"><strong>{student.name}</strong><span>{student.id}</span><small>{student.grade} · Section {student.section}</small></div><button className="table-action" aria-label={`View ${student.name}`} onClick={() => setSelected(student)}><ChevronDown size={16} /></button></article>)}</div>
      {selected && <StudentModal student={selected} canEdit={canRegister} calendarSystem={calendarSystem} onClose={() => setSelected(null)} />}
    </FeaturePage>
  );
}

function StudentModal({ student, canEdit, calendarSystem, onClose }: { student: (typeof syntheticStudents)[number]; canEdit: boolean; calendarSystem: CalendarSystem; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  const isNew = !student.id;
  return (
    <div className="modal-scrim">
      <section className="modal-card student-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title">
        <div className="modal-heading"><div><p className="eyebrow">STUDENT PROFILE</p><h2 id="student-modal-title">{isNew ? "Register student" : student.name}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        {saved ? <div className="success-state"><span><Check size={20} /></span><strong>Student saved</strong><p>The demo record is ready for backend persistence.</p><button className="primary-button compact" onClick={onClose}>Done</button></div> : (
          <form className="modal-form" onSubmit={(event) => { event.preventDefault(); setSaved(true); }}>
            <div className="form-grid">
              <label>Full name<input defaultValue={student.name} required /></label>
              <label>Student ID<input defaultValue={student.id} placeholder="HS/YYYY/####" required /></label>
              <label>Grade<select defaultValue={student.grade}><option>Grade 8</option><option>Grade 9</option><option>Grade 10</option></select></label>
              <label>Section<select defaultValue={student.section}><option>A</option><option>B</option><option>C</option></select></label>
              <label>Date of birth (Gregorian)<input type="date" /><small className="field-help">Stored as Gregorian; other dates display in {calendarSystem}.</small></label>
              <label>Phone<input type="tel" defaultValue="+251 900 000 000" pattern="^(\\+251|09|07)[0-9 +()-]+$" /></label>
            </div>
            {canEdit ? <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button compact">Save student</button></div> : <div className="read-only-note">This profile is read-only for the current role.</div>}
          </form>
        )}
      </section>
    </div>
  );
}

export function TeacherAttendanceScreen({ calendarSystem, setCalendarSystem }: { calendarSystem: CalendarSystem; setCalendarSystem: (system: CalendarSystem) => void }) {
  const [selectedClass, setSelectedClass] = useState("Grade 9A");
  const [marks, setMarks] = useState<Record<string, string>>(() => Object.fromEntries(syntheticStudents.map((student) => [student.id, "Present"])));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    localStorage.setItem("hsms-attendance-draft", JSON.stringify({ selectedClass, marks }));
  }, [selectedClass, marks]);

  function markAll(status: string) {
    setSaved(false);
    setMarks(Object.fromEntries(syntheticStudents.map((student) => [student.id, status])));
  }

  return <FeaturePage title="Take attendance" description="Mark your assigned class and preserve the draft locally."><div className="attendance-toolbar"><label className="filter-select"><span>Assigned class</span><select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)}><option>Grade 9A</option><option>Grade 9B</option></select></label><div className="date-readout"><span>Date</span><strong>{formatDate(todayInAddis(), calendarSystem)}</strong></div><CalendarModeSwitch value={calendarSystem} onChange={setCalendarSystem} /><button className="secondary-button" onClick={() => markAll("Present")}>Mark all present</button><button className="secondary-button" onClick={() => markAll("Absent")}>Mark all absent</button></div><div className="attendance-panel-list panel"><div className="attendance-head"><strong>Student</strong><strong>Status</strong></div>{syntheticStudents.map((student) => <div className="attendance-row" key={student.id}><div className="student-mini"><span className="student-avatar small">{student.name.split(" ").map((part) => part[0]).join("")}</span><div><strong>{student.name}</strong><small>{student.id}</small></div></div><div className="mark-toggle" role="group" aria-label={`Attendance for ${student.name}`}>{["Present", "Absent", "Late"].map((status) => <button key={status} className={marks[student.id] === status ? "selected" : ""} onClick={() => { setMarks((current) => ({ ...current, [student.id]: status })); setSaved(false); }}>{status}</button>)}</div></div>)}</div><div className="attendance-actions">{saved ? <div className="save-confirmation"><Check size={15} /> Attendance saved</div> : <span>Draft saved on this device</span>}<button className="primary-button compact" onClick={() => setSaved(true)}>Save attendance</button></div></FeaturePage>;
}

export function AttendanceHistoryScreen({ role, calendarSystem, setCalendarSystem }: { role: Role; calendarSystem: CalendarSystem; setCalendarSystem: (system: CalendarSystem) => void }) {
  const [month, setMonth] = useState(() => new Date());
  const [selectedISO, setSelectedISO] = useState(() => isoDate(todayInAddis()));
  const [selectedClass, setSelectedClass] = useState("All classes");
  const cells = useMemo(() => getMonthCalendar(month, calendarSystem), [month, calendarSystem]);
  const rows = role === "Student" ? syntheticStudents.slice(0, 1) : syntheticStudents;
  const selectedDate = new Date(`${selectedISO}T12:00:00Z`);
  const selectedStatus = statusForDay(selectedDate);
  const weekdays = Array.from({ length: 7 }, (_, index) => formatWeekday(new Date(Date.UTC(2024, 0, index + 1, 12)), calendarSystem));

  function moveMonth(amount: number) {
    const next = shiftCalendarMonth(month, calendarSystem, amount);
    setMonth(next);
    setSelectedISO(isoDate(next));
  }

  return <FeaturePage title="Attendance calendar" description="Scan class attendance by day, open a date, and see who needs follow-up.">
    <div className="calendar-toolbar">
      <label className="filter-select"><span>Class or section</span><select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)}><option>All classes</option><option>Grade 9A</option><option>Grade 9B</option><option>Grade 10A</option></select></label>
      <span className="calendar-scope">Showing {selectedClass.toLowerCase()} · sample records</span>
      <CalendarModeSwitch value={calendarSystem} onChange={setCalendarSystem} />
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
      <aside className="day-detail panel"><p className="eyebrow">SELECTED DAY</p><h2>{formatDate(selectedDate, calendarSystem, { weekday: true })}</h2><p className="day-detail-caption">{selectedClass} · sample roll summary</p><div className="day-stats"><div><strong>{selectedStatus === "Absent" ? "92%" : selectedStatus === "Late" ? "95%" : "98%"}</strong><span>Present</span></div><div><strong>{selectedStatus === "Absent" ? "6%" : "1%"}</strong><span>Absent</span></div><div><strong>{selectedStatus === "Late" ? "4%" : "1%"}</strong><span>Late</span></div></div><h3>Class roll</h3><div className="day-roll">{rows.map((student, index) => {
          const status = selectedStatus === "Absent" && index === 0 ? "Absent" : selectedStatus === "Late" && index === 1 ? "Late" : "Present";
          return <div className="day-roll-row" key={student.id}><span className="day-roll-name"><i className={`attendance-marker marker-${status.toLowerCase()}`} />{student.name}</span><span className={`status-chip ${status === "Absent" ? "status-inactive" : "status-active"}`}>{status}</span></div>;
        })}</div><p className="sample-note">Illustrative records only. Student data is synthetic.</p></aside>
    </div>
  </FeaturePage>;
}

function CalendarModeSwitch({ value, onChange }: { value: CalendarSystem; onChange: (system: CalendarSystem) => void }) {
  return <div className="calendar-toggle" role="group" aria-label="Calendar system"><button aria-pressed={value === "gregorian"} className={value === "gregorian" ? "calendar-toggle-active" : ""} onClick={() => onChange("gregorian")}>Gregorian</button><button aria-pressed={value === "ethiopian"} className={value === "ethiopian" ? "calendar-toggle-active" : ""} onClick={() => onChange("ethiopian")}>Ethiopian</button></div>;
}

function statusForDay(date: Date) {
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return null;
  const day = date.getUTCDate();
  if (day % 13 === 0) return "Absent";
  if (day % 7 === 0) return "Late";
  return "Present";
}

export function GuardiansScreen() {
  const [verified, setVerified] = useState(true);
  const [notifications, setNotifications] = useState(true);
  return <FeaturePage title="Guardian links" description="Manage verified parent-student relationships and preferences."><section className="guardian-layout"><div className="guardian-student panel"><p className="eyebrow">SELECTED STUDENT</p><div className="student-profile-line"><span className="student-avatar">MA</span><div><strong>Mekdes Alemayehu</strong><small>HS/2019/0412 · Grade 9A</small></div></div></div><div className="guardian-card panel"><div className="guardian-card-head"><span className="guardian-icon"><Users size={18} /></span><div><strong>Selam Alemayehu</strong><small>Mother · +251 9•• ••• 421</small></div><button className="table-action"><Pencil size={15} /></button></div><div className="preference-row"><div><strong>Relationship verified</strong><small>Identity and consent confirmed</small></div><button className={`toggle-switch ${verified ? "toggle-on" : ""}`} aria-label="Toggle relationship verification" onClick={() => setVerified(!verified)}><span /></button></div><div className="preference-row"><div><strong>Absence notifications</strong><small>Send SMS when attendance is marked absent</small></div><button className={`toggle-switch ${notifications ? "toggle-on" : ""}`} aria-label="Toggle absence notifications" onClick={() => setNotifications(!notifications)}><span /></button></div></div><button className="primary-button compact"><Plus size={15} /> Add guardian</button></section></FeaturePage>;
}

export function NotificationsScreen() {
  const [absence, setAbsence] = useState(true);
  return <FeaturePage title="Notifications" description="Choose which school updates you receive."><div className="notification-settings panel"><div className="preference-row"><span className="guardian-icon"><Bell size={18} /></span><div><strong>Absence alerts</strong><small>Notify me when a linked learner is absent</small></div><button className={`toggle-switch ${absence ? "toggle-on" : ""}`} aria-label="Toggle absence alerts" onClick={() => setAbsence(!absence)}><span /></button></div></div></FeaturePage>;
}

export function StudentAttendanceScreen({ calendarSystem, setCalendarSystem }: { calendarSystem: CalendarSystem; setCalendarSystem: (system: CalendarSystem) => void }) {
  const today = todayInAddis();
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return <FeaturePage title="My attendance" description="Review your attendance record and see your pattern over time.">
    <div className="student-calendar-row"><span>Dates displayed in {calendarSystem} calendar</span><CalendarModeSwitch value={calendarSystem} onChange={setCalendarSystem} /></div>
    <div className="summary-cards"><article className="summary-card"><span>Present</span><strong>49</strong><small>96% of marked school days</small></article><article className="summary-card"><span>Absent</span><strong>1</strong><small>One day needs a note</small></article><article className="summary-card"><span>Late</span><strong>1</strong><small>Arrived after the bell</small></article></div>
    <div className="data-table-wrap panel"><table className="data-table"><thead><tr><th>Date</th><th>Status</th><th>Remark</th></tr></thead><tbody><tr><td>{formatDate(today, calendarSystem)}</td><td><span className="status-chip status-active">Present</span></td><td>On time</td></tr><tr><td>{formatDate(yesterday, calendarSystem)}</td><td><span className="status-chip status-inactive">Absent</span></td><td>Not recorded</td></tr></tbody></table></div>
  </FeaturePage>;
}

export function ClassesScreen({ role }: { role: Role }) {
  const classes = role === "Student" ? [{ name: "Mathematics", detail: "Monday & Wednesday · Room 04" }, { name: "English", detail: "Tuesday & Thursday · Room 08" }, { name: "Physics", detail: "Friday · Lab 02" }] : [{ name: "Grade 9A", detail: "42 students · Mathematics" }, { name: "Grade 9B", detail: "38 students · Mathematics" }];
  return <FeaturePage title={role === "Student" ? "My classes" : "My classes"} description="Your assigned timetable and sections."><div className="class-grid">{classes.map((item) => <article className="class-card panel" key={item.name}><span className="class-icon"><BookIcon /></span><div><strong>{item.name}</strong><small>{item.detail}</small></div></article>)}</div></FeaturePage>;
}

function BookIcon() {
  return <GraduationCap size={18} />;
}

export function ReportsScreen() {
  return <FeaturePage title="Reports" description="Review school-wide attendance and enrollment summaries."><div className="summary-cards"><article className="summary-card"><span>Enrollment</span><strong>1,284</strong></article><article className="summary-card"><span>Attendance</span><strong>94.6%</strong></article><article className="summary-card"><span>Open follow-ups</span><strong>12</strong></article></div></FeaturePage>;
}

export function ComingSoonScreen() {
  const modules = [
    { title: "Learning progress", description: "Follow grades, assessments, and term progress in one place.", status: "Planned" },
    { title: "School timetable", description: "See class schedules, room changes, and important school dates.", status: "Planned" },
    { title: "Family messages", description: "Keep school announcements and family conversations together.", status: "In discovery" },
    { title: "Clubs and activities", description: "Browse student groups, participation, and upcoming events.", status: "Planned" },
  ];
  return <FeaturePage title="More for your school" description="A preview of useful school tools planned for future releases.">
    <div className="future-grid">{modules.map((module) => <article className="future-card panel" key={module.title}><span className="future-icon"><GraduationCap size={19} /></span><span className="future-status">{module.status}</span><h2>{module.title}</h2><p>{module.description}</p><span className="future-link">On the roadmap <span aria-hidden="true">↗</span></span></article>)}</div>
  </FeaturePage>;
}

export function ChildAttendanceScreen() {
  return <FeaturePage title="Child attendance" description="Review attendance for your verified linked learners."><div className="student-grid">{syntheticStudents.slice(0, 2).map((student) => <article className="student-card panel" key={student.id}><div className="student-avatar">{student.name.split(" ").map((part) => part[0]).join("")}</div><div className="student-copy"><strong>{student.name}</strong><span>{student.id}</span><small>Present 49 · Late 1 · Absent 1</small></div><span className="status-chip status-active">Verified</span></article>)}</div></FeaturePage>;
}

function FeaturePage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="feature-page"><div className="feature-heading"><p className="eyebrow">WORKSPACE</p><h1>{title}<span className="greeting-period">.</span></h1><p>{description}</p></div>{children}</section>;
}
