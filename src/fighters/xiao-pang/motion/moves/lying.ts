import type { Vec3 } from '../../../../geometry/sdf';
import { add } from '../../../../geometry/vec';
import { flungLegs } from '../../../../character/motion/fall';
import type { Down } from '../../../../character/motion/reel';
import { courseThrough, type Key } from '../../../../character/motion/track';
import type { PartialPose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/*
 * Once he is down, his bulk gives once under him. To get up he rolls onto his elbow, plants his free hand beside him and lifts himself off the
 * floor over it and over his feet, which are back in their places long before he is.
 */

/** How far behind the place where he will stand again his hips lie, in metres. */
export const LIES_BEHIND = 0.6;
/** How high off the floor his hips are on his back, on his seat as he comes down on it, and sitting up, in metres. */
export const HIPS = { lying: 0.184, seated: 0.202, sitting: 0.217 };
/** How far a blow from the side turns him on his way down, in radians. */
export const TURNS = 0.35;
/** How long his back takes to follow his seat to the floor, and how long he takes from there to his guard, in seconds. */
export const BACK_FOLLOWS = 0.07;
export const RISES_AFTER = 1.04;
/** How long he lies flat before he starts to get up, in seconds. */
export const LIES_FOR = 0.29;
/** How long before that he is up on his feet again. */
const STEADIES = 0.1;
/** For how long he is down if his back hits the floor by then. */
export const downFrom = (floor: number): Down => ({ liesFrom: floor, downUntil: floor + RISES_AFTER - STEADIES });

/** His free arm straight down to the floor beside him, all his weight on the palm. */
const PROPPED: PartialPose = { upperArmR: [0.83, -1.15, 1.3], forearmR: [0.75, 0.93, 0], handR: [1.2, 0, 0], openR: [0.9, 0, 1] };

/** Where his shoulders hang once he has let go of his guard. */
export const HANGING = { shoulderL: [0.1, 0.22, 0], shoulderR: [0, -0.06, 0] } satisfies PartialPose;

/** Where his hips lie, `travel` metres in all from where he was hit, turned to a side by a blow that came from one. */
export const lyingAt = (travel: number, turned: number, height: number, share = 1): Vec3 => [-turned * 0.3 * share, height, (travel - LIES_BEHIND) * share];

/** From when his back hits the floor, at `down`, until he is in his guard again. An arm that is still flung out in front of him then comes down `late`. */
export function liesAndGetsUp(down: number, travel: number, turned: number, late = false): Key[] {
  const { hips: [, standing, ahead], footL: [lx, ly, lz], footR: [rx, ry, rz], footTurnL, footTurnR } = GUARD;
  const back = { hips: lyingAt(travel, turned, HIPS.lying - 0.01), hipsTurn: [-1.6, turned, 0] } satisfies PartialPose;
  const rests = { hips: lyingAt(travel, turned, HIPS.lying), hipsTurn: [-1.6, turned, 0], torsoTurn: [-0.07, 0, 0] } satisfies PartialPose;
  return [
    { time: down, pose: { ...back, ...HANGING, ...flungLegs(back, { L: [0.75, 0.5, 0.14], R: [1.05, 1.1, 0.14] }), torsoTurn: [-0.04, 0, 0], neckTurn: [0.2, 0, 0], headTurn: [0.15, 0, 0], ...(!late && { upperArmR: [-0.12, -0.62, 0.3], forearmR: [0.3, 0.5, 0] }), openR: [0.9, 0, 0], kick: [1, 1, 1], face: [1.4, 1, 0], mouth: [0, 1, 0.3] } },
    { time: down + 0.1, pose: { neckTurn: [-0.13, 0.05, 0], headTurn: [-0.1, 0.06, 0] } },
    { time: down + 0.16, pose: { footL: [lx, ly, lz + travel], footR: [rx, ry, rz + travel], footTurnL: [0, footTurnL[1], 0.1], footTurnR: [0.1, -0.5, -0.1], kick: [0, 0, 1] } },
    { time: down + 0.18, pose: { ...rests, neckTurn: [-0.12, 0.08, 0], headTurn: [-0.1, 0.1, 0], upperArmR: [-0.18, -0.66, 0.3], forearmR: [0.35, 0.4, 0], face: [0.7, 0.9, 0], mouth: [0, 0.5, 0] } },
    { time: down + LIES_FOR, pose: { ...rests, ...HANGING, neckTurn: [-0.1, 0.1, 0], headTurn: [-0.08, 0.08, 0], upperArmR: [-0.2, -0.75, 0.25], face: [0.7, 0.6, 0] } },
    // Chin on his chest, over onto his elbow, and up he sits.
    { time: down + 0.42, pose: { hips: add(lyingAt(travel, turned, HIPS.sitting), [-0.02, -0.02, 0]), hipsTurn: [-1.12, turned * 0.8 - 0.3, 0.15], torsoTurn: [0.3, -0.2, 0.15], neckTurn: [0.3, 0.2, -0.05], headTurn: [0.2, 0.2, 0], shoulderR: [0.1, -0.05, 0], upperArmR: [-0.27, -0.7, -1.01], forearmR: [1.12, 0.93, 0], handR: [0.2, 0, 0], openR: [0.6, 0, 1], face: [1.1, 0.4, 0] } },
    // His palm goes flat on the floor beside him, and stays there while he lifts all of himself off it.
    { time: down + 0.56, pose: { hips: add(lyingAt(travel, turned, HIPS.sitting), [-0.02, 0, 0.03]), hipsTurn: [-0.5, turned * 0.4 - 0.3, 0.12], torsoTurn: [0.45, -0.15, 0.2], neckTurn: [0.15, 0.3, -0.08], headTurn: [-0.05, 0.2, -0.05], shoulderR: [0.12, 0, 0], ...PROPPED, mouth: [0, 0.2, 0], kick: [0, 0, 1] } },
    { time: down + 0.7, pose: { hips: [-turned * 0.15 - 0.05, 0.34, travel - 0.36], hipsTurn: [0.05, -0.42, 0.18], torsoTurn: [0.5, -0.2, 0.24], neckTurn: [0, 0.35, -0.08], headTurn: [-0.24, 0.2, -0.06], shoulderR: [0.12, 0.02, 0], ...PROPPED, upperArmR: [0.64, -1.05, 1.25], forearmR: [0.54, 0.93, 0], face: [1.4, 0.3, 0] } },
    { time: down + 0.8, pose: { hips: [-0.04, 0.52, travel - 0.16], hipsTurn: [0.3, -0.5, 0.12], torsoTurn: [0.62, -0.25, 0.16], headTurn: [-0.4, 0.24, -0.02], shoulderR: [-0.04, 0.05, 0], upperArmR: [0.99, -0.88, 1.2], forearmR: [0.2, 0.9, 0], handR: [0.4, 0, 0], openR: [0.6, 0, 0], kick: [0, 0, 0.4] } },
    { time: down + 0.92, pose: { hips: [-0.01, 0.76, travel + ahead - 0.01], hipsTurn: [0.24, -0.5, 0.04], torsoTurn: [0.5, -0.22, 0.02], headTurn: [-0.38, 0.26, 0], footTurnL, footTurnR, face: [0.8, 0.2, 0], openR: [0, 0, 0], handR: GUARD.handR, kick: [0, 0, 0.1] } },
    { time: down + RISES_AFTER - 0.02, pose: { hips: [0, standing - 0.05, travel + ahead + 0.01], kick: [0, 0, 0] } },
  ];
}

/** Where the hand he guards with comes down, on his belly, as his chest sees it. */
export const ON_HIS_BELLY: Vec3 = [0.02, -0.08, -0.02];

/** The hand he guards with is flung up, or goes the way it is `flung`, and falls to his belly, where it stays until he stands. */
export const handAsHeFalls = (down: number, flung: Flung = [[0.12, [0.08, 0.04, 0.02]], [down + 0.05, ON_HIS_BELLY]]) =>
  courseThrough([[0, [0, 0, 0]], ...flung, [down + 0.4, [0, -0.05, 0]], [down + RISES_AFTER, [0, 0, 0]]]);

/** Where a hand goes and when, as his chest sees it. */
export type Flung = readonly (readonly [time: number, off: Vec3])[];
