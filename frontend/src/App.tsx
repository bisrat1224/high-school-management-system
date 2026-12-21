import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Users,
  UserRoundCog,
  X,
} from "lucide-react";
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  AdminUsersScreen,
  AttendanceHistoryScreen,
  ChildAttendanceScreen,
  ClassesScreen,
  ComingSoonScreen,
  GuardiansScreen,
  LoginScreen,
  NotificationsScreen,
  ReportsScreen,
  StudentAttendanceScreen,
  StudentScreen,
  TeacherAttendanceScreen,
  LandingPage,
  ProfileScreen,
  SignUpScreen,
} from "./S1Screens";
import { formatDate, isoDate, todayInAddis, type CalendarSystem } from "./utils/calendar";

type Role = "Administrator" | "Office Clerk" | "Teacher" | "Student" | "Parent";
type Icon = ComponentType<{ size?: number; strokeWidth?: number }>;

type NavigationItem = {
  label: string;
  path: string;
  icon: Icon;
};

const roles: Role[] = ["Administrator", "Office Clerk", "Teacher", "Student", "Parent"];

function currentSchoolWeek(system: CalendarSystem) {
  const today = todayInAddis();
  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);
    return {
      label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Africa/Addis_Ababa" }).format(date),
      day: formatDate(date, system, { year: false }),
      isToday: isoDate(date) === isoDate(today),
      isPast: isoDate(date) < isoDate(today),
    };
  });
  const friday = new Date(monday);
  friday.setUTCDate(monday.getUTCDate() + 4);
  const range = `${formatDate(monday, system, { year: false })} – ${formatDate(friday, system, { year: false })}`;

  return { days, range };
}

const navigation: Record<Role, NavigationItem[]> = {
  Administrator: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "User management", path: "/users", icon: UserRoundCog },
    { label: "Students", path: "/students", icon: GraduationCap },
    { label: "Attendance", path: "/attendance", icon: ClipboardCheck },
    { label: "Reports", path: "/reports", icon: ChartNoAxesCombined },
  ],
  "Office Clerk": [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "Students", path: "/students", icon: GraduationCap },
    { label: "Attendance", path: "/attendance", icon: ClipboardCheck },
    { label: "Guardians", path: "/guardians", icon: Users },
  ],
  Teacher: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "My classes", path: "/classes", icon: BookOpen },
    { label: "Students", path: "/students", icon: GraduationCap },
    { label: "Take attendance", path: "/attendance", icon: ClipboardCheck },
    { label: "Attendance history", path: "/attendance-history", icon: CalendarDays },
  ],
  Student: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "My attendance", path: "/my-attendance", icon: ClipboardCheck },
    { label: "My classes", path: "/classes", icon: BookOpen },
  ],
  Parent: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "Attendance", path: "/child-attendance", icon: ClipboardCheck },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],
};

const roleCopy: Record<Role, { greeting: string; description: string }> = {
  Administrator: {
    greeting: "Good morning, Admin",
    description: "Here is what is happening across your school today.",
  },
  "Office Clerk": {
    greeting: "Good morning, Clerk",
    description: "Your school office overview for today.",
  },
  Teacher: {
    greeting: "Good morning, Teacher",
    description: "Your classes and attendance at a glance.",
  },
  Student: {
    greeting: "Good morning, Student",
    description: "A quick look at your school week.",
  },
  Parent: {
    greeting: "Good morning, Parent",
    description: "A simple overview of your learner's school updates.",
  },
};

