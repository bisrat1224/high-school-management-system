export type CalendarSystem = "gregorian" | "ethiopian";

export type CalendarCell = {
  date: Date;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isoDate: string;
};

type DateParts = { day: number; month: number; year: number; monthName: string };

const ADDIS_ABABA = "Africa/Addis_Ababa";
const ethiopianPartsFormatter = new Intl.DateTimeFormat("en-US-u-ca-ethiopic-nu-latn", {
  timeZone: ADDIS_ABABA,
  day: "numeric",
  month: "numeric",
  year: "numeric",
});
const ethiopianMonthFormatter = new Intl.DateTimeFormat("en-US-u-ca-ethiopic", {
  timeZone: ADDIS_ABABA,
  month: "long",
});
const gregorianPartsFormatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
  timeZone: ADDIS_ABABA,
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

function readParts(date: Date, system: CalendarSystem): DateParts {
  const formatter = system === "ethiopian" ? ethiopianPartsFormatter : gregorianPartsFormatter;
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return {
    day: Number(parts.day),
    month: Number(parts.month),
    year: Number(parts.year),
    monthName: system === "ethiopian" ? ethiopianMonthFormatter.format(date) : new Intl.DateTimeFormat("en", { month: "long", timeZone: ADDIS_ABABA }).format(date),
  };
}

function sameMonth(left: Date, right: Date, system: CalendarSystem) {
  const a = readParts(left, system);
  const b = readParts(right, system);
  return a.year === b.year && a.month === b.month;
}

function addDays(date: Date, amount: number) {
  const shifted = new Date(date);
  shifted.setUTCDate(shifted.getUTCDate() + amount);
  return shifted;
}

export function todayInAddis(now = new Date()) {
  const parts = readParts(now, "gregorian");
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12));
}

function startOfMonth(anchor: Date, system: CalendarSystem) {
  if (system === "gregorian") {
    const parts = readParts(anchor, system);
    return new Date(Date.UTC(parts.year, parts.month - 1, 1, 12));
  }

  let first = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate(), 12));
  for (let count = 0; count < 35; count += 1) {
    const previous = addDays(first, -1);
    if (!sameMonth(first, previous, system)) return first;
    first = previous;
  }
  throw new RangeError("Could not find the start of the Ethiopian month.");
}

export function formatDate(date: Date, system: CalendarSystem, options: { weekday?: boolean; year?: boolean } = {}) {
  const formatter = new Intl.DateTimeFormat(system === "ethiopian" ? "en-US-u-ca-ethiopic" : "en-US-u-ca-gregory", {
    timeZone: ADDIS_ABABA,
    day: "numeric",
    month: "long",
    ...(options.year === false ? {} : { year: "numeric" }),
    ...(options.weekday ? { weekday: "long" } : {}),
  });
  const suffix = system === "ethiopian" && options.year !== false ? " E.C." : "";
  return `${formatter.format(date)}${suffix}`;
}

export function formatMonthHeading(anchor: Date, system: CalendarSystem) {
  const parts = readParts(anchor, system);
  return `${parts.monthName} ${parts.year}${system === "ethiopian" ? " E.C." : ""}`;
}

export function formatWeekday(date: Date, system: CalendarSystem) {
  return new Intl.DateTimeFormat(system === "ethiopian" ? "en-US-u-ca-ethiopic" : "en-US-u-ca-gregory", {
    timeZone: ADDIS_ABABA,
    weekday: "short",
  }).format(date);
}

export function getMonthCalendar(anchor: Date, system: CalendarSystem, now = new Date()): CalendarCell[] {
  const first = startOfMonth(anchor, system);
  const firstParts = readParts(first, system);
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  const gridStart = addDays(first, -mondayOffset);
  const todayKey = isoDate(todayInAddis(now));

  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    const parts = readParts(date, system);
    return {
      date,
      day: parts.day,
      inMonth: parts.year === firstParts.year && parts.month === firstParts.month,
      isToday: isoDate(date) === todayKey,
      isoDate: isoDate(date),
    };
  });
}

export function shiftCalendarMonth(anchor: Date, system: CalendarSystem, amount: number) {
  if (system === "gregorian") {
    const parts = readParts(anchor, system);
    return new Date(Date.UTC(parts.year, parts.month - 1 + amount, 15, 12));
  }
  return addDays(anchor, amount * 35);
}

export function isoDate(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}