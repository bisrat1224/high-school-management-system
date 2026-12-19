// SAMPLE DATA ONLY (never real student data while developing).
// Replaced by the role-scoped student search API once issue #7 is merged.

const GIVEN_NAMES = ["Selamawit", "Abel", "Hana", "Dawit", "Meron", "Yonas", "Kidist", "Samuel", "Tigist", "Henok", "Rahel", "Biruk"];
const FATHER_NAMES = ["Tadesse", "Girma", "Bekele", "Haile", "Alemu", "Worku", "Negash", "Lemma"];
const GRADES = ["9", "10", "11", "12"];
const SECTIONS = ["A", "B"];
const STUDENTS_PER_CLASS = 6;
const FIRST_SAMPLE_ID_NUMBER = 412;

export const TEACHER_CLASS_IDS = ["9-A", "10-B"];

function makeStudent(index, grade, section) {
  const fatherName = FATHER_NAMES[(index * 3 + Math.floor(index / GIVEN_NAMES.length)) % FATHER_NAMES.length];
  return {
    id: `HS/2019/${String(FIRST_SAMPLE_ID_NUMBER + index).padStart(4, "0")}`,
    fullName: `${GIVEN_NAMES[index % GIVEN_NAMES.length]} ${fatherName}`,
    grade,
    classId: `${grade}-${section}`,
    section,
    status: "Active",
    guardianName: `Ato ${GIVEN_NAMES[(index + 5) % GIVEN_NAMES.length]} ${fatherName}`,
    guardianPhone: `+251 900 000 ${String(index + 1).padStart(3, "0")}`,
  };
}

export const SAMPLE_STUDENTS = GRADES.flatMap((grade, gradeIndex) =>
  SECTIONS.flatMap((section, sectionIndex) =>
    Array.from({ length: STUDENTS_PER_CLASS }, (_, studentIndex) =>
      makeStudent((gradeIndex * SECTIONS.length + sectionIndex) * STUDENTS_PER_CLASS + studentIndex, grade, section),
    ),
  ),
);

export const FILTER_OPTIONS = {
  grades: GRADES,
  classes: GRADES.flatMap((grade) => SECTIONS.map((section) => `${grade}-${section}`)),
  sections: SECTIONS,
};
