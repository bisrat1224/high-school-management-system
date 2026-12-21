/**
 * Exact scaled-integer arithmetic for weighted grade calculation (SRS NFR-6.3).
 * Avoids IEEE-754 floating-point rounding drift by scaling decimals to BigInt.
 */
const HIGH_PRECISION_SCALE = 100_000_000n; // 1e8

export interface WeightedComponentInput {
  score: string | number;
  maxMark: string | number;
  weight: string | number;
}

/** Parses a decimal number/string (up to 2 fractional digits) into exact hundredths. */
export function toHundredths(value: string | number): bigint {
  const raw = String(value).trim();
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const digits = `${intPart}${fracPart.padEnd(2, '0').slice(0, 2)}`;
  const scaled = BigInt(digits || '0');
  return negative ? -scaled : scaled;
}

/** Rounds a non-negative or signed value scaled by HIGH_PRECISION_SCALE * 100 to 2 decimals. */
function roundScaledToNumber(scaled: bigint, divisor: bigint): number {
  const negative = scaled < 0n;
  const absScaled = negative ? -scaled : scaled;
  const quotient = absScaled / divisor;
  const remainder = absScaled % divisor;
  const roundedHundredths =
    remainder * 2n >= divisor ? quotient + 1n : quotient;
  const result = Number(roundedHundredths) / 100;
  return negative ? -result : result;
}

/** Calculates a single assessment's weighted contribution out of 100, exact to 2 decimals. */
export function calculateWeightedContribution(
  component: WeightedComponentInput,
): number {
  const scoreH = toHundredths(component.score);
  const maxH = toHundredths(component.maxMark);
  const weightH = toHundredths(component.weight);
  if (maxH <= 0n) {
    return 0;
  }
  const scaled = (scoreH * weightH * HIGH_PRECISION_SCALE) / maxH;
  return roundScaledToNumber(scaled, HIGH_PRECISION_SCALE);
}

/**
 * Sums weighted contributions across assessments with BigInt precision so
 * e.g. thirds or decimal weights never lose precision to floating point drift.
 */
export function calculateWeightedTotal(
  components: WeightedComponentInput[],
): number {
  let totalScaled = 0n;
  for (const item of components) {
    const scoreH = toHundredths(item.score);
    const maxH = toHundredths(item.maxMark);
    const weightH = toHundredths(item.weight);
    if (maxH <= 0n) {
      continue;
    }
    totalScaled += (scoreH * weightH * HIGH_PRECISION_SCALE) / maxH;
  }
  return roundScaledToNumber(totalScaled, HIGH_PRECISION_SCALE);
}

/** Computes exact arithmetic mean of numbers rounded half-up to 2 decimal places. */
export function calculateAverage(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  let sumH = 0n;
  for (const value of values) {
    sumH += toHundredths(value);
  }
  const count = BigInt(values.length);
  return roundScaledToNumber(sumH * HIGH_PRECISION_SCALE, count * HIGH_PRECISION_SCALE);
}

export function toLetterGrade(total: number): string {
  if (total >= 90) return 'A';
  if (total >= 85) return 'A-';
  if (total >= 80) return 'B+';
  if (total >= 75) return 'B';
  if (total >= 70) return 'B-';
  if (total >= 65) return 'C+';
  if (total >= 60) return 'C';
  if (total >= 55) return 'C-';
  if (total >= 50) return 'D';
  return 'F';
}
