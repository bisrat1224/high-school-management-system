import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Check,
  Download,
  History,
  Lock,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  ApiError,
  academicsApi,
  assignmentsApi,
  authApi,
  formatPersonName,
  gradesApi,
  staffApi,
  subjectsApi,
  useDebouncedValue,
  type AssessmentRecord,
  type AssessmentType,
  type AuthUser,
  type ClassGradebook,
  type EmploymentStatus,
  type MarkAuditRecord,
  type Role,
  type SchoolClass,
  type StaffProfile,
  type StudentGradesReport,
  type SubjectRecord,
  type TeacherSummary,
  type TeachingAssignment,
} from "./api";
import { formatDate, type CalendarSystem } from "./utils/calendar";

function S2Page({ title, description, children }: { title: string; description: string; children: ReactNode }) {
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

function handleError(err: unknown, onUnauthorized: () => void, fallback: string): string | null {
  if ((err as { name?: string })?.name === "AbortError") return null;
  if (err instanceof ApiError && err.status === 401) {
    onUnauthorized();
    return null;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

function previewLetterGrade(total: number): string {
  if (total >= 90) return "A";
  if (total >= 85) return "A-";
  if (total >= 80) return "B+";
  if (total >= 75) return "B";
  if (total >= 70) return "B-";
  if (total >= 65) return "C+";
  if (total >= 60) return "C";
  if (total >= 55) return "C-";
  if (total >= 50) return "D";
  return "F";
}

function formatAuditTime(raw: string, system: CalendarSystem): string {
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  const time = new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Addis_Ababa",
  }).format(dt);
  return `${formatDate(dt, system)} · ${time}`;
}

function SimplePager({
  total,
  page,
  pageSize,
  onPage,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (next: number) => void;
}) {
  if (total <= pageSize) return null;
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  const safe = Math.min(page, maxPage);
  const start = (safe - 1) * pageSize + 1;
  const end = Math.min(safe * pageSize, total);
  return (
    <div className="pager-bar">
      <span>Showing {start}–{end} of {total}</span>
      <div className="pager-actions">
        <button type="button" className="secondary-button" disabled={safe <= 1} onClick={() => onPage(safe - 1)}>Previous</button>
        <span>Page {safe} of {maxPage}</span>
        <button type="button" className="secondary-button" disabled={safe >= maxPage} onClick={() => onPage(safe + 1)}>Next</button>
      </div>
    </div>
  );
}

const S2_PAGE_SIZE = 20;

export function StaffManagementScreen({
  user,
  onUnauthorized,
}: {
  user: AuthUser;
  onUnauthorized: () => void;
}) {
  const isAdmin = user.role === "school administrator" || Boolean(user.roles?.includes("school administrator"));
  const [tab, setTab] = useState<"staff" | "subjects" | "assignments">("staff");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [teachers, setTeachers] = useState<TeacherSummary[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([]);
  const [staffPage, setStaffPage] = useState(1);
  const [subjectPage, setSubjectPage] = useState(1);
  const [assignmentPage, setAssignmentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingStaff, setEditingStaff] = useState<StaffProfile | "new" | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Subject quick-add form
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [subGrade, setSubGrade] = useState("9");
  const [subDept, setSubDept] = useState("");

  // Assignment form
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignSubjectId, setAssignSubjectId] = useState("");
  const [assignGrade, setAssignGrade] = useState("9");
  const [assignSection, setAssignSection] = useState("A");
  const [assignYear, setAssignYear] = useState("2026/2027");

  // Search-scoped staff fetch (never re-fetches unrelated tabs on keystroke)
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    staffApi
      .list(debouncedSearch.trim() || undefined, controller.signal)
      .then((rows) => {
        setStaff(rows);
        setStaffPage(1);
      })
      .catch((err) => {
        const msg = handleError(err, onUnauthorized, "Could not load staff profiles.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch, reloadTick, onUnauthorized]);

  // Reference lists (teachers, subjects, assignments)
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      staffApi.listTeachers(controller.signal),
      subjectsApi.list({ includeInactive: isAdmin }, controller.signal),
      assignmentsApi.list({}, controller.signal),
    ])
      .then(([teacherRows, subjectRows, assignmentRows]) => {
        setTeachers(teacherRows);
        setSubjects(subjectRows);
        setAssignments(assignmentRows);
        if (teacherRows[0]) setAssignTeacherId((c) => c || teacherRows[0].id);
        const firstActive = subjectRows.find((s) => s.isActive);
        if (firstActive) setAssignSubjectId((c) => c || firstActive.id);
      })
      .catch((err) => {
        const msg = handleError(err, onUnauthorized, "Could not load subjects and assignments.");
        if (msg) setError(msg);
      });
    return () => controller.abort();
  }, [isAdmin, reloadTick, onUnauthorized]);

  // Lazy-load user directory only when creating a new staff profile
  useEffect(() => {
    if (editingStaff !== "new" || !isAdmin || users.length > 0) return;
    const controller = new AbortController();
    authApi
      .listUsers(undefined, controller.signal)
      .then((rows) => setUsers(rows))
      .catch(() => null);
    return () => controller.abort();
  }, [editingStaff, isAdmin, users.length]);

  async function addSubject(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await subjectsApi.create({
        code: subCode.trim(),
        name: subName.trim(),
        gradeLevel: Number(subGrade),
        department: subDept.trim() || null,
      });
      setSubCode("");
      setSubName("");
      setSubDept("");
      setNotice("Subject added.");
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not add subject.");
      if (msg) setError(msg);
    }
  }

  async function toggleSubjectActive(subject: SubjectRecord) {
    setError("");
    setNotice("");
    try {
      await subjectsApi.update(subject.id, { isActive: !subject.isActive });
      setNotice(`${subject.code} marked ${subject.isActive ? "inactive" : "active"}.`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not update subject.");
      if (msg) setError(msg);
    }
  }

  async function removeSubject(subject: SubjectRecord) {
    setError("");
    setNotice("");
    try {
      const res = await subjectsApi.remove(subject.id);
      setNotice(
        res.deleted
          ? `Deleted subject ${subject.code}.`
          : `${subject.code} is referenced by existing records and was deactivated.`,
      );
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not remove subject.");
      if (msg) setError(msg);
    }
  }

  async function addAssignment(event: FormEvent) {
    event.preventDefault();
    if (!assignTeacherId || !assignSubjectId) return;
    setError("");
    setNotice("");
    try {
      await assignmentsApi.create({
        teacherId: assignTeacherId,
        subjectId: assignSubjectId,
        gradeLevel: Number(assignGrade),
        section: assignSection.trim(),
        academicYear: assignYear.trim(),
      });
      setNotice("Teaching assignment saved. Teacher access updated immediately.");
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not create assignment.");
      if (msg) setError(msg);
    }
  }

  async function removeAssignment(id: string) {
    setError("");
    setNotice("");
    try {
      await assignmentsApi.remove(id);
      setNotice("Teaching assignment removed.");
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not remove assignment.");
      if (msg) setError(msg);
    }
  }

  return (
    <S2Page
      title="Staff & subjects"
      description="Manage employment profiles (reference-only leave and salary), configurable subjects, and teaching assignments."
    >
      <div className="s2-tabs" role="tablist" aria-label="Staff management sections">
        <button type="button" role="tab" aria-selected={tab === "staff"} className={tab === "staff" ? "s2-tab s2-tab-active" : "s2-tab"} onClick={() => setTab("staff")}>Staff profiles</button>
        <button type="button" role="tab" aria-selected={tab === "subjects"} className={tab === "subjects" ? "s2-tab s2-tab-active" : "s2-tab"} onClick={() => setTab("subjects")}>Subjects</button>
        <button type="button" role="tab" aria-selected={tab === "assignments"} className={tab === "assignments" ? "s2-tab s2-tab-active" : "s2-tab"} onClick={() => setTab("assignments")}>Teaching assignments</button>
      </div>

      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      {notice && <div className="info-note" role="status" style={{ marginBottom: 12 }}>{notice}</div>}

      {tab === "staff" && (
        <>
          <div className="feature-toolbar">
            <label className="feature-search">
              <Search size={16} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff name, code, or department" />
            </label>
            {isAdmin && (
              <button type="button" className="primary-button compact" onClick={() => setEditingStaff("new")}>
                <Plus size={15} /> Add staff profile
              </button>
            )}
          </div>
          <div className="info-note" style={{ marginBottom: 12 }}>
            Leave balances and salary grade/monthly values are reference fields only — payroll calculations are out of scope.
          </div>
          <div className={`data-table-wrap panel ${loading ? "is-loading" : ""}`}>
            {staff.length === 0 && !loading ? (
              <div className="empty-panel">No staff profiles yet. Click "Add staff profile" to create one.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Department</th>
                    <th>Position</th>
                    <th>Status</th>
                    <th>Leave days</th>
                    {isAdmin && <th>Salary ref</th>}
                  </tr>
                </thead>
                <tbody>
                  {staff.slice((staffPage - 1) * S2_PAGE_SIZE, staffPage * S2_PAGE_SIZE).map((profile) => (
                    <tr
                      key={profile.id}
                      className={isAdmin ? "clickable-row" : ""}
                      onClick={() => { if (isAdmin) setEditingStaff(profile); }}
                    >
                      <td><strong>{profile.staffCode}</strong></td>
                      <td>{formatPersonName(profile.user)}</td>
                      <td>{profile.department ?? "—"}</td>
                      <td>{profile.position ?? "—"}</td>
                      <td><span className={`status-chip ${profile.employmentStatus === "active" ? "status-active" : "status-late"}`}>{profile.employmentStatus.replace("_", " ")}</span></td>
                      <td>{profile.leaveBalanceDays}</td>
                      {isAdmin && (
                        <td>{profile.salaryGradeRef || profile.monthlySalaryRef ? `${profile.salaryGradeRef ?? "—"}${profile.monthlySalaryRef ? ` · ${profile.monthlySalaryRef}` : ""}` : "—"}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <SimplePager total={staff.length} page={staffPage} pageSize={S2_PAGE_SIZE} onPage={setStaffPage} />
        </>
      )}

      {tab === "subjects" && (
        <>
          {isAdmin && (
            <form className="panel s2-inline-form" onSubmit={(e) => void addSubject(e)}>
              <label>Code<input value={subCode} onChange={(e) => setSubCode(e.target.value)} placeholder="e.g. MATH10" required /></label>
              <label>Subject name<input value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Mathematics" required /></label>
              <label>
                Grade
                <select value={subGrade} onChange={(e) => setSubGrade(e.target.value)}>
                  <option value="9">Grade 9</option>
                  <option value="10">Grade 10</option>
                  <option value="11">Grade 11</option>
                  <option value="12">Grade 12</option>
                </select>
              </label>
              <label>Department<input value={subDept} onChange={(e) => setSubDept(e.target.value)} placeholder="Sciences" /></label>
              <button type="submit" className="primary-button compact"><Plus size={15} /> Add subject</button>
            </form>
          )}
          <div className={`data-table-wrap panel ${loading ? "is-loading" : ""}`}>
            {subjects.length === 0 && !loading ? (
              <div className="empty-panel">No subjects configured yet.</div>
            ) : (
              <table className="data-table">
                <thead><tr><th>Code</th><th>Subject</th><th>Grade</th><th>Department</th><th>Status</th>{isAdmin && <th>Actions</th>}</tr></thead>
                <tbody>
                  {subjects.slice((subjectPage - 1) * S2_PAGE_SIZE, subjectPage * S2_PAGE_SIZE).map((subject) => (
                    <tr key={subject.id}>
                      <td><strong>{subject.code}</strong></td>
                      <td>{subject.name}</td>
                      <td>Grade {subject.gradeLevel}</td>
                      <td>{subject.department ?? "—"}</td>
                      <td>
                        <button
                          type="button"
                          disabled={!isAdmin}
                          className={`status-chip ${subject.isActive ? "status-active" : "status-inactive"}`}
                          onClick={() => void toggleSubjectActive(subject)}
                        >
                          {subject.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>
                      {isAdmin && (
                        <td>
                          <button type="button" className="table-action" aria-label={`Remove ${subject.code}`} onClick={() => void removeSubject(subject)}>
                            <Trash2 size={15} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <SimplePager total={subjects.length} page={subjectPage} pageSize={S2_PAGE_SIZE} onPage={setSubjectPage} />
        </>
      )}

      {tab === "assignments" && (
        <>
          {isAdmin && (
            <form className="panel s2-inline-form" onSubmit={(e) => void addAssignment(e)}>
              <label>
                Teacher
                <select value={assignTeacherId} onChange={(e) => setAssignTeacherId(e.target.value)} required>
                  {teachers.length === 0 && <option value="">No teachers</option>}
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>{formatPersonName(t)} ({t.teacherId})</option>
                  ))}
                </select>
              </label>
              <label>
                Subject
                <select value={assignSubjectId} onChange={(e) => setAssignSubjectId(e.target.value)} required>
                  {subjects.filter((s) => s.isActive).map((s) => (
                    <option key={s.id} value={s.id}>{s.code} — {s.name} (G{s.gradeLevel})</option>
                  ))}
                </select>
              </label>
              <label>
                Grade
                <select value={assignGrade} onChange={(e) => setAssignGrade(e.target.value)}>
                  <option value="9">Grade 9</option>
                  <option value="10">Grade 10</option>
                  <option value="11">Grade 11</option>
                  <option value="12">Grade 12</option>
                </select>
              </label>
              <label>Section<input value={assignSection} onChange={(e) => setAssignSection(e.target.value)} placeholder="A" required /></label>
              <label>Academic year<input value={assignYear} onChange={(e) => setAssignYear(e.target.value)} placeholder="2026/2027" required /></label>
              <button type="submit" className="primary-button compact" disabled={!assignTeacherId || !assignSubjectId}>
                <Plus size={15} /> Assign teacher
              </button>
            </form>
          )}
          <div className={`data-table-wrap panel ${loading ? "is-loading" : ""}`}>
            {assignments.length === 0 && !loading ? (
              <div className="empty-panel">No teaching assignments found.</div>
            ) : (
              <table className="data-table">
                <thead><tr><th>Teacher</th><th>Subject</th><th>Grade &amp; Section</th><th>Academic year</th>{isAdmin && <th>Actions</th>}</tr></thead>
                <tbody>
                  {assignments.slice((assignmentPage - 1) * S2_PAGE_SIZE, assignmentPage * S2_PAGE_SIZE).map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.teacherName}</strong> <small>({row.teacherCode})</small></td>
                      <td>{row.subjectCode} — {row.subjectName}</td>
                      <td>Grade {row.gradeLevel} · {row.section}</td>
                      <td>{row.academicYear}</td>
                      {isAdmin && (
                        <td>
                          <button type="button" className="table-action" aria-label={`Remove assignment ${row.subjectCode}`} onClick={() => void removeAssignment(row.id)}>
                            <Trash2 size={15} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <SimplePager total={assignments.length} page={assignmentPage} pageSize={S2_PAGE_SIZE} onPage={setAssignmentPage} />
        </>
      )}

      {editingStaff && (
        <StaffModal
          profile={editingStaff === "new" ? null : editingStaff}
          users={users}
          onClose={() => setEditingStaff(null)}
          onSaved={() => {
            setEditingStaff(null);
            setNotice("Staff profile saved.");
            setReloadTick((t) => t + 1);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
    </S2Page>
  );
}

function StaffModal({
  profile,
  users,
  onClose,
  onSaved,
  onUnauthorized,
}: {
  profile: StaffProfile | null;
  users: AuthUser[];
  onClose: () => void;
  onSaved: () => void;
  onUnauthorized: () => void;
}) {
  const isNew = !profile;
  const [userId, setUserId] = useState(profile?.userId ?? users[0]?.id ?? "");
  const [staffCode, setStaffCode] = useState(profile?.staffCode ?? "");
  const [department, setDepartment] = useState(profile?.department ?? "");
  const [position, setPosition] = useState(profile?.position ?? "");
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>(profile?.employmentStatus ?? "active");
  const [leaveBalanceDays, setLeaveBalanceDays] = useState(String(profile?.leaveBalanceDays ?? 0));
  const [salaryGradeRef, setSalaryGradeRef] = useState(profile?.salaryGradeRef ?? "");
  const [monthlySalaryRef, setMonthlySalaryRef] = useState(profile?.monthlySalaryRef ?? "");
  const [hireDate, setHireDate] = useState(profile?.hireDate ? String(profile.hireDate).slice(0, 10) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const parsedSalary = monthlySalaryRef.trim() ? Number(monthlySalaryRef) : null;
      if (isNew) {
        await staffApi.create({
          userId,
          staffCode: staffCode.trim(),
          department: department.trim() || null,
          position: position.trim() || null,
          employmentStatus,
          leaveBalanceDays: Number(leaveBalanceDays) || 0,
          salaryGradeRef: salaryGradeRef.trim() || null,
          monthlySalaryRef: parsedSalary,
          hireDate: hireDate || null,
        });
      } else {
        await staffApi.update(profile.id, {
          department: department.trim() || null,
          position: position.trim() || null,
          employmentStatus,
          leaveBalanceDays: Number(leaveBalanceDays) || 0,
          salaryGradeRef: salaryGradeRef.trim() || null,
          monthlySalaryRef: parsedSalary,
          hireDate: hireDate || null,
        });
      }
      onSaved();
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not save staff profile.");
      if (msg) setError(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-scrim" role="presentation" onClick={onClose}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">STAFF PROFILE</p>
            <h2 id="staff-modal-title">{isNew ? "Add staff profile" : formatPersonName(profile.user)}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        <form className="modal-form" onSubmit={(e) => void submit(e)}>
          <div className="form-grid">
            {isNew && (
              <>
                <label>
                  Account
                  <select value={userId} onChange={(e) => setUserId(e.target.value)} required>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{formatPersonName(u) || u.username} ({u.role})</option>
                    ))}
                  </select>
                </label>
                <label>Staff code<input value={staffCode} onChange={(e) => setStaffCode(e.target.value)} placeholder="STF-1001" required /></label>
              </>
            )}
            <label>Department<input value={department} onChange={(e) => setDepartment(e.target.value)} /></label>
            <label>Position<input value={position} onChange={(e) => setPosition(e.target.value)} /></label>
            <label>
              Employment status
              <select value={employmentStatus} onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}>
                <option value="active">Active</option>
                <option value="on_leave">On leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <label>Leave balance (days)<input type="number" min={0} max={365} value={leaveBalanceDays} onChange={(e) => setLeaveBalanceDays(e.target.value)} /></label>
            <label>Salary grade (ref)<input value={salaryGradeRef} onChange={(e) => setSalaryGradeRef(e.target.value)} placeholder="SG-5" /></label>
            <label>Monthly salary (ref)<input type="number" step="0.01" min={0} value={monthlySalaryRef} onChange={(e) => setMonthlySalaryRef(e.target.value)} placeholder="Reference only" /></label>
            <label>Hire date<input type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} /></label>
          </div>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button compact" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function GradebookScreen({
  role,
  calendarSystem,
  onUnauthorized,
}: {
  role: Role;
  calendarSystem: CalendarSystem;
  onUnauthorized: () => void;
}) {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [semester, setSemester] = useState(1);
  const [gradebook, setGradebook] = useState<ClassGradebook | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, Record<string, string>>>({});
  const [draftRestored, setDraftRestored] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Add assessment form
  const [title, setTitle] = useState("");
  const [type, setType] = useState<AssessmentType>("quiz");
  const [maxMark, setMaxMark] = useState("20");
  const [weight, setWeight] = useState("20");

  // Audit modal
  const [auditAssessment, setAuditAssessment] = useState<AssessmentRecord | null>(null);
  const [auditRows, setAuditRows] = useState<MarkAuditRecord[]>([]);

  const selectedClass = classes.find((c) => c.id === classId) ?? null;
  const academicYear = selectedClass?.academicYear ?? "2026/2027";
  const draftKey = classId && subjectId ? `owlrn-marks-draft:${classId}:${subjectId}:${academicYear}:${semester}` : "";

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      academicsApi.listClasses(controller.signal),
      subjectsApi.list({}, controller.signal),
      assignmentsApi.list({}, controller.signal),
    ])
      .then(([classRows, subjectRows, assignmentRows]) => {
        setClasses(classRows);
        setSubjects(subjectRows);
        setAssignments(assignmentRows);
        if (classRows[0]) setClassId((c) => c || classRows[0].id);
        else setLoading(false);
      })
      .catch((err) => {
        const msg = handleError(err, onUnauthorized, "Could not load classes and subjects.");
        if (msg) setError(msg);
        setLoading(false);
      });
    return () => controller.abort();
  }, [onUnauthorized]);

  const subjectOptions = useMemo(() => {
    if (!selectedClass) return subjects;
    if (role === "Administrator") {
      const forGrade = subjects.filter((s) => s.gradeLevel === selectedClass.gradeLevel);
      return forGrade.length > 0 ? forGrade : subjects;
    }
    const allowedIds = new Set(
      assignments
        .filter((a) => a.gradeLevel === selectedClass.gradeLevel && a.academicYear === selectedClass.academicYear)
        .map((a) => a.subjectId),
    );
    return subjects.filter((s) => allowedIds.has(s.id));
  }, [selectedClass, subjects, assignments, role]);

  useEffect(() => {
    if (subjectOptions.length > 0 && !subjectOptions.some((s) => s.id === subjectId)) {
      setSubjectId(subjectOptions[0].id);
    } else if (subjectOptions.length === 0) {
      setSubjectId("");
    }
  }, [subjectOptions, subjectId]);

  useEffect(() => {
    if (!classId || !subjectId) {
      setGradebook(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setValidationError("");
    setDraftRestored(false);

    gradesApi
      .getClassGradebook({ classId, subjectId, academicYear, semester }, controller.signal)
      .then((gb) => {
        setGradebook(gb);
        const initial: Record<string, Record<string, string>> = {};
        for (const a of gb.assessments) {
          initial[a.id] = {};
          for (const st of gb.students) {
            const existing = st.marks[a.id];
            initial[a.id][st.studentId] = existing !== undefined ? String(existing.score) : "";
          }
        }
        try {
          const rawDraft = window.localStorage.getItem(
            `owlrn-marks-draft:${classId}:${subjectId}:${academicYear}:${semester}`,
          );
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as Record<string, Record<string, string>>;
            let applied = false;
            for (const a of gb.assessments) {
              const draftForA = parsed[a.id];
              if (!draftForA) continue;
              for (const st of gb.students) {
                if (draftForA[st.studentId] !== undefined && draftForA[st.studentId] !== initial[a.id][st.studentId]) {
                  initial[a.id][st.studentId] = draftForA[st.studentId];
                  applied = true;
                }
              }
            }
            if (applied) setDraftRestored(true);
          }
        } catch {
          // ignore invalid draft
        }
        setDraftScores(initial);
      })
      .catch((err) => {
        const msg = handleError(err, onUnauthorized, "Could not load gradebook.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [classId, subjectId, academicYear, semester, reloadTick, onUnauthorized]);

  function updateScore(assessmentId: string, studentId: string, value: string) {
    setNotice("");
    setValidationError("");
    setDraftScores((curr) => {
      const next = {
        ...curr,
        [assessmentId]: {
          ...(curr[assessmentId] ?? {}),
          [studentId]: value,
        },
      };
      if (draftKey) {
        try {
          window.localStorage.setItem(draftKey, JSON.stringify(next));
        } catch {
          // storage full or unavailable
        }
      }
      return next;
    });
  }

  async function addAssessment(event: FormEvent) {
    event.preventDefault();
    if (!classId || !subjectId) return;
    setError("");
    setNotice("");
    try {
      await gradesApi.createAssessment({
        classId,
        subjectId,
        academicYear,
        semester,
        title: title.trim(),
        type,
        maxMark: Number(maxMark),
        weight: Number(weight),
      });
      setTitle("");
      setNotice("Assessment added.");
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not create assessment.");
      if (msg) setError(msg);
    }
  }

  async function deleteAssessment(assessment: AssessmentRecord) {
    setError("");
    setNotice("");
    try {
      await gradesApi.deleteAssessment(assessment.id);
      setNotice(`Deleted "${assessment.title}".`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not delete assessment.");
      if (msg) setError(msg);
    }
  }

  async function saveAllMarks() {
    if (!gradebook) return;
    setValidationError("");
    setError("");
    setNotice("");

    const payloads: Array<{ assessmentId: string; marks: Array<{ studentId: string; score: number }> }> = [];
    for (const assessment of gradebook.assessments) {
      const rows: Array<{ studentId: string; score: number }> = [];
      for (const student of gradebook.students) {
        const raw = (draftScores[assessment.id]?.[student.studentId] ?? "").trim();
        if (raw === "") continue;
        const num = Number(raw);
        if (Number.isNaN(num) || num < 0 || num > assessment.maxMark) {
          setValidationError(
            `${student.fullName} — ${assessment.title}: mark must be between 0 and ${assessment.maxMark}.`,
          );
          return;
        }
        rows.push({ studentId: student.studentId, score: num });
      }
      if (rows.length > 0) payloads.push({ assessmentId: assessment.id, marks: rows });
    }

    if (payloads.length === 0) {
      setValidationError("Enter at least one mark before saving.");
      return;
    }

    setSaving(true);
    try {
      let created = 0;
      let updated = 0;
      for (const batch of payloads) {
        const res = await gradesApi.upsertMarks(batch.assessmentId, batch.marks);
        created += res.created;
        updated += res.updated;
      }
      if (draftKey) window.localStorage.removeItem(draftKey);
      setDraftRestored(false);
      setNotice(`Marks saved (${created} new, ${updated} updated).`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not save marks.");
      if (msg) setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish() {
    if (!gradebook) return;
    setError("");
    setNotice("");
    try {
      const next = !gradebook.isPublished;
      await gradesApi.publish({
        classId: gradebook.classId,
        subjectId: gradebook.subjectId,
        academicYear: gradebook.academicYear,
        semester: gradebook.semester,
        isPublished: next,
      });
      setNotice(next ? "Results published to students and parents." : "Results unpublished (hidden from students and parents).");
      setReloadTick((t) => t + 1);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not update publication status.");
      if (msg) setError(msg);
    }
  }

  async function openAudit(assessment: AssessmentRecord) {
    setAuditAssessment(assessment);
    setAuditRows([]);
    try {
      const rows = await gradesApi.getAssessmentAudit(assessment.id);
      setAuditRows(rows);
    } catch (err) {
      const msg = handleError(err, onUnauthorized, "Could not load mark audit trail.");
      if (msg) setError(msg);
    }
  }

  return (
    <S2Page
      title="Gradebook"
      description="Create weighted assessments, record marks with automatic local drafts, and publish results when ready."
    >
      <div className="attendance-toolbar">
        <label className="filter-select">
          <span>Class</span>
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.academicYear})</option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span>Subject</span>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjectOptions.length === 0 && <option value="">No assigned subjects</option>}
            {subjectOptions.map((s) => (
              <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
            ))}
          </select>
        </label>
        <label className="filter-select">
          <span>Semester</span>
          <select value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            <option value={1}>Semester 1</option>
            <option value={2}>Semester 2</option>
          </select>
        </label>
        {gradebook && (
          <button
            type="button"
            className={gradebook.isPublished ? "secondary-button" : "primary-button compact"}
            onClick={() => void togglePublish()}
          >
            {gradebook.isPublished ? "Unpublish results" : "Publish results"}
          </button>
        )}
      </div>

      {gradebook && (
        <div className="s2-status-strip">
          <span className={`status-chip ${gradebook.isPublished ? "status-active" : "status-late"}`}>
            {gradebook.isPublished ? "Published" : "Draft — Not yet published"}
          </span>
          <span className="s2-weight-label">
            Total assessment weight: <strong>{gradebook.totalWeight}%</strong>
            {gradebook.totalWeight !== 100 ? " (target: 100%)" : ""}
          </span>
          {draftRestored && <span className="info-note" style={{ padding: "4px 8px" }}>Unsaved local draft restored</span>}
        </div>
      )}

      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      {validationError && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{validationError}</div>}
      {notice && <div className="info-note" role="status" style={{ marginBottom: 12 }}>{notice}</div>}

      {classId && subjectId && (
        <form className="panel s2-inline-form" onSubmit={(e) => void addAssessment(e)}>
          <label>Assessment title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Quiz 1" required /></label>
          <label>
            Type
            <select value={type} onChange={(e) => setType(e.target.value as AssessmentType)}>
              <option value="quiz">Quiz</option>
              <option value="test">Test</option>
              <option value="assignment">Assignment</option>
              <option value="midterm">Midterm</option>
              <option value="final">Final</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>Max mark<input type="number" step="0.01" min="0.01" value={maxMark} onChange={(e) => setMaxMark(e.target.value)} required /></label>
          <label>Weight %<input type="number" step="0.01" min="0.01" max="100" value={weight} onChange={(e) => setWeight(e.target.value)} required /></label>
          <button type="submit" className="primary-button compact"><Plus size={15} /> Add assessment</button>
        </form>
      )}

      {gradebook && gradebook.assessments.length > 0 && (
        <div className="s2-assessment-list">
          {gradebook.assessments.map((a) => (
            <div className="s2-assessment-chip s2-clickable-chip panel" key={a.id} role="button" tabIndex={0} onClick={() => void openAudit(a)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") void openAudit(a); }}>
              <div>
                <strong>{a.title}</strong>
                <small>{a.type} · / {a.maxMark} · {a.weight}%</small>
              </div>
              <button type="button" className="table-action" aria-label={`Audit history for ${a.title}`} onClick={(e) => { e.stopPropagation(); void openAudit(a); }}>
                <History size={14} />
              </button>
              <button type="button" className="table-action" aria-label={`Delete ${a.title}`} onClick={(e) => { e.stopPropagation(); void deleteAssessment(a); }}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className={`data-table-wrap panel ${loading ? "is-loading" : ""}`}>
        {!subjectId ? (
          <div className="empty-panel">Select an assigned class and subject to open the gradebook.</div>
        ) : !gradebook || gradebook.assessments.length === 0 ? (
          <div className="empty-panel">Add an assessment above to begin entering marks.</div>
        ) : gradebook.students.length === 0 ? (
          <div className="empty-panel">No actively enrolled students in this class.</div>
        ) : (
          <table className="data-table s2-grade-table">
            <thead>
              <tr>
                <th>Student</th>
                {gradebook.assessments.map((a) => (
                  <th key={a.id}>{a.title}<br /><small>/ {a.maxMark} ({a.weight}%)</small></th>
                ))}
                <th>Total</th>
                <th>Grade</th>
              </tr>
            </thead>
            <tbody>
              {gradebook.students.map((st) => {
                const liveTotal = gradebook.assessments.reduce((sum, a) => {
                  const raw = (draftScores[a.id]?.[st.studentId] ?? "").trim();
                  const val = raw === "" ? 0 : Number(raw);
                  if (Number.isNaN(val) || a.maxMark <= 0) return sum;
                  return sum + (val / a.maxMark) * a.weight;
                }, 0);
                const rounded = Math.round(liveTotal * 100) / 100;
                return (
                  <tr key={st.studentId}>
                    <td>
                      <strong>{st.fullName}</strong>
                      <div className="s2-subtext">{st.studentCode} · Sec {st.sectionName}</div>
                    </td>
                    {gradebook.assessments.map((a) => {
                      const raw = draftScores[a.id]?.[st.studentId] ?? "";
                      const num = raw.trim() === "" ? null : Number(raw);
                      const invalid = num !== null && (Number.isNaN(num) || num < 0 || num > a.maxMark);
                      return (
                        <td key={a.id}>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            max={a.maxMark}
                            className={`s2-mark-input ${invalid ? "s2-mark-invalid" : ""}`}
                            aria-label={`${st.fullName} ${a.title}`}
                            value={raw}
                            onChange={(e) => updateScore(a.id, st.studentId, e.target.value)}
                          />
                        </td>
                      );
                    })}
                    <td><strong>{rounded.toFixed(2)}</strong></td>
                    <td><span className="role-chip">{previewLetterGrade(rounded)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {gradebook && gradebook.assessments.length > 0 && gradebook.students.length > 0 && (
        <div className="attendance-actions">
          <span>Draft auto-saved locally on this device so brief disconnects never lose entered marks.</span>
          <button type="button" className="primary-button compact" disabled={saving} onClick={() => void saveAllMarks()}>
            <Check size={15} /> {saving ? "Saving…" : "Save marks"}
          </button>
        </div>
      )}

      {auditAssessment && (
        <div className="modal-scrim" role="presentation" onClick={() => setAuditAssessment(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="mark-audit-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">MARK AUDIT TRAIL</p>
                <h2 id="mark-audit-title">{auditAssessment.title}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setAuditAssessment(null)}><X size={18} /></button>
            </div>
            {auditRows.length === 0 ? (
              <div className="empty-panel">No mark changes recorded yet.</div>
            ) : (
              <div className="s2-timeline">
                {auditRows.map((entry) => (
                  <div className="s2-timeline-item" key={entry.id}>
                    <strong>{entry.action.toUpperCase()} · {formatPersonName(entry.student?.user) || entry.student?.studentId || "Student"}</strong>
                    <span>{entry.oldScore ?? "—"} → {entry.newScore ?? "deleted"}</span>
                    <small>{formatPersonName(entry.changedBy) || entry.changedBy?.username || "Staff"} · {formatAuditTime(entry.changedAt, calendarSystem)}</small>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </S2Page>
  );
}

export function StudentGradesScreen({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [semester, setSemester] = useState(1);
  const [report, setReport] = useState<StudentGradesReport | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "unpublished">("all");
  const [selectedSubject, setSelectedSubject] = useState<StudentGradesReport["subjects"][number] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    gradesApi
      .getMyGrades({ semester }, controller.signal)
      .then((data) => setReport(data))
      .catch((err) => {
        const msg = handleError(err, onUnauthorized, "Could not load your grades.");
        if (msg) setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [semester, onUnauthorized]);

  function downloadCsv() {
    if (!report) return;
    const header = ["Subject", "Teacher", "Total", "Letter Grade", "Status"];
    const lines = report.subjects.map((s) => [
      `${s.subjectCode} ${s.subjectName}`,
      s.teacherName ?? "",
      s.isPublished && s.total !== null ? String(s.total) : "—",
      s.isPublished && s.letterGrade ? s.letterGrade : "—",
      s.status,
    ]);
    const csv = [header, ...lines].map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `owlrn-grades-semester-${semester}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <S2Page title="My grades" description="View your published semester results. Unpublished subjects remain hidden until released.">
      <div className="attendance-toolbar no-print">
        <label className="filter-select">
          <span>Semester</span>
          <select value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            <option value={1}>Semester 1</option>
            <option value={2}>Semester 2</option>
          </select>
        </label>
        <button type="button" className="secondary-button" disabled={!report} onClick={downloadCsv}>
          <Download size={15} /> Download
        </button>
        <button type="button" className="secondary-button" disabled={!report} onClick={() => window.print()}>
          <Printer size={15} /> Print
        </button>
      </div>

      {error && <div className="inline-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

      {report?.student && (
        <section className="panel s2-report-header">
          <div>
            <strong>{report.student.fullName}</strong>
            <small>{report.student.studentId} · Grade {report.student.gradeLevel} Section {report.student.section}</small>
          </div>
          <div className="s2-report-meta">
            <span>Academic year: <strong>{report.academicYear ?? "—"}</strong></span>
            <span>Semester: <strong>{report.semester}</strong></span>
          </div>
        </section>
      )}

      <div className={`summary-cards ${loading ? "is-loading" : ""}`}>
        <button type="button" className={`summary-card clickable-card ${statusFilter === "published" ? "summary-card-active" : ""}`} onClick={() => setStatusFilter((c) => (c === "published" ? "all" : "published"))}>
          <span>Published subjects</span>
          <strong>{report ? `${report.summary.publishedCount} / ${report.summary.totalSubjects}` : "—"}</strong>
          <small>Click to filter published</small>
        </button>
        <button type="button" className="summary-card clickable-card" onClick={() => setStatusFilter("published")}>
          <span>Published total</span>
          <strong>{report?.summary.publishedTotal !== null && report?.summary.publishedTotal !== undefined ? report.summary.publishedTotal.toFixed(2) : "—"}</strong>
          <small>Sum of published subjects</small>
        </button>
        <button type="button" className="summary-card clickable-card" onClick={() => setStatusFilter("all")}>
          <span>Average</span>
          <strong>{report?.summary.publishedAverage !== null && report?.summary.publishedAverage !== undefined ? `${report.summary.publishedAverage.toFixed(2)}%` : "—"}</strong>
          <small>Click to show all subjects</small>
        </button>
        <button type="button" className={`summary-card clickable-card ${statusFilter === "unpublished" ? "summary-card-active" : ""}`} onClick={() => setStatusFilter((c) => (c === "unpublished" ? "all" : "unpublished"))}>
          <span>Class rank</span>
          <strong className="s2-rank-value">{report?.summary.rankLabel ?? "Pending final results"}</strong>
          <small>{report?.summary.allPublished ? "All subjects finalized" : "Click to see pending subjects"}</small>
        </button>
      </div>

      <div className={`data-table-wrap panel ${loading ? "is-loading" : ""}`}>
        {!loading && (!report || report.subjects.length === 0) ? (
          <div className="empty-panel">No subjects found for this semester.</div>
        ) : (
          <table className="data-table s2-grades-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Teacher</th>
                <th>Assessments</th>
                <th>Total / 100</th>
                <th>Grade</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(report?.subjects ?? [])
                .filter((s) =>
                  statusFilter === "published"
                    ? s.isPublished
                    : statusFilter === "unpublished"
                      ? !s.isPublished
                      : true,
                )
                .map((subject) => (
                <tr key={subject.subjectId} className="clickable-row" onClick={() => setSelectedSubject(subject)}>
                  <td data-label="Subject"><strong>{subject.subjectName}</strong><div className="s2-subtext">{subject.subjectCode}</div></td>
                  <td data-label="Teacher">{subject.teacherName ?? "—"}</td>
                  <td data-label="Assessments">
                    {subject.isPublished && subject.components ? (
                      subject.components.length === 0 ? (
                        "—"
                      ) : (
                        <div className="s2-components">
                          {subject.components.map((c) => (
                            <span key={c.assessmentId}>{c.title}: {c.score ?? "—"}/{c.maxMark}</span>
                          ))}
                        </div>
                      )
                    ) : (
                      "—"
                    )}
                  </td>
                  <td data-label="Total / 100">{subject.isPublished && subject.total !== null ? <strong>{subject.total.toFixed(2)}</strong> : "—"}</td>
                  <td data-label="Grade">{subject.isPublished && subject.letterGrade ? <span className="role-chip">{subject.letterGrade}</span> : "—"}</td>
                  <td data-label="Status">
                    {subject.isPublished ? (
                      <span className="status-chip status-active">Published</span>
                    ) : (
                      <span className="status-chip status-late"><Lock size={11} /> Not yet published</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {selectedSubject && (
        <div className="modal-scrim" role="presentation" onClick={() => setSelectedSubject(null)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="subject-grade-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">{selectedSubject.subjectCode}</p>
                <h2 id="subject-grade-modal">{selectedSubject.subjectName}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setSelectedSubject(null)}><X size={18} /></button>
            </div>
            <p className="field-help" style={{ marginBottom: 12 }}>Teacher: {selectedSubject.teacherName ?? "Unassigned"}</p>
            {selectedSubject.isPublished && selectedSubject.components ? (
              <div className="s2-timeline">
                {selectedSubject.components.map((c) => (
                  <div className="s2-timeline-item" key={c.assessmentId}>
                    <strong>{c.title} ({c.type})</strong>
                    <span>Score: {c.score ?? "—"} / {c.maxMark} · Weight: {c.weight}% · Weighted: {c.weightedScore}</span>
                  </div>
                ))}
                <div className="s2-timeline-item">
                  <strong>Final total: {selectedSubject.total?.toFixed(2)} / 100</strong>
                  <span>Letter grade: {selectedSubject.letterGrade}</span>
                </div>
              </div>
            ) : (
              <div className="info-note">This subject is not yet published. Results will appear here once released by your teacher.</div>
            )}
            <div className="modal-actions" style={{ marginTop: 14 }}>
              <button type="button" className="primary-button compact" onClick={() => setSelectedSubject(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </S2Page>
  );
}
