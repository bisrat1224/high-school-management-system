import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  Briefcase,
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
  ApiError,
  academicsApi,
  attendanceApi,
  authApi,
  formatPersonName,
  guardiansApi,
  initialsFor,
  notificationsApi,
  studentsApi,
  toUiRole,
  type AuthUser,
  type Role,
} from "./api";
import {
  AdminUsersScreen,
  AttendanceHistoryScreen,
  ChildAttendanceScreen,
  ClassesScreen,
  ComingSoonScreen,
  GuardiansScreen,
  LandingPage,
  LoginScreen,
  NotificationsScreen,
  ProfileScreen,
  ReportsScreen,
  SignUpScreen,
  StudentAttendanceScreen,
  StudentScreen,
  TeacherAttendanceScreen,
} from "./S1Screens";
import { GradebookScreen, StaffManagementScreen, StudentGradesScreen } from "./S2Screens";
import { formatDate, isoDate, localIsoDateKey, todayInAddis, type CalendarSystem } from "./utils/calendar";

type Icon = ComponentType<{ size?: number; strokeWidth?: number }>;

type NavigationItem = {
  label: string;
  path: string;
  icon: Icon;
};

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
    { label: "Staff & subjects", path: "/staff", icon: Briefcase },
    { label: "Students", path: "/students", icon: GraduationCap },
    { label: "Attendance", path: "/attendance", icon: ClipboardCheck },
    { label: "Gradebook", path: "/gradebook", icon: Award },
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
    { label: "Gradebook", path: "/gradebook", icon: Award },
  ],
  Student: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "My attendance", path: "/my-attendance", icon: ClipboardCheck },
    { label: "My grades", path: "/grades", icon: Award },
    { label: "My classes", path: "/classes", icon: BookOpen },
  ],
  Parent: [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "Attendance", path: "/child-attendance", icon: ClipboardCheck },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],
};

const roleDescriptions: Record<Role, string> = {
  Administrator: "Here is what is happening across your school today.",
  "Office Clerk": "Your school office overview for today.",
  Teacher: "Your classes and attendance at a glance.",
  Student: "A quick look at your school week.",
  Parent: "A simple overview of your learner's school updates.",
};

