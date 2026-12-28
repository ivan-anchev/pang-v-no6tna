import type { Blow } from '../motion/reel';

/** Blows to throw at a man, for tests: each zone, each force, and from every side. */

const HALF = Math.SQRT1_2;

export const BLOWS = {
  'straight at his head, light': { zone: 'head', force: 'light', height: 'high', way: [0, 0, -1] },
  'straight at his head, heavy': { zone: 'head', force: 'heavy', height: 'high', way: [0, 0, -1] },
  'at his head from his right, light': { zone: 'head', force: 'light', height: 'high', way: [HALF, 0, -HALF] },
  'at his head from his left, heavy': { zone: 'head', force: 'heavy', height: 'high', way: [-HALF, 0, -HALF] },
  'down on his head, heavy': { zone: 'head', force: 'heavy', height: 'high', way: [0, -HALF, -HALF] },
  'straight at his chest, light': { zone: 'chest', force: 'light', height: 'high', way: [0, 0, -1] },
  'at his belly from his right, heavy': { zone: 'belly', force: 'heavy', height: 'high', way: [HALF, 0, -HALF] },
  'straight at his belly, heavy': { zone: 'belly', force: 'heavy', height: 'high', way: [0, 0, -1] },
  'at his legs from his left, light': { zone: 'legs', force: 'light', height: 'low', way: [-HALF, 0, -HALF] },
  'at his legs from his right, heavy': { zone: 'legs', force: 'heavy', height: 'low', way: [HALF, 0, -HALF] },
} satisfies Record<string, Blow>;
