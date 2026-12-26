/** The angle that keeps turning points apart, so that however many there are, they fill a disc evenly. */
export const GOLDEN = 2.39996;

/** So many points spread evenly over a disc with a radius of 1. */
export const spots = (many: number): readonly (readonly [number, number])[] => Array.from({ length: many }, (_, i) => {
  const away = Math.sqrt((i + 0.5) / many);
  return [Math.cos(i * GOLDEN) * away, Math.sin(i * GOLDEN) * away] as const;
});
