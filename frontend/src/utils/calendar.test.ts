import { describe, expect, it } from "vitest";
import { formatDate, formatMonthHeading, getMonthCalendar, shiftCalendarMonth } from "./calendar";

const anchor = new Date("2026-12-20T12:00:00Z");

describe("calendar utilities", () => {
  it.each(["gregorian", "ethiopian"] as const)("creates a full month grid in %s mode", (system) => {
    const cells = getMonthCalendar(anchor, system, anchor);
    const daysInMonth = cells.filter((cell) => cell.inMonth);

    expect(cells).toHaveLength(42);
    expect(daysInMonth.length).toBeGreaterThanOrEqual(28);
    expect(daysInMonth.length).toBeLessThanOrEqual(31);
    expect(daysInMonth.some((cell) => cell.day === 1)).toBe(true);
    expect(daysInMonth.some((cell) => cell.isToday)).toBe(true);
  });

  it("formats Gregorian and Ethiopian dates explicitly", () => {
    expect(formatDate(anchor, "gregorian")).toMatch(/2026/);
    expect(formatDate(anchor, "ethiopian")).toContain("E.C.");
    expect(formatMonthHeading(anchor, "ethiopian")).toContain("E.C.");
  });

  it.each(["gregorian", "ethiopian"] as const)("moves to another %s month", (system) => {
    const current = formatMonthHeading(anchor, system);
    const next = formatMonthHeading(shiftCalendarMonth(anchor, system, 1), system);

    expect(next).not.toBe(current);
  });
});