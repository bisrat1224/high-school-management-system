import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  academicsApi,
  assignmentsApi,
  attendanceApi,
  authApi,
  gradesApi,
  staffApi,
  subjectsApi,
} from "./api";
import { AttendanceHistoryScreen } from "./S1Screens";
import { GradebookScreen, StaffManagementScreen, StudentGradesScreen } from "./S2Screens";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Sprint 2 Owlrn connected UI", () => {
  it("masks unpublished subjects and triggers print/download on StudentGradesScreen (BR11)", async () => {
    vi.spyOn(gradesApi, "getMyGrades").mockResolvedValueOnce({
      student: {
        id: "st1",
        studentId: "HS/2019/0101",
        fullName: "Selamawit Tadesse",
        gradeLevel: 9,
        section: "A",
        classId: "c1",
      },
      academicYear: "2026/2027",
      semester: 1,
      subjects: [
        {
          subjectId: "sub1",
          subjectCode: "MATH9",
          subjectName: "Mathematics",
          teacherName: "Abebe Worku",
          isPublished: true,
          status: "Published",
          components: [{ assessmentId: "a1", title: "Final", type: "final", score: 88, maxMark: 100, weight: 100, weightedScore: 88 }],
          total: 88,
          letterGrade: "A-",
        },
        {
          subjectId: "sub2",
          subjectCode: "ENG9",
          subjectName: "English",
          teacherName: "Hanna Tesfaye",
          isPublished: false,
          status: "Not yet published",
          components: null,
          total: null,
          letterGrade: null,
        },
      ],
      summary: {
        publishedCount: 1,
        totalSubjects: 2,
        publishedTotal: 88,
        publishedAverage: 88,
        allPublished: false,
        rank: null,
        classSize: 30,
        rankLabel: "Pending final results",
      },
    });
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => undefined);

    render(<StudentGradesScreen onUnauthorized={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("Mathematics")).toBeTruthy();
    });
    expect(screen.getByText("Published")).toBeTruthy();
    expect(screen.getByText("Not yet published")).toBeTruthy();
    expect(screen.getByText("Pending final results")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(printSpy).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  });

  it("retains local mark drafts and validates mark bounds on GradebookScreen (NFR-8.6)", async () => {
    vi.spyOn(academicsApi, "listClasses").mockResolvedValueOnce([
      { id: "c1", name: "Grade 9", gradeLevel: 9, academicYear: "2026/2027", sections: [] },
    ]);
    vi.spyOn(subjectsApi, "list").mockResolvedValueOnce([
      { id: "sub1", code: "MATH9", name: "Mathematics", gradeLevel: 9, department: "Math", isActive: true },
    ]);
    vi.spyOn(assignmentsApi, "list").mockResolvedValueOnce([
      {
        id: "ts1",
        teacherId: "t1",
        teacherCode: "TCH-1",
        teacherName: "Abebe Worku",
        subjectId: "sub1",
        subjectCode: "MATH9",
        subjectName: "Mathematics",
        gradeLevel: 9,
        section: "A",
        academicYear: "2026/2027",
      },
    ]);
    vi.spyOn(gradesApi, "getClassGradebook").mockResolvedValueOnce({
      classId: "c1",
      className: "Grade 9",
      gradeLevel: 9,
      subjectId: "sub1",
      subjectName: "Mathematics",
      academicYear: "2026/2027",
      semester: 1,
      isPublished: false,
      publishedAt: null,
      totalWeight: 20,
      assessments: [
        { id: "a1", classId: "c1", subjectId: "sub1", academicYear: "2026/2027", semester: 1, title: "Quiz 1", type: "quiz", maxMark: 20, weight: 20 },
      ],
      students: [
        { studentId: "st1", studentCode: "HS/2019/0101", fullName: "Selam Tadesse", sectionName: "A", marks: {}, total: 0, letterGrade: "F" },
      ],
    });

    render(<GradebookScreen role="Teacher" calendarSystem="gregorian" onUnauthorized={vi.fn()} />);

    const input = await screen.findByLabelText("Selam Tadesse Quiz 1");
    fireEvent.change(input, { target: { value: "25" } });
    expect(window.localStorage.getItem("owlrn-marks-draft:c1:sub1:2026/2027:1")).toContain('"25"');

    fireEvent.click(screen.getByRole("button", { name: "Save marks" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("between 0 and 20");
    });
  });

  it("submits teaching assignments on StaffManagementScreen", async () => {
    vi.spyOn(staffApi, "list").mockResolvedValue([]);
    vi.spyOn(staffApi, "listTeachers").mockResolvedValue([
      { id: "t1", userId: "tu1", teacherId: "TCH-1", department: "Math", firstName: "Abebe", fathersName: "Worku", grandFathersname: "K" },
    ]);
    vi.spyOn(subjectsApi, "list").mockResolvedValue([
      { id: "sub1", code: "MATH9", name: "Mathematics", gradeLevel: 9, department: "Math", isActive: true },
    ]);
    vi.spyOn(assignmentsApi, "list").mockResolvedValue([]);
    vi.spyOn(authApi, "listUsers").mockResolvedValue([]);
    const createSpy = vi.spyOn(assignmentsApi, "create").mockResolvedValueOnce({
      id: "ts1",
      teacherId: "t1",
      teacherCode: "TCH-1",
      teacherName: "Abebe Worku",
      subjectId: "sub1",
      subjectCode: "MATH9",
      subjectName: "Mathematics",
      gradeLevel: 9,
      section: "A",
      academicYear: "2026/2027",
    });

    render(
      <StaffManagementScreen
        user={{ id: "au1", isActive: true, role: "school administrator" }}
        onUnauthorized={vi.fn()}
      />,
    );

    fireEvent.click(await screen.findByRole("tab", { name: "Teaching assignments" }));
    fireEvent.click(await screen.findByRole("button", { name: "Assign teacher" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        teacherId: "t1",
        subjectId: "sub1",
        gradeLevel: 9,
        section: "A",
        academicYear: "2026/2027",
      });
    });
  });

  it("requires a non-empty reason in the Attendance Correction modal (BR14)", async () => {
    vi.spyOn(academicsApi, "listClasses").mockResolvedValueOnce([
      { id: "c1", name: "Grade 9", gradeLevel: 9, academicYear: "2026/2027", sections: [] },
    ]);
    const todayIso = new Date().toISOString().slice(0, 10);
    vi.spyOn(attendanceApi, "getClassAttendance").mockResolvedValue([
      {
        id: "att-1",
        studentId: "st1",
        classId: "c1",
        date: todayIso,
        status: "ABSENT",
        student: { studentId: "HS/2019/0101", user: { firstName: "Selam", fathersName: "Tadesse" } },
      },
    ]);
    const correctSpy = vi.spyOn(attendanceApi, "correct").mockResolvedValue({
      id: "att-1",
      studentId: "st1",
      classId: "c1",
      date: todayIso,
      status: "EXCUSED",
    });

    render(
      <MemoryRouter>
        <AttendanceHistoryScreen
          user={{ id: "tu1", isActive: true, role: "teacher", permissions: ["attendance:correct"] }}
          role="Teacher"
          calendarSystem="gregorian"
          setCalendarSystem={vi.fn()}
          onUnauthorized={vi.fn()}
        />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Correct" }));
    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));
    expect(screen.getByRole("alert").textContent).toContain("non-empty reason is required");
    expect(correctSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("New status"), { target: { value: "Excused" } });
    fireEvent.change(screen.getByLabelText(/Reason for correction/), { target: { value: "Clinic slip verified" } });
    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));

    await waitFor(() => {
      expect(correctSpy).toHaveBeenCalledWith("att-1", "EXCUSED", "Clinic slip verified");
    });
  });
});
