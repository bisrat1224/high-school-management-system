import { describe, expect, it } from 'vitest';
import {
  getWoredasForSubcity,
  isValidWoredaForSubcity,
  Subcity,
  SUBCITY_WOREDAS,
} from './location.enum.js';

describe('location.enum', () => {
  it('defines woredas for all 11 Addis Ababa subcities', () => {
    const subcities = Object.values(Subcity);
    expect(subcities).toHaveLength(11);

    for (const subcity of subcities) {
      const woredas = SUBCITY_WOREDAS[subcity];
      expect(woredas[0]).toBe(1);
      expect(woredas[woredas.length - 1]).toBe(woredas.length);
    }
  });

  it('returns subcity-specific cascading woredas', () => {
    expect(getWoredasForSubcity(Subcity.ARADA)).toHaveLength(10);
    expect(getWoredasForSubcity(Subcity.KIRKOS)).toHaveLength(11);
    expect(getWoredasForSubcity(Subcity.BOLE)).toHaveLength(15);
    expect(getWoredasForSubcity(Subcity.LEMI_KURA)).toHaveLength(14);
  });

  it('validates whether a woreda belongs to a subcity', () => {
    expect(isValidWoredaForSubcity(Subcity.ARADA, 10)).toBe(true);
    expect(isValidWoredaForSubcity(Subcity.ARADA, 11)).toBe(false);
    expect(isValidWoredaForSubcity(Subcity.BOLE, 15)).toBe(true);
    expect(isValidWoredaForSubcity(Subcity.BOLE, 0)).toBe(false);
    expect(isValidWoredaForSubcity(Subcity.BOLE, 1.5)).toBe(false);
  });
});
