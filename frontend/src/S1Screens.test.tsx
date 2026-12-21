import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { academicsApi, attendanceApi, authApi, studentsApi } from "./api";
import { AttendanceHistoryScreen, ComingSoonScreen, LandingPage, LoginScreen, StudentAttendanceScreen, StudentScreen, TeacherAttendanceScreen } from "./S1Screens";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Sprint 1 Owlrn connected UI", () => {
  it("shows a clear validation error instead of submitting incomplete credentials", () => {
    render(<MemoryRouter><LoginScreen onLogin={vi.fn()} /></MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("alert").textContent).toContain("Enter your username and password.");
  });

  it("submits credentials to the backend auth API and passes the returned user to onLogin", async () => {
    const user = { id: "u1", isActive: true, username: "abebe.worku", firstName: "Abebe", role: "teacher" as const };
    const loginSpy = vi.spyOn(authApi, "login").mockResolvedValueOnce({ user });
    const onLogin = vi.fn();

    render(<MemoryRouter><LoginScreen onLogin={onLogin} /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "abebe.worku" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "HsmsDemo1!" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith("abebe.worku", "HsmsDemo1!");
      expect(onLogin).toHaveBeenCalledWith(user);
    });
  });

  it("supports showing and hiding the login password and displays expired session banner", () => {
    render(
      <MemoryRouter initialEntries={["/login?reason=expired"]}>
        <LoginScreen onLogin={vi.fn()} />
      </MemoryRouter>,
    );
    const password = screen.getByLabelText("Password") as HTMLInputElement;

    expect(screen.getByRole("status").textContent).toContain("session expired");
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password.type).toBe("password");
  });

  it("shows the public Owlrn landing page actions", () => {
    const onLogin = vi.fn();
    const onSignUp = vi.fn();
    render(<LandingPage onLogin={onLogin} onSignUp={onSignUp} />);

    fireEvent.click(screen.getByRole("button", { name: "Open your workspace" }));
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));

    expect(onLogin).toHaveBeenCalledOnce();
    expect(onSignUp).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { name: "Owlrn" })).toBeTruthy();
  });

  it("renders a navigable Ethiopian calendar with Excused legend", async () => {
    vi.spyOn(academicsApi, "listClasses").mockResolvedValueOnce([
      { id: "c1", name: "Grade 9", gradeLevel: 9, academicYear: "2026/2027", sections: [] },
    ]);
    vi.spyOn(attendanceApi, "getClassAttendance").mockResolvedValue([]);
    const onChange = vi.fn();

    render(
      <MemoryRouter>
        <AttendanceHistoryScreen
          role="Teacher"
          calendarSystem="ethiopian"
          setCalendarSystem={onChange}
          onUnauthorized={vi.fn()}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));

    expect(screen.getByText("Excused", { selector: ".calendar-legend span" })).toBeTruthy();
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /No class|Present|Absent|Late|Excused/ }).length).toBeGreaterThan(30);
    });
  });

  it("offers Present, Absent, Late, and Excused statuses on teacher attendance entry", async () => {
    vi.spyOn(academicsApi, "listClasses").mockResolvedValueOnce([
      { id: "c1", name: "Grade 9", gradeLevel: 9, academicYear: "2026/2027", sections: [] },
    ]);
    vi.spyOn(academicsApi, "getRoster").mockResolvedValueOnce([
      {
        id: "e1",
        studentId: "st-1",
        classId: "c1",
        sectionId: "s1",
        student: { id: "st-1", studentId: "HS/2019/0101", user: { firstName: "Selam", fathersName: "Tadesse" } },
      },
    ]);
    vi.spyOn(attendanceApi, "getClassAttendance").mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <TeacherAttendanceScreen
          calendarSystem="gregorian"
          setCalendarSystem={vi.fn()}
          onUnauthorized={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Excused" })).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: "Present" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Absent" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Late" })).toBeTruthy();
  });

  it("loads students by default once without abort-looping and filters on search", async () => {
    vi.spyOn(academicsApi, "listClasses").mockResolvedValueOnce([
      { id: "c1", name: "Grade 9", gradeLevel: 9, academicYear: "2026/2027", sections: [{ id: "s1", name: "A", classId: "c1" }] },
    ]);
    const searchSpy = vi.spyOn(studentsApi, "search").mockResolvedValue({
      items: [
        {
          id: "st-1",
          userId: "u1",
          studentId: "HS/2019/0101",
          gradeLevel: 9,
          section: "A",
          academicYear: "2026/2027",
          enrollmentStatus: "active",
          isClassRepresentative: false,
          user: { id: "u1", firstName: "Selamawit", fathersName: "Tadesse", grandFathersname: "Alemayehu" },
        },
      ],
      total: 1,
      page: 1,
      limit: 12,
    });

    render(
      <MemoryRouter>
        <StudentScreen role="Office Clerk" calendarSystem="gregorian" onUnauthorized={vi.fn()} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Selamawit Tadesse Alemayehu")).toBeTruthy();
    });
    // Ensure debounced filter hooks stay stable and don't re-trigger in a loop
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(searchSpy).toHaveBeenCalledTimes(1);
    expect(searchSpy.mock.calls[0][1]?.aborted).toBe(false);

    fireEvent.change(screen.getByPlaceholderText("Search name or student ID"), {
      target: { value: "Selam" },
    });
    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledTimes(2);
    });
    expect(searchSpy.mock.calls[1][0]).toMatchObject({ q: "Selam" });
  });

  it("opens roadmap details when clicking a ComingSoon card", () => {
    render(<ComingSoonScreen />);

    fireEvent.click(screen.getByRole("button", { name: /Learning progress/i }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(/Target Sprint 2/)).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("filters StudentAttendanceScreen calendar when clicking a status summary card", async () => {
    vi.spyOn(attendanceApi, "getMyAttendance").mockResolvedValueOnce([
      { id: "a1", studentId: "s1", classId: "c1", date: "2026-12-18", status: "PRESENT" },
      { id: "a2", studentId: "s1", classId: "c1", date: "2026-12-19", status: "EXCUSED" },
    ]);

    render(
      <StudentAttendanceScreen
        calendarSystem="gregorian"
        setCalendarSystem={vi.fn()}
        onUnauthorized={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "December 18, 2026: Present" })).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: "December 19, 2026: Excused" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Excused/i }));
    expect(screen.getByRole("button", { name: "December 18, 2026: No record" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "December 19, 2026: Excused" })).toBeTruthy();
  });

  it("shows a live attendance pie chart and puts student classes above attendance in the sidebar", async () => {
    vi.spyOn(authApi, "me").mockResolvedValueOnce({
      id: "u-student",
      isActive: true,
      username: "selamawit.tadesse",
      firstName: "Selamawit",
      role: "student",
    });
    vi.spyOn(attendanceApi, "getMyAttendance").mockResolvedValueOnce([
      { id: "a1", studentId: "s1", classId: "c1", date: "2026-12-18", status: "PRESENT" },
      { id: "a2", studentId: "s1", classId: "c1", date: "2026-12-19", status: "LATE" },
      { id: "a3", studentId: "s1", classId: "c1", date: "2026-12-20", status: "ABSENT" },
    ]);
    vi.spyOn(academicsApi, "listClasses").mockResolvedValueOnce([
      { id: "c1", name: "Grade 9", gradeLevel: 9, academicYear: "2026/2027", sections: [] },
    ]);

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <App />
      </MemoryRouter>,
    );

    const pie = await screen.findByRole("img", { name: /attendance pie chart/ });
    expect(pie.getAttribute("aria-label")).toContain("66.7 percent present");
    expect(pie.getAttribute("aria-label")).toContain("33.3 percent absent");

    const links = screen.getAllByRole("link");
    const classesIndex = links.findIndex((link) => link.textContent?.includes("My classes"));
    const gradesIndex = links.findIndex((link) => link.textContent?.includes("My grades"));
    const attendanceIndex = links.findIndex((link) => link.textContent?.includes("My attendance"));
    expect(classesIndex).toBeGreaterThan(-1);
    expect(gradesIndex).toBeGreaterThan(classesIndex);
    expect(attendanceIndex).toBeGreaterThan(classesIndex);
  });
});
