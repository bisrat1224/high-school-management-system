// Pure helpers that turn attendance records into totals. No screen code here, so they are easy to test.
// A record looks like: { studentId: "9A-01", classId: "9-A", date: "2026-12-01", status: "Present" }
// Dates are ISO strings (YYYY-MM-DD), which can be compared as plain text.

export const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
});

function emptyTotals() {
  return { present: 0, absent: 0, late: 0, total: 0 };
}

function addToTotals(totals, status) {
  if (status === ATTENDANCE_STATUS.PRESENT) totals.present += 1;
  else if (status === ATTENDANCE_STATUS.ABSENT) totals.absent += 1;
  else if (status === ATTENDANCE_STATUS.LATE) totals.late += 1;
  else return;
  totals.total += 1;
}

/** Keeps only the records that match the chosen class, student and date range (all optional). */
export function filterRecords(records, { classId, studentId, fromDate, toDate } = {}) {
  return records.filter(
    (record) =>
      (!classId || record.classId === classId) &&
      (!studentId || record.studentId === studentId) &&
      (!fromDate || record.date >= fromDate) &&
      (!toDate || record.date <= toDate),
  );
}

/** Counts Present, Absent and Late records. */
export function summarize(records) {
  const totals = emptyTotals();
  for (const record of records) addToTotals(totals, record.status);
  return totals;
}

/** One row of totals per date, newest date first. */
export function groupByDate(records) {
  const byDate = new Map();
  for (const record of records) {
    if (!byDate.has(record.date)) byDate.set(record.date, { date: record.date, ...emptyTotals() });
    addToTotals(byDate.get(record.date), record.status);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** One row of totals per student, in the order the students first appear. */
export function summarizeByStudent(records) {
  const byStudent = new Map();
  for (const record of records) {
    if (!byStudent.has(record.studentId)) {
      byStudent.set(record.studentId, { studentId: record.studentId, ...emptyTotals() });
    }
    addToTotals(byStudent.get(record.studentId), record.status);
  }
  return [...byStudent.values()];
}

/** One student's records, newest date first. */
export function buildStudentHistory(records, studentId) {
  return filterRecords(records, { studentId }).sort((a, b) => b.date.localeCompare(a.date));
}
