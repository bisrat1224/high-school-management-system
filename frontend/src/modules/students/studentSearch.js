// Small helpers for the student search and profile screen.
// Filtering, paging and field permissions are decided by the server (#7, BR18). The screen only shows
// what it receives, and only fields it knows how to label, so an unexpected field can never leak onto the page.

export const PAGE_SIZE = 10;

/** Every field a profile may show, in display order. A field the server did not send is simply not shown. */
export const PROFILE_FIELDS = Object.freeze([
  { key: "id", label: "Student ID" },
  { key: "fullName", label: "Full name" },
  { key: "grade", label: "Grade" },
  { key: "classId", label: "Class" },
  { key: "section", label: "Section" },
  { key: "status", label: "Status" },
  { key: "guardianName", label: "Guardian name" },
  { key: "guardianPhone", label: "Guardian phone" },
]);

function hasValue(value) {
  return value !== undefined && value !== null && value !== "";
}

/** The label and value pairs to show for one student. */
export function profileEntries(student) {
  return PROFILE_FIELDS.filter(({ key }) => hasValue(student[key])).map(({ key, label }) => ({
    label,
    value: String(student[key]),
  }));
}

export function totalPages(total, pageSize = PAGE_SIZE) {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** For example "Showing 11–20 of 48". */
export function pageSummary({ page, pageSize = PAGE_SIZE, total }) {
  if (total === 0) return "No students";
  // A page number outside the results (for example after the total shrank) is shown as the nearest real page.
  const shownPage = Math.min(Math.max(page, 1), totalPages(total, pageSize));
  const first = (shownPage - 1) * pageSize + 1;
  const last = Math.min(shownPage * pageSize, total);
  return `Showing ${first}–${last} of ${total}`;
}
