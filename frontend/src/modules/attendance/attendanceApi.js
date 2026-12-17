import { SAMPLE_CLASSES, SAMPLE_RECORDS, SAMPLE_STUDENTS } from "./sampleData.js";

/**
 * Loads everything the attendance screen needs.
 *
 * TODO(#10): replace the sample data with calls to GET /api/v1/attendance/history and
 * GET /api/v1/attendance/summary once that API is merged. The backend does the role
 * filtering (RBAC), so the screen only shows what it is given.
 */
export async function loadAttendanceData() {
  return {
    classes: SAMPLE_CLASSES,
    students: SAMPLE_STUDENTS,
    records: SAMPLE_RECORDS,
  };
}
