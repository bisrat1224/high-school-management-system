// SAMPLE DATA ONLY (the team rules say never use real student data while developing).
// Replaced by the attendance history API once issue #10 is merged.

import { ATTENDANCE_STATUS } from "./attendanceSummary.js";

export const SAMPLE_CLASSES = [
  { id: "9-A", name: "Grade 9-A" },
  { id: "10-B", name: "Grade 10-B" },
];

export const SAMPLE_STUDENTS = [
  { id: "9A-01", classId: "9-A", name: "Selamawit Tadesse" },
  { id: "9A-02", classId: "9-A", name: "Abel Girma" },
  { id: "9A-03", classId: "9-A", name: "Hana Bekele" },
  { id: "9A-04", classId: "9-A", name: "Dawit Haile" },
  { id: "9A-05", classId: "9-A", name: "Meron Tesfaye" },
  { id: "9A-06", classId: "9-A", name: "Yonas Assefa" },
  { id: "10B-01", classId: "10-B", name: "Kidist Alemu" },
  { id: "10B-02", classId: "10-B", name: "Samuel Worku" },
  { id: "10B-03", classId: "10-B", name: "Tigist Negash" },
  { id: "10B-04", classId: "10-B", name: "Henok Abate" },
  { id: "10B-05", classId: "10-B", name: "Rahel Lemma" },
  { id: "10B-06", classId: "10-B", name: "Biruk Mekonnen" },
];

// Ten school days, Monday 30 Nov to Friday 11 Dec 2026 (Gregorian).
const SAMPLE_SCHOOL_DAYS = [
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-04",
  "2026-12-07",
  "2026-12-08",
  "2026-12-09",
  "2026-12-10",
  "2026-12-11",
];

// A fixed pattern (not random) so the screen looks the same every time.
const PATTERN_LENGTH = 12;
const ABSENT_SLOT = 0;
const LATE_SLOT = 1;

function pickSampleStatus(studentIndex, dayIndex) {
  const slot = (studentIndex * 7 + dayIndex * 3) % PATTERN_LENGTH;
  if (slot === ABSENT_SLOT) return ATTENDANCE_STATUS.ABSENT;
  if (slot === LATE_SLOT) return ATTENDANCE_STATUS.LATE;
  return ATTENDANCE_STATUS.PRESENT;
}

export const SAMPLE_RECORDS = SAMPLE_STUDENTS.flatMap((student, studentIndex) =>
  SAMPLE_SCHOOL_DAYS.map((date, dayIndex) => ({
    studentId: student.id,
    classId: student.classId,
    date,
    status: pickSampleStatus(studentIndex, dayIndex),
  })),
);