const knownPaths = [
  "/users",
  "/staff",
  "/students",
  "/attendance",
  "/gradebook",
  "/grades",
  "/reports",
  "/guardians",
  "/classes",
  "/attendance-history",
  "/my-attendance",
  "/child-attendance",
  "/notifications",
  "/coming-soon",
];

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [calendarSystem, setCalendarSystem] = useState<CalendarSystem>(() =>
    window.localStorage.getItem("hsms-calendar-system") === "gregorian" ? "gregorian" : "ethiopian",
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const role: Role = toUiRole(user?.role);
  const displayName = formatPersonName(user) || user?.username || "";
  const allowedPaths = [...navigation[role].map((item) => item.path), "/profile", "/coming-soon"];

  useEffect(() => {
    if (location.pathname === "/" || location.pathname === "/signup") {
      setCheckingSession(false);
      return;
    }
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then((current) => {
        if (!controller.signal.aborted) setUser(current);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUser(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingSession(false);
      });
    return () => controller.abort();
    // Only check session once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    window.localStorage.setItem("hsms-calendar-system", calendarSystem);
  }, [calendarSystem]);

  async function handleLoginSuccess(loggedInUser: AuthUser) {
    try {
      const fullUser = await authApi.me();
      setUser(fullUser);
    } catch {
      setUser(loggedInUser);
    }
    navigate("/dashboard", { replace: true });
  }

  function handleUserUpdated(updated: AuthUser) {
    setUser((current) => (current ? { ...current, ...updated } : updated));
  }

  const handleUnauthorized = useCallback(() => {
    setUser(null);
    navigate("/login?reason=expired", { replace: true });
  }, [navigate]);

  async function logout() {
    await authApi.logout().catch(() => null);
    setUser(null);
    navigate("/login", { replace: true });
  }

  if (location.pathname === "/") {
    return (
      <LandingPage
        onLogin={() => navigate(user ? "/dashboard" : "/login")}
        onSignUp={() => navigate(user ? "/dashboard" : "/signup")}
      />
    );
  }

  if (location.pathname === "/signup") {
    return <SignUpScreen />;
  }

  if (location.pathname === "/login") {
    if (!checkingSession && user) {
      return <Navigate to="/dashboard" replace />;
    }
    return <LoginScreen onLogin={handleLoginSuccess} />;
  }

  if (checkingSession) {
    return (
      <main className="login-page">
        <div className="info-note">Loading your Owlrn workspace…</div>
      </main>
    );
  }

  if (!user) {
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
          <div className="school-monogram">O</div>
          <div className="school-info"><strong>Owlrn Secondary</strong><span>School workspace</span></div>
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
          <strong className="topbar-title">{pageTitle(location.pathname)}</strong>
          <div className="topbar-actions">
            {allowedPaths.includes("/students") && (
              <form
                className="search-box"
                onSubmit={(event) => {
                  event.preventDefault();
                  const term = quickSearch.trim();
                  navigate(term ? `/students?q=${encodeURIComponent(term)}` : "/students");
                }}
              >
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Find students"
                  aria-label="Find students"
                  value={quickSearch}
                  onChange={(event) => setQuickSearch(event.target.value)}
                />
              </form>
            )}
            <CalendarToggle value={calendarSystem} onChange={setCalendarSystem} />
            {allowedPaths.includes("/notifications") && (
              <button className="icon-button notification-button" aria-label="Notifications" onClick={() => navigate("/notifications")}>
                <Bell size={19} />
              </button>
            )}
            <div className="topbar-divider" />
            <button className="profile-button" aria-label={`Open ${displayName || "your"} profile`} onClick={() => navigate("/profile")}>
              <span className="avatar">{initialsFor(displayName)}</span>
              <span className="profile-copy"><strong>{displayName || "Your profile"}</strong><small>{role}</small></span>
              <ChevronDown size={15} />
            </button>
            <button className="icon-button logout-button" aria-label="Log out" onClick={logout}><LogOut size={18} /></button>
          </div>
        </header>

        <main className="page-content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/dashboard"
              element={
                <Dashboard
                  user={user}
                  role={role}
                  displayName={displayName}
                  calendarSystem={calendarSystem}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/profile"
              element={
                <ProfileScreen
                  user={user}
                  role={role}
                  onUpdated={handleUserUpdated}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />
            {knownPaths.map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <GuardedPage path={path} allowedPaths={allowedPaths}>
                    {renderS1Screen(path, user, role, calendarSystem, setCalendarSystem, handleUnauthorized)}
                  </GuardedPage>
                }
              />
            ))}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </section>
    </div>
  );
}

