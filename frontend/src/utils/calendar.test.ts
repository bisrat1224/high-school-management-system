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

  it("steps through Pagume without drifting when navigating Ethiopian months", () => {
    // 2026-08-20 is Nehase 14, 2018 E.C. (month 12)
    const nehase = new Date("2026-08-20T12:00:00Z");
    const pagume = shiftCalendarMonth(nehase, "ethiopian", 1);
    const meskerem = shiftCalendarMonth(pagume, "ethiopian", 1);
    const backToPagume = shiftCalendarMonth(meskerem, "ethiopian", -1);
    const backToNehase = shiftCalendarMonth(backToPagume, "ethiopian", -1);

    expect(formatMonthHeading(nehase, "ethiopian")).toMatch(/^Nehas+e 2018 E\.C\.$/);
    expect(formatMonthHeading(pagume, "ethiopian")).toMatch(/^Pagumen? 2018 E\.C\.$/);
    expect(formatMonthHeading(meskerem, "ethiopian")).toBe("Meskerem 2019 E.C.");
    expect(formatMonthHeading(backToPagume, "ethiopian")).toMatch(/^Pagumen? 2018 E\.C\.$/);
    expect(formatMonthHeading(backToNehase, "ethiopian")).toMatch(/^Nehas+e 2018 E\.C\.$/);

    // Round-trip 13 months forward and back returns to the exact starting month
    let cursor = nehase;
    for (let i = 0; i < 13; i += 1) {
      cursor = shiftCalendarMonth(cursor, "ethiopian", 1);
    }
    expect(formatMonthHeading(cursor, "ethiopian")).toMatch(/^Nehas+e 2019 E\.C\.$/);
    for (let i = 0; i < 13; i += 1) {
      cursor = shiftCalendarMonth(cursor, "ethiopian", -1);
    }
    expect(formatMonthHeading(cursor, "ethiopian")).toMatch(/^Nehas+e 2018 E\.C\.$/);
  });
});