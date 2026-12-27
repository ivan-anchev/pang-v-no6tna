import type { Vec3 } from '../../geometry/sdf';
import { withHandOnChest } from '../../character/motion/reel';
import type { Throw } from '../../character/motion/throw';
import { courseThrough, createRecoil, type Key } from '../../character/motion/track';
import type { Pose } from '../../character/rig/pose';
import { GUARD } from '../no6tna/motion/guard';
import { GUARD as XIAO_PANGS } from '../xiao-pang/motion/guard';
import { RISES_AFTER, downFrom, liesAndGetsUp } from '../xiao-pang/motion/moves/falls';

/*
 * No6tna throws Xiao Pang: he takes him by the jacket under the collar, steps in beside him, bends him back over his heels and sweeps his
 * front leg out from behind with his own. It is all speed: the other man's weight does the rest.
 */

/** When he stands beside him, has his leg behind the other's, has taken that one away, and has him on the floor, in seconds from the grab. He lets go as that one falls. */
export const BESIDE = 0.17;
export const BEHIND = 0.29;
export const REAPED = 0.42;
export const FLOOR = 0.66;
const LETS_GO = 0.54;
/** When he is back in his guard, a step clear of him. */
const STEPPED_BACK = 1.25;

/*
 * The numbers of the two halves were worked out together, so that his fist stays on the cloth, the two of them touch where one carries the
 * other, and nothing of either goes through the other, whichever way round they stand. `throws-picture.test.ts` measures that: move one, and see.
 */

/** A step in with his free arm out for the jacket. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.05], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.281, 0.599, -0.356], shoulderR: [0.192, 0.224, 0], upperArmR: [1.608, 0.358, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.12, 0.42, 0], wristL: [0.213, 1.31, 0.335], elbowL: [0.359, -0.999, -0.046] };

const THROWS: readonly Key[] = [
  { time: 0.08, pose: { footL: [0.32, 0.05, 0.51] } },
  // His front foot down on the outside of him, his weight on it.
  { time: BESIDE, pose: { hips: [0.28, 0.964, 0.46], hipsTurn: [-0.072, -0.268, 0.164], torsoTurn: [-0.051, 0.164, 0.011], upperArmR: [1.745, 0.801, 0.5], forearmR: [1, 0, 0], footL: [0.52, 0, 0.74], footTurnL: [0, -0.2, 0.05], footR: [0.286, 0.109, 0.008], kick: [0, 0.3, 0], wristL: [0.476, 1.426, 0.891], elbowL: [-0.83, -0.382, -0.033] } },
  // Chest to chest, his other leg past the front one of his.
  { time: BEHIND, pose: { hips: [0.354, 0.918, 0.789], hipsTurn: [-0.119, -0.099, 0.341], footR: [0.285, 0.133, 0.944], footTurnR: [0.3, -0.35, 0], torsoTurn: [-0.199, 0.321, 0.019], kick: [0, 1, 0], wristL: [0.501, 1.573, 0.817], elbowL: [-0.447, -0.629, 0.26] } },
  // Back it comes with that leg on it, and his own weight goes on over him.
  { time: REAPED, pose: { hips: [0.346, 0.908, 0.745], hipsTurn: [0.514, -0.417, 0.036], footR: [0.378, 0.363, 0.053], footTurnR: [0.3, -0.5, 0], torsoTurn: [0.069, 0.173, -0.022], upperArmR: [-0.403, 0.107, 0.5], forearmR: [0.7, 0, 0], kick: [0, 1, 0], wristL: [0.355, 1.346, 1.201], face: [1, 0, 0], elbowL: [-0.278, -0.069, -0.026] } },
  // Down after him on one leg, the other one high up behind.
  { time: LETS_GO, pose: { hips: [0.37, 0.872, 0.696], hipsTurn: [0.669, -0.416, -0.085], footR: [0.739, 0.918, -0.073], footTurnR: [0.3, -0.5, 0], torsoTurn: [0.211, 0.18, -0.048], upperArmR: [1.331, -0.182, 0.496], forearmR: [0.4, 0, 0], kick: [0, 1, 0], wristL: [0.133, 1.137, 1.423], elbowL: [0.39, -0.036, -0.291] } },
];

/** His leg comes down behind him and he steps back off the other man. */
const stepsClear = (back: number): Key[] => {
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL, footTurnR } = GUARD;
  return [
    { time: FLOOR + 0.04, pose: { hips: [0.38, 0.86, 0.6], hipsTurn: [0.5, -0.42, -0.1], torsoTurn: [0.3, 0.05, -0.08], footL: [0.52, 0, 0.74] } },
    { time: FLOOR + 0.21, pose: { hips: [0.2, 0.86, 0.3 - back * 0.5], hipsTurn: [0.2, -0.48, 0], footR: [rx, 0, rz - back], footTurnR, footL: [0.52, 0, 0.74], kick: [0, 0, 0], face: [0.5, 0, 0] } },
    { time: FLOOR + 0.32, pose: { footL: [(0.52 + lx) / 2, 0.06, (0.74 + lz - back) / 2] } },
    { time: FLOOR + 0.43, pose: { footL: [lx, 0, lz - back], footTurnL } },
  ];
};

