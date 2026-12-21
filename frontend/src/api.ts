import { useEffect, useState } from "react";

export type Role = "Administrator" | "Office Clerk" | "Teacher" | "Student" | "Parent";
export type BackendRole =
  | "school administrator"
  | "office clerk"
  | "guidance counselor"
  | "teacher"
  | "class representative"
  | "student"
  | "guardian";

export type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";
export type BackendAttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";

export type AuthUser = {
  id: string;
  isActive: boolean;
  username?: string | null;
  firstName?: string;
  fathersName?: string;
  grandFathersname?: string;
  email?: string | null;
  role?: BackendRole;
  roles?: BackendRole[];
  permissions?: string[];
};

export type ClassSection = {
  id: string;
  name: string;
  classId: string;
};

export type SchoolClass = {
  id: string;
  name: string;
  gradeLevel: number;
  academicYear: string;
  sections: ClassSection[];
};

export type StudentRecord = {
  id: string;
  userId: string;
  studentId: string;
  gradeLevel: number;
  section: string;
  academicYear: string;
  enrollmentStatus: "active" | "transferred" | "graduated" | "withdrawn";
  isClassRepresentative: boolean;
  user: {
    id: string;
    firstName: string;
    fathersName: string;
    grandFathersname: string;
  };
  guardianName?: string | null;
  guardianPhone?: string | null;
};

export type PaginatedStudents = {
  items: StudentRecord[];
  total: number;
  page: number;
  limit: number;
};

export type RosterEntry = {
  id: string;
  studentId: string;
  classId: string;
  sectionId: string;
  section?: { id: string; name: string };
  student?: {
    id: string;
    studentId: string;
    user?: {
      firstName?: string;
      fathersName?: string;
      grandFathersname?: string;
    };
  };
};

export type AttendanceRecord = {
  id: string;
  studentId: string;
  classId: string;
  date: string;
  status: BackendAttendanceStatus;
  student?: {
    studentId?: string;
    user?: {
      firstName?: string;
      fathersName?: string;
      grandFathersname?: string;
    };
  };
};

export type AttendanceSummary = {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  total: number;
};

export type GuardianLink = {
  id: string;
  studentId: string;
  guardianId: string;
  relationship: string;
  isPrimary: boolean;
  isVerified: boolean;
  notificationsEnabled: boolean;
  guardian?: {
    id: string;
    emergencyPhone?: string | null;
    user?: {
      firstName?: string;
      fathersName?: string;
      phoneNumber?: string;
    };
  };
  student?: {
    id: string;
    studentId: string;
    gradeLevel: number;
    section: string;
    user?: {
      firstName?: string;
      fathersName?: string;
      grandFathersname?: string;
    };
  };
};

export type NotificationRecord = {
  id: string;
  recipientId: string;
  studentId: string;
  channel: string;
  message: string;
  isRead: boolean;
  sentAt: string;
};

export type EmploymentStatus = "active" | "on_leave" | "inactive";

export type StaffProfile = {
  id: string;
  userId: string;
  staffCode: string;
  department: string | null;
  position: string | null;
  employmentStatus: EmploymentStatus;
  leaveBalanceDays: number;
  salaryGradeRef?: string | null;
  monthlySalaryRef?: string | null;
  hireDate: string | null;
  user: {
    id: string;
    username: string | null;
    firstName: string;
    fathersName: string;
    grandFathersname: string;
    role: BackendRole;
    email: string | null;
    phoneNumber: string;
    isActive: boolean;
  };
  teacherId: string | null;
  teacherCode: string | null;
};

export type TeacherSummary = {
  id: string;
  userId: string;
  teacherId: string;
  department: string | null;
  firstName: string;
  fathersName: string;
  grandFathersname: string;
};

export type SubjectRecord = {
  id: string;
  code: string;
  name: string;
  gradeLevel: number;
  department: string | null;
  isActive: boolean;
};

