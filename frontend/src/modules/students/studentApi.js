import { FILTER_OPTIONS, SAMPLE_STUDENTS, TEACHER_CLASS_IDS } from "./studentSampleData.js";

export class StudentSearchError extends Error {}

export const PERSONA = Object.freeze({ CLERK: "clerk", TEACHER: "teacher" });

// Demo only: pretend to be another role, a slow connection, or a server error. Remove with the sample data.
export const demoConditions = { persona: PERSONA.CLERK, slowConnection: false, failing: false };

const SAMPLE_DELAY_MS = 300;
const SLOW_DELAY_MS = 2500;
const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * TODO(#7): replace the sample data with GET /api/v1/students (search text, grade, class, section, page, pageSize).
 * The server applies BR18: it returns only the students and fields the signed-in role may see, one page at a time.
 */
export async function loadFilterOptions() {
  return FILTER_OPTIONS;
}

function isPermitted(student) {
  return demoConditions.persona === PERSONA.CLERK || TEACHER_CLASS_IDS.includes(student.classId);
}

function withoutRestrictedFields(student) {
  if (demoConditions.persona === PERSONA.CLERK) return student;
  const { guardianName, guardianPhone, ...permittedFields } = student;
  return permittedFields;
}

function matchesSearch(student, { query = "", grade = "", classId = "", section = "" }) {
  const text = query.trim().toLowerCase();
  const matchesText = !text || student.fullName.toLowerCase().includes(text) || student.id.toLowerCase().includes(text);
  return matchesText && (!grade || student.grade === grade) && (!classId || student.classId === classId) && (!section || student.section === section);
}

/** Returns one page: { items, total, page, pageSize }. Throws StudentSearchError when the server cannot be reached. */
export async function searchStudents(params) {
  await pause(demoConditions.slowConnection ? SLOW_DELAY_MS : SAMPLE_DELAY_MS);
  if (demoConditions.failing) throw new StudentSearchError("Could not reach the server");

  const matches = SAMPLE_STUDENTS.filter((student) => isPermitted(student) && matchesSearch(student, params));
  const start = (params.page - 1) * params.pageSize;
  return {
    items: matches.slice(start, start + params.pageSize).map(withoutRestrictedFields),
    total: matches.length,
    page: params.page,
    pageSize: params.pageSize,
  };
}
