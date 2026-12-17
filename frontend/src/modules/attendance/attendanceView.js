import { el, labelledField } from "../../utils/dom.js";
import { formatEthiopianDate } from "../../utils/ethiopianDate.js";
import {
  ATTENDANCE_STATUS,
  buildStudentHistory,
  filterRecords,
  groupByDate,
  summarize,
  summarizeByStudent,
} from "./attendanceSummary.js";

const ROLE = Object.freeze({ TEACHER: "teacher", STUDENT: "student" });

// Demo only: the real signed-in user and role come from login and guarded navigation (#4).
const DEMO_STUDENT_ID = "9A-01";

function ethiopianLabel(isoDate) {
  return isoDate ? `Ethiopian date: ${formatEthiopianDate(isoDate)}` : "Ethiopian date: not set";
}

function statusBadge(status) {
  // Status is always written as text; the color is only a hint (team UI rule).
  return el("span", { className: `status status-${status.toLowerCase()}`, text: status });
}

function totalsCards(totals) {
  const card = (label, value) =>
    el("div", { className: "card" }, [
      el("div", { className: "card-label", text: label }),
      el("div", { className: "card-value", text: String(value) }),
    ]);
  return el("div", { className: "cards" }, [
    card(ATTENDANCE_STATUS.PRESENT, totals.present),
    card(ATTENDANCE_STATUS.ABSENT, totals.absent),
    card(ATTENDANCE_STATUS.LATE, totals.late),
  ]);
}

function tableCell(cell) {
  return el("td", {}, [cell instanceof Node ? cell : document.createTextNode(String(cell))]);
}

function table(headings, rows) {
  const head = el("thead", {}, [
    el("tr", {}, headings.map((heading) => el("th", { text: heading, attrs: { scope: "col" } }))),
  ]);
  const body = el("tbody", {}, rows.map((cells) => el("tr", {}, cells.map(tableCell))));
  // The wrapper scrolls sideways on small phones instead of widening the page.
  return el("div", { className: "table-scroll" }, [el("table", {}, [head, body])]);
}

function emptyMessage() {
  return el("p", { className: "message", text: "No attendance records for this selection." });
}

function section(title, content) {
  return el("section", { className: "panel" }, [el("h2", { text: title }), content]);
}

function renderTeacherResults(records, studentNames) {
  if (records.length === 0) return [emptyMessage()];

  const totalsRow = (label, row) => [label, row.present, row.absent, row.late, row.total];
  const dailyRows = groupByDate(records).map((day) => totalsRow(formatEthiopianDate(day.date), day));
  const studentRows = summarizeByStudent(records).map((row) =>
    totalsRow(studentNames.get(row.studentId) ?? row.studentId, row),
  );

  return [
    totalsCards(summarize(records)),
    section("Daily summary", table(["Date", "Present", "Absent", "Late", "Total"], dailyRows)),
    section("Student history", table(["Student", "Present", "Absent", "Late", "Total"], studentRows)),
  ];
}

function renderStudentResults(records) {
  if (records.length === 0) return [emptyMessage()];

  const historyRows = records.map((record) => [formatEthiopianDate(record.date), statusBadge(record.status)]);
  return [totalsCards(summarize(records)), section("My attendance history", table(["Date", "Status"], historyRows))];
}

function buildControls(classes) {
  const classSelect = el(
    "select",
    { attrs: { id: "class-filter" } },
    classes.map((schoolClass) => el("option", { text: schoolClass.name, attrs: { value: schoolClass.id } })),
  );
  const roleSelect = el("select", { attrs: { id: "demo-role" } }, [
    el("option", { text: "Teacher", attrs: { value: ROLE.TEACHER } }),
    el("option", { text: "Student", attrs: { value: ROLE.STUDENT } }),
  ]);
  return {
    roleSelect,
    classSelect,
    classField: labelledField("Class", classSelect),
    fromInput: el("input", { attrs: { id: "from-date", type: "date" } }),
    toInput: el("input", { attrs: { id: "to-date", type: "date" } }),
    fromHint: el("small"),
    toHint: el("small"),
    resetButton: el("button", { className: "button-outline", text: "Reset filters", attrs: { type: "button" } }),
    results: el("div", { attrs: { "aria-live": "polite" } }),
  };
}

function resultsFor({ data, state, studentNames }) {
  if (state.fromDate && state.toDate && state.fromDate > state.toDate) {
    return [el("p", { className: "message error", text: "The From date must be on or before the To date.", attrs: { role: "alert" } })];
  }

  const range = { fromDate: state.fromDate, toDate: state.toDate };
  if (state.role === ROLE.STUDENT) {
    return renderStudentResults(filterRecords(buildStudentHistory(data.records, DEMO_STUDENT_ID), range));
  }
  return renderTeacherResults(filterRecords(data.records, { classId: state.classId, ...range }), studentNames);
}

function refresh(ctx) {
  const { state, ui } = ctx;
  ui.classField.hidden = state.role === ROLE.STUDENT;
  ui.fromHint.textContent = ethiopianLabel(state.fromDate);
  ui.toHint.textContent = ethiopianLabel(state.toDate);
  ui.results.replaceChildren(...resultsFor(ctx));
}

function resetFilters(ctx) {
  const { data, state, ui } = ctx;
  state.classId = data.classes[0].id;
  state.fromDate = "";
  state.toDate = "";
  ui.classSelect.value = state.classId;
  ui.fromInput.value = "";
  ui.toInput.value = "";
  refresh(ctx);
}

function wireEvents(ctx) {
  const { state, ui } = ctx;
  const onChange = (control, apply) =>
    control.addEventListener("change", () => {
      apply(control.value);
      refresh(ctx);
    });

  onChange(ui.roleSelect, (value) => (state.role = value));
  onChange(ui.classSelect, (value) => (state.classId = value));
  onChange(ui.fromInput, (value) => (state.fromDate = value));
  onChange(ui.toInput, (value) => (state.toDate = value));
  ui.resetButton.addEventListener("click", () => resetFilters(ctx));
}

function layoutPage(root, ui) {
  root.replaceChildren(
    el("h1", { text: "Attendance" }),
    el("p", {
      className: "demo-note",
      text: "Demo only: sample data. The real role and records come from login (#4) and the attendance API (#10).",
    }),
    el("div", { className: "filters" }, [
      labelledField("View as (demo)", ui.roleSelect),
      ui.classField,
      labelledField("From", ui.fromInput, ui.fromHint),
      labelledField("To", ui.toInput, ui.toHint),
      ui.resetButton,
    ]),
    ui.results,
  );
}

export function mountAttendancePage(root, data) {
  const ctx = {
    data,
    studentNames: new Map(data.students.map((student) => [student.id, student.name])),
    state: { role: ROLE.TEACHER, classId: data.classes[0].id, fromDate: "", toDate: "" },
    ui: buildControls(data.classes),
  };

  wireEvents(ctx);
  layoutPage(root, ctx.ui);
  refresh(ctx);
}
