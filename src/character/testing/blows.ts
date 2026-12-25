import type { Blow } from '../motion/reel';
import type { Sample } from './performance';

/** Blows to throw at a man, for tests: each zone, each force, and from every side. */

const HALF = Math.SQRT1_2;

export const BLOWS = {
  'straight at his head, light': { zone: 'head', force: 'light', way: [0, 0, -1] },
  'straight at his head, heavy': { zone: 'head', force: 'heavy', way: [0, 0, -1] },
  'at his head from his right, light': { zone: 'head', force: 'light', way: [HALF, 0, -HALF] },
  'at his head from his left, heavy': { zone: 'head', force: 'heavy', way: [-HALF, 0, -HALF] },
  'down on his head, heavy': { zone: 'head', force: 'heavy', way: [0, -HALF, -HALF] },
  'straight at his chest, light': { zone: 'chest', force: 'light', way: [0, 0, -1] },
  'at his belly from his right, heavy': { zone: 'belly', force: 'heavy', way: [HALF, 0, -HALF] },
  'straight at his belly, heavy': { zone: 'belly', force: 'heavy', way: [0, 0, -1] },
} satisfies Record<string, Blow>;

/** What he does before, between and after blows, without the moment each lands: that one is meant to be a jolt. */
export function afterBlows(samples: readonly Sample[], struckAt: readonly number[]): Sample[][] {
  const cuts = [-Infinity, ...struckAt, Infinity];
  return cuts.slice(1).map((until, i) => samples.filter(({ time }) => time > cuts[i]! + 1e-6 && time <= until + 1e-6)).filter((part) => part.length > 4);
}
