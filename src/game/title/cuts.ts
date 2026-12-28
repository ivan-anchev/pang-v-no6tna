import { Vector3 } from 'three';
import type { Vec3 } from '../../geometry/sdf';
import type { Corner, Pair } from '../../fight/presence';
import { STARTS_AT } from '../../match/rules';
import type { Shot } from '../shot';

/** One take of a film, from one cut to the next. */
export interface Cut {
  /** How long it is on, in seconds. */
  lasts: number;
  /** Where along the stage the two stand in it. */
  places: Pair<number>;
  /** Who lets his guard down in it and has a smoke. */
  smokes?: Corner;
  /** What the camera sees `time` seconds into it. `lips` is where each man has his. */
  shot: (time: number, lips: Pair<Vec3>) => Shot;
}

/** Where they stand before a fight. */
const FACING: Pair<number> = [-STARTS_AT, STARTS_AT];
/** And where they stand in a shot of both, near enough to each other for the title to have the left of the picture to itself. */
const NEAR_EACH_OTHER: Pair<number> = [-0.6, 0.6];
/** Where one stands who isn't in the picture. */
const AWAY = 3.8;

type Point = readonly [number, number, number];
interface Still {
  from: Point;
  at: Point;
}

/** The camera goes from one spot to another at the same speed all along, as if on rails, and its lens from one angle to another. */
function onRails(lasts: number, one: Still, other: Still, { lens: [wide, narrow], aperture }: { lens: readonly [number, number]; aperture: number }): (time: number) => Shot {
  const between = (a: Point, b: Point, share: number) => new Vector3(...a).lerp(new Vector3(...b), share);
  return (time) => ({ from: between(one.from, other.from, time / lasts), at: between(one.at, other.at, time / lasts), lens: wide + ((narrow - wide) * time) / lasts, aperture });
}

/** The same, focused on one man's face. */
function onHisFace(corner: Corner, rails: (time: number) => Shot): Cut['shot'] {
  return (time, lips) => ({ ...rails(time), sharpAt: new Vector3(...lips[corner]) });
}

const towardsTheClock = onRails(1, { from: [-3.4, 1.35, 1.6], at: [-21.5, 17, -60] }, { from: [-3.4, 1.35, 1.6], at: [-19.4, 18.6, -60] }, { lens: [24, 19.5], aperture: 0 });
/** How long it takes to get going, in seconds. */
const SETS_OFF = 3.5;
/**
 * The clock over the square, nearer and nearer but ever slower. The page shows a still of its first moment, and then
 * this, while the men are still being got ready. So it sets off from a stand, or the two would be seen apart as one
 * gives way to the other. It can go on for as long as it has to, and neither of them may ever be in it: what they look
 * like is private.
 */
export const towerAt = (time: number): Shot => towardsTheClock(1 - (1 + time / SETS_OFF) * Math.exp(-time / SETS_OFF));

const TOWER: Cut = { lasts: 4.6, places: [AWAY - 0.8, AWAY], shot: towerAt };

/** Down to the two who stand about in the square, from between them, as it is only from there that both their faces are to be seen. Here and in all that follows they are to the right of the title. */
const SQUARE: Cut = {
  lasts: 5.4,
  places: NEAR_EACH_OTHER,
  shot: onRails(5.4, { from: [0.3, 1.5, 3.7], at: [-0.86, 1.34, 0] }, { from: [-0.05, 1.42, 3.4], at: [-0.86, 1.34, 0] }, { lens: [36, 36], aperture: 0.012 }),
};

/** Along the paving, from the one's trainers to the other man. */
const PAVING: Cut = {
  lasts: 4,
  places: NEAR_EACH_OTHER,
  shot: (time) => {
    const share = Math.min(1, Math.max(0, (time - 1.1) / 1.1));
    const sharpAt = new Vector3(NEAR_EACH_OTHER[1], 0.1, 0.1).lerp(new Vector3(NEAR_EACH_OTHER[0], 1, 0), share * share * (3 - 2 * share));
    return { ...onRails(4, { from: [2.45, 0.13, 1.85], at: [-0.95, 0.76, 0] }, { from: [2.15, 0.13, 2.05], at: [-0.93, 0.86, 0] }, { lens: [36, 35], aperture: 0.03 })(time), sharpAt };
  },
};

/** Close past each of them. However he turns or lifts his hand meanwhile, his shoulder stays below the title and his elbow to the right of it. */
const PASTS: Pair<Cut> = [
  { lasts: 4, places: FACING, shot: onHisFace(0, onRails(4, { from: [-0.04, 1.66, 1.45], at: [-1.26, 1.745, 0] }, { from: [0.36, 1.66, 1.11], at: [-1.33, 1.745, 0] }, { lens: [16.7, 16.7], aperture: 0.028 })) },
  { lasts: 4, places: FACING, shot: onHisFace(1, onRails(4, { from: [0.04, 1.6, 1.63], at: [0.68, 1.57, 0] }, { from: [-0.37, 1.6, 1.26], at: [0.61, 1.57, 0] }, { lens: [24.5, 24.5], aperture: 0.028 })) },
];

/** What is seen before anybody has picked anything. The other one is the first up close, as the paving has just led to the one. */
export const OPENING: readonly Cut[] = [TOWER, SQUARE, PAVING, PASTS[1], PASTS[0]];

/** Both of them from below, on the right, for whatever there is to read on the left. It never ends. */
export const BOTH: Cut = {
  lasts: Infinity,
  places: FACING,
  shot: (time) => {
    const sway = Math.sin(time * 0.16);
    return { from: new Vector3(-1.95 + sway * 0.5, 0.42 + 0.04 * Math.sin(time * 0.13), 5.1), at: new Vector3(-1.2 + sway * 0.1, 1.27, 0), sharpAt: new Vector3(0, 1.3, 0), lens: 31, aperture: 0.014 };
  },
};

/** Either of them up close, taking his time over a smoke. The other is out of the picture. */
export const ALONE: Pair<Cut> = [
  { lasts: Infinity, places: [-STARTS_AT, AWAY], smokes: 0, shot: onHisFace(0, (time) => comingNearer(time, [0.25, 1.52, 1.75], [-1.32, 1.48, 0])) },
  { lasts: Infinity, places: [-AWAY, STARTS_AT], smokes: 1, shot: onHisFace(1, (time) => comingNearer(time, [0.05, 1.52, 1.95], [0.5, 1.5, 0])) },
];

/** Slower and slower, for as long as he is looked at. */
function comingNearer(time: number, from: Point, at: Point): Shot {
  const target = new Vector3(...at);
  return { from: new Vector3(...from).lerp(target, 0.14 * (1 - Math.exp(-time / 6))), at: target, lens: 27, aperture: 0.03 };
}