const GOES_DOWN: readonly Key[] = [
  // He is held up by the jacket and leans away from it.
  { time: BESIDE, pose: { hips: [-0.017, 0.863, -0.043], hipsTurn: [-0.095, -0.412, -0.002], torsoTurn: [0.156, -0.228, 0.019], neckTurn: [-0.01, 0.269, -0.111], headTurn: [-0.1, 0.2, 0], upperArmR: [0.527, 0.474, 0.304], forearmR: [2.531, -0.824, 0], openR: [0.8, 0, 0], footL: [0.12, 0, 0.27], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Bent back over his heels.
  { time: BEHIND, pose: { hips: [-0.004, 0.921, -0.086], hipsTurn: [-0.57, -0.535, -0.1], torsoTurn: [-0.38, -0.355, 0.144], neckTurn: [0.25, 0.15, 0], footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], upperArmR: [1.018, -0.475, 0.219], forearmR: [1.87, -0.121, 0], kick: [0, 0, 0] } },
  // His front leg goes, and there is nothing under him.
  { time: REAPED, pose: { hips: [0.021, 0.928, -0.159], hipsTurn: [-0.812, -0.337, -0.018], footL: [0.132, 0.48, 0.503], footTurnL: [0.3, -0.4, 0.1], footR: [-0.14, 0, -0.17], footTurnR: [-0.1, -0.8, 0], torsoTurn: [-0.191, 0.052, 0.153], neckTurn: [0.3, 0.1, 0], upperArmR: [0.832, -0.79, 0.572], forearmR: [2.014, 0.526, 0], openR: [1, 0, 0], kick: [1, 0, 0.4] } },
  // Seat first, like a sack.
  { time: LETS_GO, pose: { hips: [0.015, 0.557, -0.48], hipsTurn: [-0.971, -0.15, -0.069], footL: [-0.017, 0.867, 0.319], footTurnL: [0.3, -0.2, 0.14], footR: [-0.384, 0.413, 0.259], footTurnR: [0.3, -0.2, -0.14], torsoTurn: [0.323, 0.056, 0.009], neckTurn: [0.35, 0, 0], headTurn: [0.2, 0, 0], shoulderL: [0.1, 0.22, 0], shoulderR: [0, -0.06, 0], upperArmR: [-0.899, 0.269, 0.658], forearmR: [-0.601, 0.4, 0], kick: [1, 1, 1] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.006, -0.003, 0.025]], [BESIDE, [-0.091, 0.125, -0.116]], [LETS_GO, [0.012, -0.051, -0.034]], [FLOOR, [0.02, -0.08, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

export const LEG_FROM_BEHIND: Throw = {
  apart: 0.95,
  letsGo: LETS_GO,
  floor: FLOOR,
  still: FLOOR + 0.29,
  reaches: REACHES,
  stepsBack: 0.2,
  comesNearer: -0.1,
  throws: (back) => createRecoil(GUARD, STEPPED_BACK, [...THROWS, ...stepsClear(back)], -back, {}, REACHES),
  goesDown: (nearer) => withHandOnChest(XIAO_PANGS, createRecoil(XIAO_PANGS, FLOOR + RISES_AFTER, [...GOES_DOWN, ...liesAndGetsUp(FLOOR, nearer, 0)], nearer), courseThrough(HAND), downFrom(FLOOR)),
};