function renderS1Screen(
  path: string,
  user: AuthUser,
  role: Role,
  calendarSystem: CalendarSystem,
  setCalendarSystem: (system: CalendarSystem) => void,
  onUnauthorized: () => void,
) {
  switch (path) {
    case "/users":
      return <AdminUsersScreen onUnauthorized={onUnauthorized} />;
    case "/staff":
      return <StaffManagementScreen user={user} onUnauthorized={onUnauthorized} />;
    case "/students":
      return <StudentScreen user={user} role={role} calendarSystem={calendarSystem} onUnauthorized={onUnauthorized} />;
    case "/attendance":
      return role === "Teacher" ? (
        <TeacherAttendanceScreen
          calendarSystem={calendarSystem}
          setCalendarSystem={setCalendarSystem}
          onUnauthorized={onUnauthorized}
        />
      ) : (
        <AttendanceHistoryScreen
          user={user}
          role={role}
          calendarSystem={calendarSystem}
          setCalendarSystem={setCalendarSystem}
          onUnauthorized={onUnauthorized}
        />
      );
    case "/attendance-history":
      return (
        <AttendanceHistoryScreen
          user={user}
          role={role}
          calendarSystem={calendarSystem}
          setCalendarSystem={setCalendarSystem}
          onUnauthorized={onUnauthorized}
        />
      );
    case "/gradebook":
      return <GradebookScreen role={role} calendarSystem={calendarSystem} onUnauthorized={onUnauthorized} />;
    case "/grades":
      return <StudentGradesScreen onUnauthorized={onUnauthorized} />;
    case "/my-attendance":
      return (
        <StudentAttendanceScreen
          calendarSystem={calendarSystem}
          onUnauthorized={onUnauthorized}
        />
      );
    case "/child-attendance":
      return <ChildAttendanceScreen calendarSystem={calendarSystem} onUnauthorized={onUnauthorized} />;
    case "/guardians":
      return <GuardiansScreen onUnauthorized={onUnauthorized} />;
    case "/notifications":
      return <NotificationsScreen user={user} role={role} calendarSystem={calendarSystem} onUnauthorized={onUnauthorized} />;
    case "/classes":
      return <ClassesScreen role={role} onUnauthorized={onUnauthorized} />;
    case "/reports":
      return <ReportsScreen onUnauthorized={onUnauthorized} />;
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
  return (
    <div className="calendar-toggle navbar-calendar-toggle" role="group" aria-label="Calendar system">
      <button
        type="button"
        className={value === "gregorian" ? "calendar-toggle-active" : ""}
        aria-label="Gregorian calendar"
        aria-pressed={value === "gregorian"}
        title="Gregorian (GC)"
        onClick={() => onChange("gregorian")}
      >
        G.C.
      </button>
      <button
        type="button"
        className={value === "ethiopian" ? "calendar-toggle-active" : ""}
        aria-label="Ethiopian calendar"
        aria-pressed={value === "ethiopian"}
        title="Ethiopian (E.C.)"
        onClick={() => onChange("ethiopian")}
      >
        E.C.
      </button>
    </div>
  );
}

function buildAttendanceBars(rows: Array<{ date: string; status: string }>) {
  const byDate = new Map<string, { present: number; absent: number; total: number }>();
  for (const row of rows) {
    const key = localIsoDateKey(row.date);
    const entry = byDate.get(key) ?? { present: 0, absent: 0, total: 0 };
    entry.total += 1;
    if (row.status === "PRESENT" || row.status === "LATE" || row.status === "EXCUSED") entry.present += 1;
    else entry.absent += 1;
    byDate.set(key, entry);
  }
  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7)
    .map(([dateKey, counts]) => {
      const dt = new Date(`${dateKey}T12:00:00Z`);
      return {
        label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Africa/Addis_Ababa" }).format(dt),
        presentPct: Math.round((counts.present / counts.total) * 100),
        absentPct: Math.round((counts.absent / counts.total) * 100),
      };
    });
}

type StatItem = { label: string; value: string; detail: string; icon: Icon; tone: string; trend?: "up" | "down"; to?: string };