const statSets: Record<Role, { label: string; value: string; detail: string; icon: Icon; tone: string; trend?: "up" | "down" }[]> = {
  Administrator: [
    { label: "Enrolled students", value: "1,284", detail: "Across 32 sections", icon: GraduationCap, tone: "green", trend: "up" },
    { label: "Today's attendance", value: "94.6%", detail: "1,215 of 1,284 present", icon: ClipboardCheck, tone: "blue", trend: "up" },
    { label: "Teaching staff", value: "48", detail: "Across 8 departments", icon: Users, tone: "orange" },
    { label: "Open follow-ups", value: "12", detail: "Needs office review", icon: Activity, tone: "rose", trend: "down" },
  ],
  "Office Clerk": [
    { label: "New registrations", value: "18", detail: "This school year", icon: GraduationCap, tone: "green", trend: "up" },
    { label: "Pending placement", value: "7", detail: "Needs a class section", icon: Users, tone: "orange" },
    { label: "Guardians to verify", value: "4", detail: "Awaiting confirmation", icon: ShieldCheck, tone: "blue" },
    { label: "Today's attendance", value: "94.6%", detail: "School-wide summary", icon: ClipboardCheck, tone: "rose" },
  ],
  Teacher: [
    { label: "My students", value: "42", detail: "Across 2 sections", icon: GraduationCap, tone: "green" },
    { label: "Marked today", value: "37 / 42", detail: "5 still to mark", icon: ClipboardCheck, tone: "orange" },
    { label: "Present today", value: "35", detail: "Across your classes", icon: Users, tone: "blue" },
    { label: "Saved drafts", value: "1", detail: "Stored on this device", icon: Activity, tone: "rose" },
  ],
  Student: [
    { label: "Days present", value: "49", detail: "Of 51 school days", icon: ClipboardCheck, tone: "green" },
    { label: "Days late", value: "1", detail: "This school year", icon: CalendarDays, tone: "orange" },
    { label: "Days absent", value: "1", detail: "This school year", icon: Activity, tone: "rose" },
    { label: "My classes", value: "8", detail: "Current timetable", icon: BookOpen, tone: "blue" },
  ],
  Parent: [
    { label: "Linked learners", value: "2", detail: "Verified profiles", icon: Users, tone: "green" },
    { label: "Attendance this week", value: "96%", detail: "Across linked learners", icon: ClipboardCheck, tone: "blue" },
    { label: "New updates", value: "3", detail: "Since your last visit", icon: Bell, tone: "orange" },
    { label: "Notifications", value: "On", detail: "Absence updates enabled", icon: ShieldCheck, tone: "rose" },
  ],
};

const pageDescriptions: Record<string, string> = {
  "/users": "Create school accounts and manage access by role.",
  "/students": "Find student records and manage class placement.",
  "/attendance": "Record and review daily class attendance.",
  "/reports": "Review school-wide summaries and trends.",
  "/guardians": "Manage verified parent and student links.",
  "/classes": "Review your classes and assigned sections.",
  "/attendance-history": "Browse attendance records by date.",
  "/my-attendance": "Review your attendance record.",
  "/child-attendance": "Review attendance for linked learners.",
  "/notifications": "Manage school notifications and updates.",
  "/coming-soon": "A look at the next tools planned for your school.",
};

function isRole(value: string | null): value is Role {
  return value !== null && roles.includes(value as Role);
}

function useDemoRole() {
  const [role, setRole] = useState<Role>(() => {
    const saved = window.localStorage.getItem("hsms-demo-role");
    return isRole(saved) ? saved : "Administrator";
  });

  useEffect(() => {
    window.localStorage.setItem("hsms-demo-role", role);
  }, [role]);

  return [role, setRole] as const;
}

