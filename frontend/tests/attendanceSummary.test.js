import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildStudentHistory,
  filterRecords,
  groupByDate,
  summarize,
  summarizeByStudent,
} from "../src/modules/attendance/attendanceSummary.js";

const records = [
  { studentId: "A1", classId: "9-A", date: "2026-12-01", status: "Present" },
  { studentId: "A2", classId: "9-A", date: "2026-12-01", status: "Absent" },
  { studentId: "A1", classId: "9-A", date: "2026-12-02", status: "Late" },
  { studentId: "A2", classId: "9-A", date: "2026-12-02", status: "Present" },
  { studentId: "B1", classId: "10-B", date: "2026-12-02", status: "Present" },
];

test("filterRecords keeps only the chosen class", () => {
  assert.equal(filterRecords(records, { classId: "10-B" }).length, 1);
});

test("filterRecords includes both ends of the date range", () => {
  const result = filterRecords(records, { fromDate: "2026-12-02", toDate: "2026-12-02" });
  assert.equal(result.length, 3);
});

test("summarize counts Present, Absent, Late and total", () => {
  assert.deepEqual(summarize(records), { present: 3, absent: 1, late: 1, total: 5 });
});

test("summarize ignores records with an unknown status", () => {
  assert.deepEqual(summarize([{ status: "Excused" }]), { present: 0, absent: 0, late: 0, total: 0 });
});

test("groupByDate gives one row per date, newest first", () => {
  const rows = groupByDate(records);
  assert.deepEqual(rows.map((row) => row.date), ["2026-12-02", "2026-12-01"]);
  assert.equal(rows[0].total, 3);
});

test("summarizeByStudent gives one row per student", () => {
  const rows = summarizeByStudent(filterRecords(records, { classId: "9-A" }));
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { studentId: "A1", present: 1, absent: 0, late: 1, total: 2 });
});

test("buildStudentHistory returns only that student, newest first", () => {
  const history = buildStudentHistory(records, "A1");
  assert.deepEqual(history.map((record) => record.date), ["2026-12-02", "2026-12-01"]);
});