function Dashboard({
  user,
  role,
  displayName,
  calendarSystem,
  onUnauthorized,
}: {
  user: AuthUser;
  role: Role;
  displayName: string;
  calendarSystem: CalendarSystem;
  onUnauthorized: () => void;
}) {
  const week = currentSchoolWeek(calendarSystem);
  const firstName = user.firstName || displayName.trim().split(/\s+/)[0] || role;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const todayIso = isoDate(todayInAddis());
  const attendancePath = role === "Student" ? "/my-attendance" : role === "Parent" ? "/child-attendance" : role === "Teacher" ? "/attendance-history" : "/attendance";
  const navigate = useNavigate();

  const [stats, setStats] = useState<StatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bars, setBars] = useState<Array<{ label: string; presentPct: number; absentPct: number }>>([]);
  const [avgRate, setAvgRate] = useState<string>("—");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);

    async function load() {
      try {
        if (role === "Administrator" || role === "Office Clerk" || role === "Teacher") {
          const [studentsRes, classesRes, summaryRes] = await Promise.all([
            studentsApi.search({ page: 1, limit: 1 }, controller.signal),
            academicsApi.listClasses(controller.signal),
            attendanceApi.getDailySummary(todayIso, controller.signal).catch(() => ({
              presentCount: 0,
              absentCount: 0,
              lateCount: 0,
              excusedCount: 0,
              total: 0,
            })),
          ]);
          const sectionCount = classesRes.reduce((sum, cls) => sum + (cls.sections?.length ?? 0), 0);
          const rate =
            summaryRes.total > 0
              ? `${Math.round(((summaryRes.presentCount + summaryRes.lateCount) / summaryRes.total) * 100)}%`
              : "—";

          setStats([
            {
              label: role === "Teacher" ? "My students" : "Enrolled students",
              value: String(studentsRes.total),
              detail: `${classesRes.length} classes · ${sectionCount} sections`,
              icon: GraduationCap,
              tone: "green",
              trend: "up",
              to: "/students",
            },
            {
              label: "Today's attendance",
              value: rate,
              detail: `${summaryRes.presentCount} present of ${summaryRes.total} marked`,
              icon: ClipboardCheck,
              tone: "blue",
              to: attendancePath,
            },
            {
              label: "Late today",
              value: String(summaryRes.lateCount),
              detail: `${summaryRes.excusedCount} excused today`,
              icon: CalendarDays,
              tone: "orange",
              to: attendancePath,
            },
            {
              label: "Absent today",
              value: String(summaryRes.absentCount),
              detail: summaryRes.absentCount > 0 ? "Review follow-ups" : "All marked accounted for",
              icon: Activity,
              tone: "rose",
              trend: summaryRes.absentCount > 0 ? "down" : undefined,
              to: attendancePath,
            },
          ]);

          if (classesRes[0]) {
            const rows = await attendanceApi
              .getClassAttendance(classesRes[0].id, {}, controller.signal)
              .catch(() => []);
            const nextBars = buildAttendanceBars(rows);
            setBars(nextBars);
            if (nextBars.length > 0) {
              const avg = Math.round(nextBars.reduce((sum, b) => sum + b.presentPct, 0) / nextBars.length);
              setAvgRate(`${avg}%`);
            }
          }
          return;
        }

        if (role === "Student") {
          const [records, classes] = await Promise.all([
            attendanceApi.getMyAttendance({}, controller.signal),
            academicsApi.listClasses(controller.signal).catch(() => []),
          ]);
          const counts = records.reduce(
            (acc, row) => {
              acc[row.status] = (acc[row.status] ?? 0) + 1;
              return acc;
            },
            { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 } as Record<string, number>,
          );
          setStats([
            { label: "Days present", value: String(counts.PRESENT), detail: `Of ${records.length} recorded days`, icon: ClipboardCheck, tone: "green", to: "/my-attendance" },
            { label: "Days late", value: String(counts.LATE), detail: `${counts.EXCUSED} excused`, icon: CalendarDays, tone: "orange", to: "/my-attendance" },
            { label: "Days absent", value: String(counts.ABSENT), detail: "Recorded this year", icon: Activity, tone: "rose", to: "/my-attendance" },
            { label: "My classes", value: String(classes.length), detail: "Active enrollment", icon: BookOpen, tone: "blue", to: "/classes" },
          ]);
          const nextBars = buildAttendanceBars(records);
          setBars(nextBars);
          if (records.length > 0) {
            const pct = Math.round(((counts.PRESENT + counts.LATE + counts.EXCUSED) / records.length) * 100);
            setAvgRate(`${pct}%`);
          }
          return;
        }

        const [links, notifications] = await Promise.all([
          guardiansApi.getMyLinks(controller.signal),
          notificationsApi.listForRecipient(user.id, controller.signal).catch(() => []),
        ]);
        const verifiedCount = links.filter((link) => link.isVerified).length;
        const enabledCount = links.filter((link) => link.notificationsEnabled).length;
        setStats([
          { label: "Linked learners", value: String(links.length), detail: `${verifiedCount} verified`, icon: Users, tone: "green", to: "/child-attendance" },
          { label: "Verified links", value: String(verifiedCount), detail: "Confirmed by school office", icon: ShieldCheck, tone: "blue", to: "/child-attendance" },
          { label: "Notifications", value: String(notifications.length), detail: "Absence alerts received", icon: Bell, tone: "orange", to: "/notifications" },
          { label: "Alerts enabled", value: String(enabledCount), detail: "Of linked learners", icon: ClipboardCheck, tone: "rose", to: "/notifications" },
        ]);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized();
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [role, todayIso, user.id, onUnauthorized]);

  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">{formatDate(todayInAddis(), calendarSystem, { weekday: true }).toUpperCase()}</p>
          <h1>{timeGreeting}, {firstName}<span className="greeting-period">.</span></h1>
          <p className="welcome-subtitle">{roleDescriptions[role]}</p>
        </div>
        <div className="welcome-actions">
          <button
            type="button"
            className="date-button"
            onClick={() => navigate(attendancePath)}
          >
            <CalendarDays size={17} /> Today
          </button>
        </div>
      </section>

      <section className={`stat-grid ${loading ? "is-loading" : ""}`} aria-label="School summary">
        {((stats.length > 0
          ? stats
          : [
              { label: "Loading", value: "—", detail: "Fetching live records…", icon: GraduationCap, tone: "green" },
              { label: "Attendance", value: "—", detail: "Fetching summary…", icon: ClipboardCheck, tone: "blue" },
              { label: "Late", value: "—", detail: "Fetching counts…", icon: CalendarDays, tone: "orange" },
              { label: "Absent", value: "—", detail: "Fetching counts…", icon: Activity, tone: "rose" },
            ]
        ) as StatItem[]).map((stat) => {
          const IconComponent = stat.icon;
          const TrendIcon = stat.trend === "down" ? ArrowDownRight : ArrowUpRight;
          return (
            <button
              type="button"
              className="stat-card clickable-card"
              key={stat.label}
              disabled={!stat.to}
              onClick={() => {
                if (stat.to) navigate(stat.to);
              }}
            >
              <div className="stat-card-top"><span>{stat.label}</span><span className={`stat-icon stat-${stat.tone}`}><IconComponent size={18} strokeWidth={1.9} /></span></div>
              <div className="stat-value">{stat.value}</div>
              <div className="stat-detail">{stat.trend && <TrendIcon size={14} className={`trend-${stat.trend}`} />}<span>{stat.detail}</span></div>
            </button>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <button
          type="button"
          className="panel attendance-panel clickable-card"
          onClick={() => navigate(attendancePath)}
        >
          <div className="panel-heading"><div><h2>Attendance overview</h2><p>Recent recorded school days · Click to open full view</p></div></div>
          <div className="chart-legend"><span><i className="legend-dot present-dot" /> Present / Late / Excused</span><span><i className="legend-dot absent-dot" /> Absent</span><strong>{avgRate} <small>avg.</small></strong></div>
          {bars.length > 0 ? (
            <div className="chart" role="img" aria-label="Recent attendance chart">
              <div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span></div>
              <div className="chart-area">
                <div className="chart-gridlines"><i /><i /><i /><i /></div>
                <div className="chart-columns">
                  {bars.map((bar, index) => (
                    <div className="chart-column-wrap" key={index}>
                      <div className="chart-column">
                        <i className="bar-present" style={{ height: `${bar.presentPct}%` }} />
                        <i className="bar-absent" style={{ height: `${bar.absentPct}%` }} />
                      </div>
                      <span>{bar.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-panel">Attendance chart will populate as daily rolls are recorded.</div>
          )}
        </button>

        <article className="panel quick-panel">
          <div className="panel-heading"><div><h2>Quick access</h2><p>Common tasks for your role</p></div></div>
          <div className="quick-list">
            {quickActions(role).map(({ label, helper, icon: IconComponent, path, color }) => (
              <NavLink to={path} key={label} className="quick-action">
                <span className={`quick-icon ${color}`}><IconComponent size={18} /></span>
                <span className="quick-copy"><strong>{label}</strong><small>{helper}</small></span>
                <ArrowUpRight className="quick-arrow" size={16} />
              </NavLink>
            ))}
          </div>
        </article>
      </section>

      <section className="bottom-grid">
        <button
          type="button"
          className="panel activity-panel clickable-card"
          onClick={() => navigate("/profile")}
        >
          <div className="panel-heading"><div><h2>Account & access</h2><p>Live session connected · Click to view profile</p></div></div>
          <div className="activity-empty"><span><Check size={18} /></span><div><strong>Signed in as {displayName || role}</strong><small>Role: {user.role ?? role}</small></div></div>
        </button>
        <button
          type="button"
          className="panel week-panel clickable-card"
          onClick={() => navigate(attendancePath)}
        >
          <div className="panel-heading"><div><h2>School week</h2><p>{week.range} · {calendarSystem === "ethiopian" ? "Ethiopian" : "Gregorian"}</p></div><CalendarDays size={18} className="week-icon" /></div>
          <div className="week-days">{week.days.map((day) => <div className={`week-day ${day.isToday ? "week-day-current" : ""}`} key={`${day.label}-${day.day}`}><span>{day.label}</span><strong>{day.day}</strong><i className={day.isPast ? "day-complete" : day.isToday ? "day-in-progress" : ""} /></div>)}</div>
          <div className="week-note"><span className="week-note-dot" /> {week.days.find((day) => day.isToday)?.label ?? "Today"} · Current day</div>
        </button>
      </section>
      <footer className="page-footer"><span>Owlrn <b>·</b> School workspace</span><span>Live API <b>·</b> {calendarSystem === "ethiopian" ? "Ethiopian" : "Gregorian"} dates</span></footer>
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
      { label: "Staff & subjects", helper: "Assignments & curriculum", icon: Briefcase, path: "/staff", color: "quick-sky" },
      { label: "Gradebook", helper: "Assessments & results", icon: Award, path: "/gradebook", color: "quick-peach" },
    ],
    "Office Clerk": [
      { label: "Student records", helper: "Register or find students", icon: GraduationCap, path: "/students", color: "quick-lime" },
      { label: "Guardian links", helper: "Verify family contacts", icon: Users, path: "/guardians", color: "quick-sky" },
      { label: "Attendance summary", helper: "Daily school overview", icon: ClipboardCheck, path: "/attendance", color: "quick-peach" },
    ],
    Teacher: [
      { label: "Take attendance", helper: "Mark your class roll", icon: ClipboardCheck, path: "/attendance", color: "quick-lime" },
      { label: "Gradebook", helper: "Marks & publication", icon: Award, path: "/gradebook", color: "quick-sky" },
      { label: "Attendance history", helper: "Corrections & timeline", icon: CalendarDays, path: "/attendance-history", color: "quick-peach" },
    ],
    Student: [
      { label: "My grades", helper: "Published semester results", icon: Award, path: "/grades", color: "quick-lime" },
      { label: "My attendance", helper: "Review your record", icon: ClipboardCheck, path: "/my-attendance", color: "quick-sky" },
      { label: "My classes", helper: "View your classes", icon: BookOpen, path: "/classes", color: "quick-peach" },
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