function App() {
  const [role, setRole] = useDemoRole();
  const [authenticated, setAuthenticated] = useState(() => window.localStorage.getItem("hsms-demo-authenticated") === "true");
  const [displayName, setDisplayName] = useState(() => window.localStorage.getItem("hsms-demo-name") ?? "");
  const [calendarSystem, setCalendarSystem] = useState<CalendarSystem>(() => window.localStorage.getItem("hsms-calendar-system") === "gregorian" ? "gregorian" : "ethiopian");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const allowedPaths = [...navigation[role].map((item) => item.path), "/profile", "/coming-soon"];

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    window.localStorage.setItem("hsms-calendar-system", calendarSystem);
  }, [calendarSystem]);

  function login(demoRole: Role, name = "Amanuel Bekele") {
    setRole(demoRole);
    setDisplayName(name);
    setAuthenticated(true);
    window.localStorage.setItem("hsms-demo-authenticated", "true");
    window.localStorage.setItem("hsms-demo-name", name);
  }

  function saveName(name: string) {
    setDisplayName(name);
    window.localStorage.setItem("hsms-demo-name", name);
  }

  function logout() {
    setAuthenticated(false);
    window.localStorage.setItem("hsms-demo-authenticated", "false");
    navigate("/login", { replace: true });
  }

  if (location.pathname === "/") {
    return <LandingPage onLogin={() => navigate("/login")} onSignUp={() => navigate("/signup")} />;
  }

  if (location.pathname === "/signup") {
    return <SignUpScreen onLogin={login} />;
  }

  if (location.pathname === "/login") {
    return <LoginScreen onLogin={login} />;
  }

  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><GraduationCap size={21} strokeWidth={2.2} /></div>
          <div className="brand-name">Owlrn<span>School workspace</span></div>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={19} /></button>
        </div>

        <div className="school-switcher">
          <div className="school-monogram">H</div>
          <div className="school-info"><strong>Horizon Secondary</strong><span>School workspace</span></div>
          <ChevronDown size={16} className="school-chevron" />
        </div>

        <div className="nav-caption">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navigation[role].map((item) => {
            const IconComponent = item.icon;
            return (
              <NavLink key={item.path} to={item.path} className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}>
                <IconComponent size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.path === "/attendance" && role === "Teacher" && <span className="nav-dot" />}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="nav-caption">SUPPORT</div>
          <NavLink className="nav-link" to="/profile"><UserRoundCog size={18} strokeWidth={1.8} /><span>My profile</span></NavLink>
          <NavLink className="nav-link" to="/coming-soon"><CircleHelp size={18} strokeWidth={1.8} /><span>More features</span></NavLink>
          <button className="nav-link sidebar-logout" type="button" onClick={logout}><LogOut size={18} strokeWidth={1.8} /><span>Log out</span></button>
          <div className="sidebar-note"><span className="note-icon"><ShieldCheck size={17} /></span><span><strong>Student data protected</strong><small>Access follows your role</small></span></div>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{pageTitle(location.pathname)}</strong></div>
          <div className="topbar-actions">
            <label className="search-box"><Search size={17} /><input type="search" placeholder="Search" aria-label="Search" /><kbd>⌘ K</kbd></label>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={19} /><span /></button>
            <div className="topbar-divider" />
            <label className="role-picker-label" htmlFor="demo-role">Demo role</label>
            <select id="demo-role" className="role-picker" value={role} onChange={(event) => setRole(event.target.value as Role)} aria-label="Switch demo role">
              {roles.map((item) => <option key={item}>{item}</option>)}
            </select>
            <button className="profile-button" aria-label={`Open ${displayName || "your"} profile`} onClick={() => navigate("/profile")}>
              <span className="avatar">{displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "OW"}</span>
              <span className="profile-copy"><strong>{displayName || "Your profile"}</strong><small>{role}</small></span>
              <ChevronDown size={15} />
            </button>
            <button className="icon-button logout-button" aria-label="Log out" onClick={logout}><LogOut size={18} /></button>
          </div>
        </header>

        <main className="page-content">
          <div className="demo-banner"><span className="demo-pulse" /> DEMO WORKSPACE <span className="demo-banner-copy">Illustrative data only · Not connected to school records</span></div>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard role={role} displayName={displayName} calendarSystem={calendarSystem} setCalendarSystem={setCalendarSystem} />} />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route path="/profile" element={<ProfileScreen name={displayName} role={role} onSave={saveName} />} />
            {Object.entries(pageDescriptions).map(([path]) => (
              <Route key={path} path={path} element={<GuardedPage path={path} allowedPaths={allowedPaths}>{renderS1Screen(path, role, calendarSystem, setCalendarSystem)}</GuardedPage>} />
            ))}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </section>
    </div>
  );
}

function renderS1Screen(path: string, role: Role, calendarSystem: CalendarSystem, setCalendarSystem: (system: CalendarSystem) => void) {
  switch (path) {
    case "/users":
      return <AdminUsersScreen />;
    case "/students":
      return <StudentScreen role={role} calendarSystem={calendarSystem} />;
    case "/attendance":
      return role === "Teacher" ? <TeacherAttendanceScreen calendarSystem={calendarSystem} setCalendarSystem={setCalendarSystem} /> : <AttendanceHistoryScreen role={role} calendarSystem={calendarSystem} setCalendarSystem={setCalendarSystem} />;
    case "/attendance-history":
      return <AttendanceHistoryScreen role={role} calendarSystem={calendarSystem} setCalendarSystem={setCalendarSystem} />;
    case "/my-attendance":
      return <StudentAttendanceScreen calendarSystem={calendarSystem} setCalendarSystem={setCalendarSystem} />;
    case "/child-attendance":
      return <ChildAttendanceScreen />;
    case "/guardians":
      return <GuardiansScreen />;
    case "/notifications":
      return <NotificationsScreen />;
    case "/classes":
      return <ClassesScreen role={role} />;
    case "/reports":
      return <ReportsScreen />;
    case "/coming-soon":
      return <ComingSoonScreen />;
    default:
      return null;
  }
}

