import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AttendanceHistoryScreen, LandingPage, LoginScreen, SignUpScreen } from "./S1Screens";

afterEach(cleanup);

describe("Sprint 1 login UI", () => {
  it("shows a clear validation error instead of submitting incomplete credentials", () => {
    render(<MemoryRouter><LoginScreen onLogin={vi.fn()} /></MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("alert").textContent).toContain("at least 8 characters");
  });

  it("submits a valid demo login and selects the chosen role", () => {
    const onLogin = vi.fn();
    render(<MemoryRouter><LoginScreen onLogin={onLogin} /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "demo.user" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "12345678" } });
    fireEvent.change(screen.getByLabelText("Demo role"), { target: { value: "Teacher" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(onLogin).toHaveBeenCalledWith("Teacher");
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
    const onChange = vi.fn();
    render(<AttendanceHistoryScreen role="Teacher" calendarSystem="ethiopian" setCalendarSystem={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(screen.getByRole("button", { name: "Gregorian" }));

    expect(screen.getByRole("group", { name: "Calendar system" })).toBeTruthy();
    expect(onChange).toHaveBeenCalledWith("gregorian");
    expect(screen.getAllByRole("button", { name: /No class|Present|Absent|Late/ }).length).toBeGreaterThan(30);
  });
});
