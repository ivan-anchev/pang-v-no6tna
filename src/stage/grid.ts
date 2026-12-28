/** So many spots in a row and as many rows of them, one apart, as seen from the middle. */
export const grid = (many: number): readonly (readonly [number, number])[] =>
  Array.from({ length: many ** 2 }, (_, i) => [(i % many) - (many - 1) / 2, Math.floor(i / many) - (many - 1) / 2] as const);