function GuardedPage({ path, allowedPaths, children }: { path: string; allowedPaths: string[]; children: ReactNode }) {
  return allowedPaths.includes(path) ? <>{children}</> : <Navigate to="/dashboard" replace state={{ denied: true }} />;
}

function CalendarToggle({ value, onChange }: { value: CalendarSystem; onChange: (system: CalendarSystem) => void }) {
  return <div className="calendar-toggle" role="group" aria-label="Calendar system">
    <button className={value === "gregorian" ? "calendar-toggle-active" : ""} aria-pressed={value === "gregorian"} onClick={() => onChange("gregorian")}>Gregorian</button>
    <button className={value === "ethiopian" ? "calendar-toggle-active" : ""} aria-pressed={value === "ethiopian"} onClick={() => onChange("ethiopian")}>Ethiopian</button>
  </div>;
}

function Dashboard({ role, displayName, calendarSystem, setCalendarSystem }: { role: Role; displayName: string; calendarSystem: CalendarSystem; setCalendarSystem: (system: CalendarSystem) => void }) {
  const copy = roleCopy[role];
  const stats = statSets[role];
  const week = currentSchoolWeek(calendarSystem);
  const firstName = displayName.trim().split(/\s+/)[0] || copy.greeting.split(", ")[1];
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <>
      <section className="welcome-row">
        <div><p className="eyebrow">{formatDate(new Date(), calendarSystem, { weekday: true }).toUpperCase()}</p><h1>{timeGreeting}, {firstName}<span className="greeting-period">.</span></h1><p className="welcome-subtitle">{copy.description}</p></div>
        <div className="welcome-actions"><CalendarToggle value={calendarSystem} onChange={setCalendarSystem} /><button className="date-button"><CalendarDays size={17} /> Today</button></div>
      </section>

      <section className="stat-grid" aria-label="School summary">
        {stats.map((stat) => {
          const IconComponent = stat.icon;
          const TrendIcon = stat.trend === "down" ? ArrowDownRight : ArrowUpRight;
          return (
            <article className="stat-card" key={stat.label}>
              <div className="stat-card-top"><span>{stat.label}</span><span className={`stat-icon stat-${stat.tone}`}><IconComponent size={18} strokeWidth={1.9} /></span></div>
              <div className="stat-value">{stat.value}</div>
              <div className="stat-detail">{stat.trend && <TrendIcon size={14} className={`trend-${stat.trend}`} />}<span>{stat.detail}</span></div>
            </article>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <article className="panel attendance-panel">
          <div className="panel-heading"><div><h2>Attendance overview</h2><p>School attendance across this week</p></div><button className="select-button">This week <ChevronDown size={15} /></button></div>
          <div className="chart-legend"><span><i className="legend-dot present-dot" /> Present</span><span><i className="legend-dot absent-dot" /> Absent</span><strong>94.6% <small>avg.</small></strong></div>
          <div className="chart" role="img" aria-label="Illustrative weekly attendance chart: attendance ranged from 89 to 97 percent">
            <div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span></div>
            <div className="chart-area">
              <div className="chart-gridlines"><i /><i /><i /><i /></div>
              <div className="chart-columns">
                {[[72, 18], [82, 12], [75, 16], [89, 9], [80, 14], [92, 7], [86, 10]].map(([present, absent], index) => (
                  <div className="chart-column-wrap" key={index}><div className="chart-column"><i className="bar-present" style={{ height: `${present}%` }} /><i className="bar-absent" style={{ height: `${absent}%` }} /></div><span>{["Mon", "Tue", "Wed", "Thu", "Fri", "Mon", "Tue"][index]}</span></div>
                ))}
              </div>
            </div>
          </div>
          <div className="chart-footnote">Sample figures shown for interface preview</div>
        </article>

        <article className="panel quick-panel">
          <div className="panel-heading"><div><h2>Quick access</h2><p>Common tasks for your role</p></div><button className="more-button" aria-label="More quick actions">•••</button></div>
          <div className="quick-list">
            {quickActions(role).map(({ label, helper, icon: IconComponent, path, color }) => (
              <NavLink to={path} key={label} className="quick-action"><span className={`quick-icon ${color}`}><IconComponent size={18} /></span><span className="quick-copy"><strong>{label}</strong><small>{helper}</small></span><ArrowUpRight className="quick-arrow" size={16} /></NavLink>
            ))}
          </div>
        </article>
      </section>

      <section className="bottom-grid">
        <article className="panel activity-panel">
          <div className="panel-heading"><div><h2>Recent activity</h2><p>A quiet pulse of today's work</p></div><button className="text-button">View all <ArrowUpRight size={14} /></button></div>
          <div className="activity-empty"><span><Check size={18} /></span><div><strong>You're all caught up</strong><small>New activity will appear here as it happens.</small></div></div>
        </article>
        <article className="panel week-panel">
          <div className="panel-heading"><div><h2>School week</h2><p>{week.range} · {calendarSystem === "ethiopian" ? "Ethiopian" : "Gregorian"}</p></div><CalendarDays size={18} className="week-icon" /></div>
          <div className="week-days">{week.days.map((day) => <div className={`week-day ${day.isToday ? "week-day-current" : ""}`} key={`${day.label}-${day.day}`}><span>{day.label}</span><strong>{day.day}</strong><i className={day.isPast ? "day-complete" : day.isToday ? "day-in-progress" : ""} /></div>)}</div>
          <div className="week-note"><span className="week-note-dot" /> {week.days.find((day) => day.isToday)?.label ?? "Today"} · Current day</div>
        </article>
      </section>
      <footer className="page-footer"><span>Owlrn <b>·</b> School workspace</span><span>Sample data only <b>·</b> {calendarSystem === "ethiopian" ? "Ethiopian" : "Gregorian"} dates</span></footer>
    </>
  );
}

function pageTitle(path: string) {
  const known = Object.values(navigation).flat().find((item) => item.path === path);
  return known?.label ?? (path === "/dashboard" || path === "/" ? "Overview" : path === "/profile" ? "Your profile" : path === "/coming-soon" ? "More features" : "Workspace");
}

function quickActions(role: Role) {
  const items: Record<Role, { label: string; helper: string; icon: Icon; path: string; color: string }[]> = {
    Administrator: [
      { label: "Manage users", helper: "Accounts & roles", icon: UserRoundCog, path: "/users", color: "quick-lime" },
      { label: "Find a student", helper: "Search school records", icon: Search, path: "/students", color: "quick-sky" },
      { label: "Attendance report", helper: "Daily school summary", icon: ChartNoAxesCombined, path: "/attendance", color: "quick-peach" },
    ],
    "Office Clerk": [
      { label: "Student records", helper: "Register or find students", icon: GraduationCap, path: "/students", color: "quick-lime" },
      { label: "Guardian links", helper: "Verify family contacts", icon: Users, path: "/guardians", color: "quick-sky" },
      { label: "Attendance summary", helper: "Daily school overview", icon: ClipboardCheck, path: "/attendance", color: "quick-peach" },
    ],
    Teacher: [
      { label: "Take attendance", helper: "Mark your class roll", icon: ClipboardCheck, path: "/attendance", color: "quick-lime" },
      { label: "My classes", helper: "View assigned sections", icon: BookOpen, path: "/classes", color: "quick-sky" },
      { label: "Attendance history", helper: "Browse past records", icon: CalendarDays, path: "/attendance-history", color: "quick-peach" },
    ],
    Student: [
      { label: "My attendance", helper: "Review your record", icon: ClipboardCheck, path: "/my-attendance", color: "quick-lime" },
      { label: "My classes", helper: "View your timetable", icon: BookOpen, path: "/classes", color: "quick-sky" },
      { label: "School week", helper: "See this week's dates", icon: CalendarDays, path: "/dashboard", color: "quick-peach" },
    ],
    Parent: [
      { label: "Learner attendance", helper: "Review recent records", icon: ClipboardCheck, path: "/child-attendance", color: "quick-lime" },
      { label: "Notifications", helper: "School updates", icon: Bell, path: "/notifications", color: "quick-sky" },
      { label: "Linked learners", helper: "Verified profiles", icon: Users, path: "/dashboard", color: "quick-peach" },
    ],
  };
  return items[role];
}

export default App;