import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEthiopianDate, toEthiopianDate } from "../src/utils/ethiopianDate.js";

test("Ethiopian New Year 2019 is 11 September 2026", () => {
  assert.equal(formatEthiopianDate("2026-09-11"), "1 Meskerem 2019");
});

test("the day before New Year is in the 13th month, Pagume", () => {
  const date = toEthiopianDate("2026-09-10");
  assert.equal(date.month, 13);
  assert.equal(date.monthName, "Pagume");
});

test("a leap year has 6 days in Pagume", () => {
  assert.equal(formatEthiopianDate("2023-09-11"), "6 Pagume 2015");
  assert.equal(formatEthiopianDate("2023-09-12"), "1 Meskerem 2016");
});

test("a UTC timestamp late in the evening belongs to the next day in Addis Ababa (UTC+3)", () => {
  assert.equal(formatEthiopianDate("2026-12-14T21:30:00Z"), "6 Tahsas 2019");
});

test("an invalid date is rejected", () => {
  assert.throws(() => toEthiopianDate("not a date"), RangeError);
});
