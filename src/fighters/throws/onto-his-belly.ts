import type { Vec3 } from '../../geometry/sdf';
import { withHandOnChest } from '../../character/motion/reel';
import type { Throw } from '../../character/motion/throw';
import { courseThrough, createRecoil, type Key } from '../../character/motion/track';
import type { Pose } from '../../character/rig/pose';
import { GUARD as NO6TNAS } from '../no6tna/motion/guard';
import { RISES_AFTER, downFrom, liesAndRollsUp } from '../no6tna/motion/moves/falls';
import { GUARD } from '../xiao-pang/motion/guard';

/*
 * Xiao Pang throws No6tna: he takes him by the front of the shirt, pulls him onto his belly, turns with him and dumps him on his back
 * in front of himself. All of it is weight, and none of it is quick on its feet.
 */

/** When No6tna is off balance, lies against his belly with his feet about to leave the floor, is as high as he gets, hangs over with his feet still up, and hits the floor, in seconds from the grab. */
export const PULLED = 0.2;
export const ON_HIS_BELLY = 0.34;
export const LIFTED = 0.48;
export const OVER = 0.64;
export const FLOOR = 0.86;
const LETS_GO = 0.62;
/** When he is back in his guard, a step or two clear of him. */
const STEPPED_BACK = 1.55;
/** How far round No6tna still lies turned as he lands, in radians: his legs come down beside the other's front one. */
const LIES_TURNED = 0.45;

/*
 * The numbers of the two halves were worked out together, so that his fist stays on the cloth, the two of them touch where one carries the
 * other, and nothing of either goes through the other, whichever way round they stand. `throws-picture.test.ts` measures that: move one, and see.
 */

/** He leans in with his free arm out for the shirt. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.03], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.681, -0.768, -0.399], shoulderR: [1.383, -0.76, 0], upperArmR: [2.407, 1.452, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [-0.112, 0.486, -0.222], wristL: [-0.07, 1.262, 0.399], elbowL: [-1.437, -2.25, 1.674] };

const THROWS: readonly Key[] = [
  // Every foot that goes somewhere is lifted on the way. The one behind comes after him first, if he had to step in for the grab.
  { time: 0.05, pose: { footL: [0.12, 0, 0.27], footTurnL: [0, -0.2, 0.05], footR: [-0.14, 0.03, -0.17] } },
  { time: 0.12, pose: { elbowL: [0.113, 0.485, 0.844], footR: [-0.14, 0, -0.17], footL: [0.2, 0.045, 0.35] } },
  // Down into his knees and back, his front foot round behind the other man, his cigarette hand flat against him.
  { time: PULLED, pose: { hips: [-0.136, 1.001, 0.259], hipsTurn: [-0.308, -0.537, 0.57], torsoTurn: [0.255, 0.31, -0.196], neckTurn: [-0.265, -0.043, 0.08], headTurn: [0, 0.4, 0], shoulderR: [0.05, -0.1, 0], upperArmR: [0.587, 0.83, 0.6], forearmR: [1.4, 0.4, 0], wristL: [0.186, 1.646, 0.558], footL: [0.27, 0, 0.42], footTurnL: [0, -0.5, 0.05], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], face: [1, 0, 0], elbowL: [0.454, 0.828, 0.925] } },
  { time: 0.27, pose: { elbowL: [0.34, -2.898, 2.766], footR: [-0.01, 0.04, -0.17] } },
  // His belly under him, his back to where he came from.
  { time: ON_HIS_BELLY, pose: { hips: [0.191, 1.013, 0.235], hipsTurn: [-0.061, -0.93, 0.135], torsoTurn: [0.165, -0.019, -0.212], neckTurn: [-0.559, 0.866, 0.075], headTurn: [0.1, 0.4, 0], upperArmR: [0.906, 0.578, 0.6], forearmR: [1.3, 0.4, 0], wristL: [0.369, 1.186, 0.662], footR: [0.12, 0, -0.17], footTurnR: [0.1, -1.1, 0], elbowL: [0.326, -1.05, 0.865] } },
  // He straightens up under him.
  { time: LIFTED, pose: { hips: [0.234, 0.827, 0.043], hipsTurn: [0.077, -1.694, 0.037], torsoTurn: [0.044, 0.745, 0.025], neckTurn: [0.235, 0.435, 0.118], headTurn: [0.2, 0.4, 0], upperArmR: [1.417, 0.954, 0.519], forearmR: [1.1, 0.4, 0], wristL: [0.333, 1.278, 0.329], footTurnL: [0.25, -0.7, 0.05], face: [1.4, 0.2, 0], elbowL: [-0.371, -0.14, 0.095] } },
  // And turns him off it.
  { time: OVER, pose: { hips: [0.323, 0.965, 0.37], hipsTurn: [0.087, -0.935, -0.206], torsoTurn: [0.483, -0.007, -0.227], neckTurn: [0.1, 0.294, 0.011], headTurn: [0.1, 0.2, 0], upperArmR: [2.405, 0.281, 1.156], forearmR: [0.6, 0.4, 0], wristL: [0.281, 1.258, 0.922], elbowL: [-0.706, -2.593, 0.009] } },
  // He goes down after him as far as his belly lets him.
  { time: FLOOR, pose: { hips: [0.392, 0.719, 0.078], hipsTurn: [0.79, -0.473, 0.225], torsoTurn: [0.579, 0.05, -0.707], neckTurn: [0, 0.2, 0], headTurn: [0, 0.1, 0], upperArmR: [1.783, -0.018, 0.947], forearmR: [0.7, 0.4, 0], wristL: [0.393, 0.858, 0.751], footL: [0.27, 0, 0.42], footR: [0.12, 0, -0.17], footTurnL: [0, -0.4, 0.05], elbowL: [0.437, -0.791, 0.146] } },
];

/** From there he straightens up and steps clear, back foot first. */
const stepsClear = (back: number): Key[] => {
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL, footTurnR } = GUARD;
  return [
    { time: FLOOR + 0.12, pose: { hips: [0.32, 0.82, 0.2], hipsTurn: [0.3, -0.5, -0.05], torsoTurn: [0.4, 0, 0], upperArmR: [1.3, -0.45, 0.7], forearmR: [1.1, 0.5, 0], footL: [0.27, 0, 0.42], footR: [0.12, 0, -0.17], face: [0.6, 0, 0] } },
    { time: FLOOR + 0.24, pose: { footR: [(0.12 + rx) / 2, 0.05, rz - back * 0.5], footL: [0.27, 0, 0.42] } },
    { time: FLOOR + 0.34, pose: { hips: [0.12, 0.88, 0.1 - back * 0.45], footR: [rx, 0, rz - back], footTurnR, footL: [0.27, 0, 0.42] } },
    { time: FLOOR + 0.46, pose: { footL: [(0.27 + lx) / 2, 0.05, (0.42 + lz - back) / 2] } },
    { time: FLOOR + 0.57, pose: { footL: [lx, 0, lz - back], footTurnL } },
  ];
};

