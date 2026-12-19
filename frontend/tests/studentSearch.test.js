import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGE_SIZE, pageSummary, profileEntries, totalPages } from "../src/modules/students/studentSearch.js";

const clerkView = {
  id: "HS/2019/0412",
  fullName: "Hana Bekele",
  grade: "9",
  classId: "9-A",
  section: "A",
  status: "Active",
  guardianName: "Ato Abel Bekele",
  guardianPhone: "+251 900 000 003",
};

test("a profile shows every permitted field with its label, in order", () => {
  const labels = profileEntries(clerkView).map((entry) => entry.label);
  assert.deepEqual(labels, ["Student ID", "Full name", "Grade", "Class", "Section", "Status", "Guardian name", "Guardian phone"]);
});

test("fields the server did not send are not shown (teacher view has no guardian details)", () => {
  const { guardianName, guardianPhone, ...teacherView } = clerkView;
  const labels = profileEntries(teacherView).map((entry) => entry.label);
  assert.equal(labels.includes("Guardian phone"), false);
  assert.equal(labels.includes("Guardian name"), false);
  assert.equal(labels.length, 6);
});

test("empty values are not shown", () => {
  const entries = profileEntries({ ...clerkView, guardianPhone: "", guardianName: null });
  assert.equal(entries.length, 6);
});

test("a field the screen does not know about is never shown", () => {
  const entries = profileEntries({ ...clerkView, nationalId: "SECRET-1", password: "oops" });
  assert.equal(entries.some((entry) => entry.value === "SECRET-1" || entry.value === "oops"), false);
});

test("values are shown as text", () => {
  const entry = profileEntries({ grade: 9 }).find((item) => item.label === "Grade");
  assert.equal(entry.value, "9");
});

test("totalPages rounds up and is never below 1", () => {
  assert.equal(totalPages(0), 1);
  assert.equal(totalPages(PAGE_SIZE), 1);
  assert.equal(totalPages(PAGE_SIZE + 1), 2);
  assert.equal(totalPages(48), 5);
});

test("pageSummary describes the first, last and empty pages", () => {
  assert.equal(pageSummary({ page: 1, total: 48 }), "Showing 1–10 of 48");
  assert.equal(pageSummary({ page: 5, total: 48 }), "Showing 41–48 of 48");
  assert.equal(pageSummary({ page: 1, total: 0 }), "No students");
});

test("pageSummary never shows an impossible range when the page is past the end", () => {
  assert.equal(pageSummary({ page: 10, total: 5 }), "Showing 1–5 of 5");
  assert.equal(pageSummary({ page: 0, total: 48 }), "Showing 1–10 of 48");
});