export type TeachingAssignment = {
  id: string;
  teacherId: string;
  teacherCode: string;
  teacherName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  gradeLevel: number;
  section: string;
  academicYear: string;
};

export type AssessmentType = "quiz" | "test" | "assignment" | "midterm" | "final" | "other";

export type AssessmentRecord = {
  id: string;
  classId: string;
  subjectId: string;
  academicYear: string;
  semester: number;
  title: string;
  type: AssessmentType;
  maxMark: number;
  weight: number;
};

export type GradebookStudentRow = {
  studentId: string;
  studentCode: string;
  fullName: string;
  sectionName: string;
  marks: Record<string, { id: string; score: number }>;
  total: number;
  letterGrade: string;
};

export type ClassGradebook = {
  classId: string;
  className: string;
  gradeLevel: number;
  subjectId: string;
  subjectName: string;
  academicYear: string;
  semester: number;
  isPublished: boolean;
  publishedAt: string | null;
  totalWeight: number;
  assessments: AssessmentRecord[];
  students: GradebookStudentRow[];
};

export type MarkAuditRecord = {
  id: string;
  assessmentId: string;
  studentId: string;
  action: "create" | "update" | "delete";
  oldScore: string | null;
  newScore: string | null;
  changedAt: string;
  changedBy?: { firstName?: string; fathersName?: string; username?: string | null };
  student?: { studentId?: string; user?: { firstName?: string; fathersName?: string } };
};

export type StudentGradeComponent = {
  assessmentId: string;
  title: string;
  type: AssessmentType;
  score: number | null;
  maxMark: number;
  weight: number;
  weightedScore: number;
};

export type StudentSubjectGrade = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  teacherName: string | null;
  isPublished: boolean;
  status: "Published" | "Not yet published";
  components: StudentGradeComponent[] | null;
  total: number | null;
  letterGrade: string | null;
};

export type StudentGradesReport = {
  student: {
    id: string;
    studentId: string;
    fullName: string;
    gradeLevel: number;
    section: string;
    classId: string;
  } | null;
  academicYear: string | null;
  semester: number;
  subjects: StudentSubjectGrade[];
  summary: {
    publishedCount: number;
    totalSubjects: number;
    publishedTotal: number | null;
    publishedAverage: number | null;
    allPublished: boolean;
    rank: number | null;
    classSize: number;
    rankLabel: string;
  };
};

export type AttendanceAuditRecord = {
  id: string;
  attendanceId: string;
  previousStatus: BackendAttendanceStatus | null;
  newStatus: BackendAttendanceStatus;
  reason: string | null;
  changedById: string;
  changedAt: string;
  changedBy?: { firstName?: string; fathersName?: string; grandFathersname?: string; username?: string | null };
};

export type EnrollmentHistoryEntry = {
  id: string;
  academicYear: string;
  status: "active" | "transferred" | "graduated" | "withdrawn";
  enrolledAt: string;
  class?: { id: string; name: string; gradeLevel: number };
  section?: { id: string; name: string };
};

export type EnrollmentTransferEntry = {
  id: string;
  type: "promotion" | "transfer_internal" | "transfer_external";
  destinationSchool: string | null;
  effectiveAcademicYear: string;
  reason: string | null;
  recordedAt: string;
  fromClass?: { name: string } | null;
  toClass?: { name: string } | null;
  recordedBy?: { firstName?: string; fathersName?: string; username?: string | null } | null;
};

export type EnrollmentHistoryResponse = {
  enrollments: EnrollmentHistoryEntry[];
  transfers: EnrollmentTransferEntry[];
};

