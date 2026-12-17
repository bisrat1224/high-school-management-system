// The one shared place for Ethiopian calendar handling.
// Dates are stored in UTC (Gregorian) and converted only when shown on screen.
// The browser's built-in calendar support handles the 13th month (Pagume) and leap years.

const ETHIOPIAN_TIME_ZONE = "Africa/Addis_Ababa";

const ETHIOPIAN_MONTH_NAMES = [
  "Meskerem",
  "Tikimt",
  "Hidar",
  "Tahsas",
  "Tir",
  "Yekatit",
  "Megabit",
  "Miazia",
  "Ginbot",
  "Sene",
  "Hamle",
  "Nehase",
  "Pagume",
];

const ethiopianDateParts = new Intl.DateTimeFormat("en-US-u-ca-ethiopic", {
  timeZone: ETHIOPIAN_TIME_ZONE,
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

function toValidDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid date: ${value}`);
  }
  return date;
}

/**
 * Converts a Gregorian date to its Ethiopian calendar parts.
 * @param {string | Date} value A Date, or an ISO string such as "2026-11-10" or "2026-11-10T21:00:00Z".
 * @returns {{ day: number, month: number, monthName: string, year: number }}
 */
export function toEthiopianDate(value) {
  const parts = Object.fromEntries(
    ethiopianDateParts.formatToParts(toValidDate(value)).map((part) => [part.type, part.value]),
  );
  const month = Number(parts.month);

  return {
    day: Number(parts.day),
    month,
    monthName: ETHIOPIAN_MONTH_NAMES[month - 1],
    year: Number(parts.year),
  };
}

/** Formats a date for display, for example "10 Hidar 2019". */
export function formatEthiopianDate(value) {
  const { day, monthName, year } = toEthiopianDate(value);
  return `${day} ${monthName} ${year}`;
}
