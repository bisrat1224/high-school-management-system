import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AttendanceHistoryScreen, CalendarModeSwitch, LandingPage, LoginScreen, SignUpScreen, StudentAttendanceScreen, StudentScreen } from "./S1Screens";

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

  it("supports showing and hiding a signup password", () => {
    render(<MemoryRouter><SignUpScreen onLogin={vi.fn()} /></MemoryRouter>);
    const password = screen.getByLabelText("Password") as HTMLInputElement;

    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password.type).toBe("password");
  });

  it("renders a navigable calendar and exposes both calendar modes", () => {
    render(<AttendanceHistoryScreen role="Teacher" calendarSystem="ethiopian" />);

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));

    expect(screen.getAllByRole("heading", { name: /E.C./ })[0]).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /No class|Present|Absent|Late/ }).length).toBeGreaterThan(30);
  });

  it("uses accessible G.C. and E.C. controls", () => {
    const onChange = vi.fn();
    render(<CalendarModeSwitch value="ethiopian" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Gregorian calendar" }));

    expect(screen.getByRole("button", { name: "Ethiopian calendar" }).textContent).toBe("E.C.");
    expect(onChange).toHaveBeenCalledWith("gregorian");
  });

  it("shows student attendance on a calendar", () => {
    render(<StudentAttendanceScreen calendarSystem="gregorian" />);

    expect(screen.getByRole("region", { name: "My attendance calendar" })).toBeTruthy();
    expect(screen.getAllByText("Present").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Absent").length).toBeGreaterThan(0);
  });

  it("adds a student to the demo list and persists the record", () => {
    render(<StudentScreen role="Office Clerk" calendarSystem="gregorian" />);

    fireEvent.click(screen.getByRole("button", { name: "Register student" }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Mimi Desta" } });
    fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "HS/2026/0101" } });
    fireEvent.change(screen.getByLabelText("Guardian"), { target: { value: "Desta Mimi" } });
    fireEvent.click(screen.getByRole("button", { name: "Save student" }));

    expect(screen.getByText("Student saved")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Mimi Desta")).toBeTruthy();
    expect(window.localStorage.getItem("hsms-demo-students")).toContain("Mimi Desta");
  });
});