function resolveApiBaseUrl(): string {
  const configured = import.meta.env?.VITE_API_URL as string | undefined;
  if (configured?.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && window.location?.hostname) {
    const protocol = window.location.protocol === "https:" ? "https:" : "http:";
    return `${protocol}//${window.location.hostname}:3000`;
  }
  return "http://localhost:3000";
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function buildUrl(path: string, query: Record<string, string | number | undefined | null> = {}): string {
  const url = new URL(path, `${API_BASE_URL}/`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    query?: Record<string, string | number | undefined | null>;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const { method = "GET", body, query, signal } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      credentials: "include",
      ...(signal ? { signal } : {}),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (err) {
    if ((err as { name?: string })?.name === "AbortError") {
      throw err;
    }
    throw new ApiError("Could not reach the server. Please check that the backend is running.", 0);
  }

  if (response.status === 204) {
    return null as T;
  }

  let data: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const bodyObj = data as { message?: string | string[] } | null;
    const rawMessage = Array.isArray(bodyObj?.message)
      ? bodyObj.message.join(", ")
      : bodyObj?.message;
    const message =
      typeof rawMessage === "string" && rawMessage.trim()
        ? rawMessage
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function toUiRole(backendRole?: BackendRole | string): Role {
  switch (backendRole) {
    case "school administrator":
      return "Administrator";
    case "office clerk":
    case "guidance counselor":
      return "Office Clerk";
    case "teacher":
      return "Teacher";
    case "guardian":
      return "Parent";
    case "student":
    case "class representative":
    default:
      return "Student";
  }
}

export function formatPersonName(person?: {
  firstName?: string;
  fathersName?: string;
  grandFathersname?: string;
} | null): string {
  if (!person) return "";
  return [person.firstName, person.fathersName, person.grandFathersname]
    .filter(Boolean)
    .join(" ");
}

export function initialsFor(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "OW"
  );
}

export function formatStatusLabel(status?: string): AttendanceStatus {
  switch (String(status ?? "").toUpperCase()) {
    case "ABSENT":
      return "Absent";
    case "LATE":
      return "Late";
    case "EXCUSED":
      return "Excused";
    case "PRESENT":
    default:
      return "Present";
  }
}

export function toBackendStatus(status: AttendanceStatus): BackendAttendanceStatus {
  return status.toUpperCase() as BackendAttendanceStatus;
}

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<{ user: AuthUser }>("/auth/login", { method: "POST", body: { username, password } }),
  logout: () => apiRequest<null>("/auth/logout", { method: "POST" }),
  me: (signal?: AbortSignal) => apiRequest<AuthUser>("/auth/me", { signal }),
  listUsers: (q?: string, signal?: AbortSignal) =>
    apiRequest<AuthUser[]>("/auth/users", { query: { q }, signal }),
  registerUser: (body: Record<string, unknown>) =>
    apiRequest<AuthUser>("/auth/register", { method: "POST", body }),
  updateUser: (id: string, body: Record<string, unknown>) =>
    apiRequest<AuthUser>(`/auth/users/${encodeURIComponent(id)}`, { method: "PATCH", body }),
  setUserStatus: (id: string, isActive: boolean) =>
    apiRequest<AuthUser>(`/auth/users/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { isActive },
    }),
};

export const academicsApi = {
  listClasses: (signal?: AbortSignal) => apiRequest<SchoolClass[]>("/academics/classes", { signal }),
  getRoster: (classId: string, signal?: AbortSignal) =>
    apiRequest<RosterEntry[]>(`/academics/classes/${encodeURIComponent(classId)}/roster`, { signal }),
  transferStudent: (
    studentId: string,
    body: {
      type: "transfer_internal" | "transfer_external";
      effectiveAcademicYear: string;
      classId?: string;
      sectionId?: string;
      destinationSchool?: string;
      reason?: string;
    },
  ) =>
    apiRequest<unknown>(`/academics/students/${encodeURIComponent(studentId)}/transfer`, {
      method: "POST",
      body,
    }),
  promoteStudent: (
    studentId: string,
    body: {
      classId: string;
      sectionId: string;
      effectiveAcademicYear: string;
      reason?: string;
    },
  ) =>
    apiRequest<unknown>(`/academics/students/${encodeURIComponent(studentId)}/promote`, {
      method: "POST",
      body,
    }),
  getStudentEnrollments: (studentId: string, signal?: AbortSignal) =>
    apiRequest<EnrollmentHistoryResponse>(
      `/academics/students/${encodeURIComponent(studentId)}/enrollments`,
      { signal },
    ),
};

export const studentsApi = {
  search: (
    params: {
      q?: string;
      gradeLevel?: number;
      classId?: string;
      section?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ) => apiRequest<PaginatedStudents>("/students", { query: params, signal }),
  update: (id: string, body: Record<string, unknown>) =>
    apiRequest<StudentRecord>(`/students/${encodeURIComponent(id)}`, { method: "PATCH", body }),
  create: (body: Record<string, unknown>) =>
    apiRequest<StudentRecord>("/students", { method: "POST", body }),
};

export const attendanceApi = {
  getDailySummary: (date: string, signal?: AbortSignal) =>
    apiRequest<AttendanceSummary>("/attendance/summary/daily", { query: { date }, signal }),
  getClassAttendance: (
    classId: string,
    params: { date?: string; fromDate?: string; toDate?: string },
    signal?: AbortSignal,
  ) =>
    apiRequest<AttendanceRecord[]>(`/attendance/class/${encodeURIComponent(classId)}`, {
      query: params,
      signal,
    }),
  getMyAttendance: (params: { fromDate?: string; toDate?: string } = {}, signal?: AbortSignal) =>
    apiRequest<AttendanceRecord[]>("/attendance/me", { query: params, signal }),
  getStudentAttendance: (
    studentId: string,
    params: { fromDate?: string; toDate?: string } = {},
    signal?: AbortSignal,
  ) =>
    apiRequest<AttendanceRecord[]>(`/attendance/student/${encodeURIComponent(studentId)}`, {
      query: params,
      signal,
    }),
  record: (body: {
    classId: string;
    date: string;
    allowUpdate: boolean;
    records: Array<{ studentId: string; status: BackendAttendanceStatus; reason?: string }>;
  }) => apiRequest<{ recorded: number; updated: number }>("/attendance", { method: "POST", body }),
  correct: (attendanceId: string, status: BackendAttendanceStatus, reason: string) =>
    apiRequest<AttendanceRecord>(`/attendance/${encodeURIComponent(attendanceId)}/correct`, {
      method: "PATCH",
      body: { status, reason },
    }),
  getHistory: (attendanceId: string, signal?: AbortSignal) =>
    apiRequest<AttendanceAuditRecord[]>(`/attendance/${encodeURIComponent(attendanceId)}/history`, { signal }),
};

export const guardiansApi = {
  getMyLinks: (signal?: AbortSignal) => apiRequest<GuardianLink[]>("/guardians/me/links", { signal }),
  getLinksForStudent: (studentId: string, signal?: AbortSignal) =>
    apiRequest<GuardianLink[]>(`/guardians/students/${encodeURIComponent(studentId)}/links`, { signal }),
  verifyLink: (linkId: string) =>
    apiRequest<GuardianLink>(`/guardians/links/${encodeURIComponent(linkId)}/verify`, { method: "PATCH" }),
  setNotifications: (linkId: string, notificationsEnabled: boolean) =>
    apiRequest<GuardianLink>(`/guardians/links/${encodeURIComponent(linkId)}/notifications`, {
      method: "PATCH",
      body: { notificationsEnabled },
    }),
};

export const notificationsApi = {
  listForRecipient: (recipientId: string, signal?: AbortSignal) =>
    apiRequest<NotificationRecord[]>(`/notifications/recipient/${encodeURIComponent(recipientId)}`, {
      signal,
    }),
};

export const staffApi = {
  list: (q?: string, signal?: AbortSignal) =>
    apiRequest<StaffProfile[]>("/staff", { query: { q }, signal }),
  listTeachers: (signal?: AbortSignal) =>
    apiRequest<TeacherSummary[]>("/staff/teachers", { signal }),
  create: (body: {
    userId: string;
    staffCode: string;
    department?: string | null;
    position?: string | null;
    employmentStatus?: EmploymentStatus;
    leaveBalanceDays?: number;
    salaryGradeRef?: string | null;
    monthlySalaryRef?: number | null;
    hireDate?: string | null;
  }) => apiRequest<StaffProfile>("/staff", { method: "POST", body }),
  update: (
    id: string,
    body: {
      department?: string | null;
      position?: string | null;
      employmentStatus?: EmploymentStatus;
      leaveBalanceDays?: number;
      salaryGradeRef?: string | null;
      monthlySalaryRef?: number | null;
      hireDate?: string | null;
    },
  ) => apiRequest<StaffProfile>(`/staff/${encodeURIComponent(id)}`, { method: "PATCH", body }),
};

export const subjectsApi = {
  list: (params: { gradeLevel?: number; includeInactive?: boolean } = {}, signal?: AbortSignal) =>
    apiRequest<SubjectRecord[]>("/subjects", {
      query: {
        gradeLevel: params.gradeLevel,
        includeInactive: params.includeInactive ? "true" : undefined,
      },
      signal,
    }),
  create: (body: { code: string; name: string; gradeLevel: number; department?: string | null }) =>
    apiRequest<SubjectRecord>("/subjects", { method: "POST", body }),
  update: (
    id: string,
    body: { code?: string; name?: string; gradeLevel?: number; department?: string | null; isActive?: boolean },
  ) => apiRequest<SubjectRecord>(`/subjects/${encodeURIComponent(id)}`, { method: "PATCH", body }),
  remove: (id: string) =>
    apiRequest<{ deleted: boolean; subject: SubjectRecord }>(`/subjects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const assignmentsApi = {
  list: (
    params: { academicYear?: string; gradeLevel?: number; teacherId?: string; subjectId?: string } = {},
    signal?: AbortSignal,
  ) => apiRequest<TeachingAssignment[]>("/teaching-assignments", { query: params, signal }),
  create: (body: {
    teacherId: string;
    subjectId: string;
    gradeLevel: number;
    section: string;
    academicYear: string;
  }) => apiRequest<TeachingAssignment>("/teaching-assignments", { method: "POST", body }),
  remove: (id: string) =>
    apiRequest<{ deleted: true; id: string }>(`/teaching-assignments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const gradesApi = {
  createAssessment: (body: {
    classId: string;
    subjectId: string;
    academicYear: string;
    semester: number;
    title: string;
    type: AssessmentType;
    maxMark: number;
    weight: number;
  }) => apiRequest<AssessmentRecord>("/assessments", { method: "POST", body }),
  deleteAssessment: (id: string) =>
    apiRequest<{ deleted: true; id: string }>(`/assessments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  upsertMarks: (assessmentId: string, marks: Array<{ studentId: string; score: number }>) =>
    apiRequest<{ saved: number; created: number; updated: number }>(
      `/assessments/${encodeURIComponent(assessmentId)}/marks`,
      { method: "PUT", body: { marks } },
    ),
  getAssessmentAudit: (assessmentId: string, signal?: AbortSignal) =>
    apiRequest<MarkAuditRecord[]>(`/assessments/${encodeURIComponent(assessmentId)}/audit`, { signal }),
  getClassGradebook: (
    params: { classId: string; subjectId: string; academicYear: string; semester: number },
    signal?: AbortSignal,
  ) => apiRequest<ClassGradebook>("/grades/class", { query: params, signal }),
  publish: (body: {
    classId: string;
    subjectId: string;
    academicYear: string;
    semester: number;
    isPublished: boolean;
  }) => apiRequest<{ isPublished: boolean; publishedAt: string | null }>("/grades/publish", { method: "POST", body }),
  getMyGrades: (params: { academicYear?: string; semester?: number } = {}, signal?: AbortSignal) =>
    apiRequest<StudentGradesReport>("/grades/me", { query: params, signal }),
};
