import { describe, expect, it } from 'vitest';
import {
  calculateAverage,
  calculateWeightedContribution,
  calculateWeightedTotal,
  toHundredths,
  toLetterGrade,
} from './grade-calc.util.js';

describe('grade-calc.util (exact decimal math per NFR-6.3)', () => {
  it('parses decimals into exact hundredths without floating-point drift', () => {
    expect(toHundredths('0.1')).toBe(10n);
    expect(toHundredths('19.99')).toBe(1999n);
    expect(toHundredths(100)).toBe(10000n);
  });

  it('computes single weighted contributions accurately including thirds', () => {
    expect(
      calculateWeightedContribution({ score: 15, maxMark: 20, weight: 30 }),
    ).toBe(22.5);
    expect(
      calculateWeightedContribution({ score: 1, maxMark: 3, weight: 100 }),
    ).toBe(33.33);
    expect(
      calculateWeightedContribution({ score: 2, maxMark: 3, weight: 100 }),
    ).toBe(66.67);
    expect(
      calculateWeightedContribution({ score: 10, maxMark: 0, weight: 20 }),
    ).toBe(0);
  });

  it('sums thirds without losing precision to IEEE-754 drift', () => {
    expect(
      calculateWeightedTotal([
        { score: 1, maxMark: 3, weight: 20 },
        { score: 1, maxMark: 3, weight: 20 },
        { score: 1, maxMark: 3, weight: 20 },
      ]),
    ).toBe(20);

    // Classic JS float trap: 0.1 + 0.2 = 0.30000000000000004
    expect(
      calculateWeightedTotal([
        { score: 0.1, maxMark: 1, weight: 1 },
        { score: 0.2, maxMark: 1, weight: 1 },
      ]),
    ).toBe(0.3);

    expect(
      calculateWeightedTotal([
        { score: 18, maxMark: 20, weight: 20 },
        { score: 27, maxMark: 30, weight: 30 },
        { score: 42.5, maxMark: 50, weight: 50 },
      ]),
    ).toBe(87.5);
  });

  it('computes exact arithmetic mean rounded half-up to 2 decimal places', () => {
    expect(calculateAverage([])).toBe(0);
    expect(calculateAverage([80, 90, 85])).toBe(85);
    expect(calculateAverage([100, 99, 100])).toBe(99.67);
    expect(calculateAverage([80.1, 80.2])).toBe(80.15);
  });

  it('maps boundary totals to the expected letter grades', () => {
    expect(toLetterGrade(90)).toBe('A');
    expect(toLetterGrade(89.99)).toBe('A-');
    expect(toLetterGrade(85)).toBe('A-');
    expect(toLetterGrade(80)).toBe('B+');
    expect(toLetterGrade(75)).toBe('B');
    expect(toLetterGrade(70)).toBe('B-');
    expect(toLetterGrade(65)).toBe('C+');
    expect(toLetterGrade(60)).toBe('C');
    expect(toLetterGrade(55)).toBe('C-');
    expect(toLetterGrade(50)).toBe('D');
    expect(toLetterGrade(49.99)).toBe('F');
  });
});