const GOES_DOWN: readonly Key[] = [
  // He is jerked forward onto his toes.
  { time: PULLED, pose: { hips: [0.006, 1.005, 0.203], hipsTurn: [0.224, -1.092, -0.004], torsoTurn: [0.534, 0.634, 0.118], neckTurn: [-1.071, -0.671, 0.12], headTurn: [-0.3, 0, 0], upperArmR: [0.511, -0.759, 0.696], forearmR: [2.503, 0.204, 0], openR: [0.8, 0, 0], footL: [0.11, 0, 0.26], footR: [-0.13, 0.02, 0], footTurnR: [0.7, -0.5, 0], kick: [0, 0, 0.2], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Against the belly, and his feet leave the floor.
  { time: ON_HIS_BELLY, pose: { hips: [-0.039, 0.966, 0.389], hipsTurn: [-0.745, 0.121, -0.109], footL: [-0.722, 0.493, 0.175], footTurnL: [0.3, 0.4, 0.05], footR: [-0.611, 0.224, 0.177], footTurnR: [0.3, 0.4, -0.05], torsoTurn: [1.374, 0.293, 0.019], neckTurn: [-0.391, 0.228, -0.39], headTurn: [0, 0, 0], upperArmR: [0.389, 0.067, 0.044], forearmR: [2.48, -2.597, 0], kick: [1, 1, 0.8] } },
  // Across it, his legs trailing round behind.
  { time: LIFTED, pose: { hips: [-0.038, 0.966, 0.595], hipsTurn: [-0.523, 1.347, -0.397], footL: [-0.39, 0.472, 1.262], footTurnL: [0.3, 1, 0], footR: [-0.707, 0.902, 1.109], footTurnR: [0.3, 1, -0.12], torsoTurn: [0.414, -0.172, -0.302], neckTurn: [0.218, 0.05, 0.488], headTurn: [0.1, 0, 0], upperArmR: [0.282, -0.803, -0.009], forearmR: [1.894, 3.813, 0], kick: [1, 1, 1], openR: [1, 0, 0] } },
  // Over, and his head goes first.
  { time: OVER, pose: { hips: [0.058, 0.719, 0.234], hipsTurn: [-1.053, 0.722, -0.384], footL: [-0.651, 0.253, 1.306], footTurnL: [0.3, 0.75, -0.05], footR: [-0.386, 0.541, 0.988], footTurnR: [0.3, 0.75, -0.2], torsoTurn: [0.103, -0.307, -0.021], neckTurn: [0.442, -0.135, 0.097], headTurn: [0.2, 0, 0], shoulderL: [0.04, 0.16, 0], shoulderR: [-0.04, -0.08, 0], upperArmR: [0.086, -0.598, -0.336], forearmR: [0.462, 0.327, 0] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.005, 0.125, -0.078]], [0.12, [0.134, 0.083, 0.06]], [PULLED, [0.101, 0.08, 0.073]], [ON_HIS_BELLY, [-0.012, 0.182, 0.163]], [LIFTED, [0.346, -0.375, 0.229]], [OVER, [0.37, -0.206, 0.054]], [FLOOR, [0.1, 0.05, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

export const ONTO_HIS_BELLY: Throw = {
  apart: 0.95,
  letsGo: LETS_GO,
  heaves: ON_HIS_BELLY,
  floor: FLOOR,
  still: FLOOR + 0.22,
  reaches: REACHES,
  stepsBack: 0.5,
  comesNearer: 0.24,
  throws: (back) => createRecoil(GUARD, STEPPED_BACK, [...THROWS, ...stepsClear(back)], -back, {}, REACHES),
  goesDown: (nearer) => withHandOnChest(NO6TNAS, createRecoil(NO6TNAS, FLOOR + RISES_AFTER, [...GOES_DOWN, ...liesAndRollsUp(FLOOR, nearer, LIES_TURNED)], nearer), courseThrough(HAND), downFrom(FLOOR)),
};
