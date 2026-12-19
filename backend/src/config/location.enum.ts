export enum Subcity {
  ADDIS_KETEMA = 'Addis Ketema',
  AKAKI_KALITI = 'Akaki Kaliti',
  ARADA = 'Arada',
  BOLE = 'Bole',
  GULLELE = 'Gullele',
  KIRKOS = 'Kirkos',
  KOLFE_KERANIO = 'Kolfe Keranio',
  LEMI_KURA = 'Lemi Kura',
  LIDETA = 'Lideta',
  NIFAS_SILK_LAFTO = 'Nifas Silk-Lafto',
  YEKA = 'Yeka',
}

export const SUBCITY_WOREDAS = {
  [Subcity.ADDIS_KETEMA]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  [Subcity.AKAKI_KALITI]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  [Subcity.ARADA]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  [Subcity.BOLE]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [Subcity.GULLELE]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  [Subcity.KIRKOS]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  [Subcity.KOLFE_KERANIO]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [Subcity.LEMI_KURA]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  [Subcity.LIDETA]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  [Subcity.NIFAS_SILK_LAFTO]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [Subcity.YEKA]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
} as const satisfies Record<Subcity, readonly number[]>;

export type WoredaForSubcity<S extends Subcity> =
  (typeof SUBCITY_WOREDAS)[S][number];

export type WoredaNumber = WoredaForSubcity<Subcity>;

export function getWoredasForSubcity<S extends Subcity>(
  subcity: S,
): readonly WoredaForSubcity<S>[] {
  return SUBCITY_WOREDAS[subcity];
}

export function isValidWoredaForSubcity(
  subcity: Subcity,
  woreda: number,
): boolean {
  const allowed: readonly number[] = SUBCITY_WOREDAS[subcity];
  return Number.isInteger(woreda) && allowed.includes(woreda);
}
