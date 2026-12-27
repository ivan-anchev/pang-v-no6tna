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
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.03], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.488, 0.379, -0.119], shoulderR: [1.249, -0.508, 0], upperArmR: [1.241, 0.36, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [-0.04, 0.44, -0.2], wristL: [-0.009, 1.245, 0.47], elbowL: [0.733, -5.024, 1.65] };

const THROWS: readonly Key[] = [
  // Every foot that goes somewhere is lifted on the way. The one behind comes after him first, if he had to step in for the grab.
  { time: 0.05, pose: { footL: [0.12, 0, 0.27], footTurnL: [0, -0.2, 0.05], footR: [-0.14, 0.03, -0.17] } },
  { time: 0.12, pose: { elbowL: [-0.322, 0.149, 0.589], footR: [-0.14, 0, -0.17], footL: [0.2, 0.045, 0.35] } },
  // Down into his knees and back, his front foot round behind the other man, his cigarette hand flat against him.
  { time: PULLED, pose: { hips: [0.05, 0.977, 0.236], hipsTurn: [-0.293, -0.448, 0.833], torsoTurn: [0.596, -0.162, -0.09], neckTurn: [-0.062, -0.105, 0.136], headTurn: [0, 0.4, 0], shoulderR: [0.05, -0.1, 0], upperArmR: [0.892, 2.369, 0.6], forearmR: [1.4, 0.4, 0], wristL: [0.191, 1.56, 0.569], footL: [0.27, 0, 0.42], footTurnL: [0, -0.5, 0.05], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], face: [1, 0, 0], elbowL: [0.23, 1.033, 1.362] } },
  { time: 0.27, pose: { elbowL: [0.381, -2.993, 1.598], footR: [-0.01, 0.04, -0.17] } },
  // His belly under him, his back to where he came from.
  { time: ON_HIS_BELLY, pose: { hips: [0.247, 0.932, 0.17], hipsTurn: [0.033, -0.985, 0.163], torsoTurn: [0.105, -0.131, -0.396], neckTurn: [-0.27, 0.47, 0.03], headTurn: [0.1, 0.4, 0], upperArmR: [0.823, 0.107, 0.6], forearmR: [1.3, 0.4, 0], wristL: [0.388, 1.097, 0.66], footR: [0.12, 0, -0.17], footTurnR: [0.1, -1.1, 0], elbowL: [0.31, -0.827, 0.735] } },
  // He straightens up under him.
  { time: LIFTED, pose: { hips: [0.195, 0.876, 0.065], hipsTurn: [0.036, -1.33, 0.129], torsoTurn: [-0.309, 0.016, -0.055], neckTurn: [0.204, 0.417, -0.017], headTurn: [0.2, 0.4, 0], upperArmR: [2.368, -0.264, 0.629], forearmR: [1.1, 0.4, 0], wristL: [0.358, 1.327, 0.398], footTurnL: [0.25, -0.7, 0.05], face: [1.4, 0.2, 0], elbowL: [-0.514, -0.696, 0.312] } },
  // And turns him off it.
  { time: OVER, pose: { hips: [0.304, 1.016, 0.347], hipsTurn: [0.252, -1.074, -0.146], torsoTurn: [0.359, 0.251, -0.079], neckTurn: [0.1, 0.3, 0.011], headTurn: [0.1, 0.2, 0], upperArmR: [2.089, 0.346, -0.306], forearmR: [0.6, 0.4, 0], wristL: [0.129, 1.262, 0.928], elbowL: [-0.876, -3.037, 0.679] } },
  // He goes down after him as far as his belly lets him.
  { time: FLOOR, pose: { hips: [0.516, 0.776, 0.238], hipsTurn: [0.46, -0.447, -0.096], torsoTurn: [0.626, 0.017, 0.03], neckTurn: [0, 0.2, 0], headTurn: [0, 0.1, 0], upperArmR: [1.354, -0.203, 0.968], forearmR: [0.4, 0.4, 0], wristL: [0.437, 0.901, 0.642], footL: [0.27, 0, 0.42], footR: [0.12, 0, -0.17], footTurnL: [0, -0.4, 0.05], elbowL: [0.386, -0.712, 0.395] } },
];

/** From there he straightens up and steps clear, back foot first. */
const stepsClear = (back: number): Key[] => {
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL, footTurnR } = GUARD;
  return [
    { time: FLOOR + 0.12, pose: { hips: [0.32, 0.82, 0.2], hipsTurn: [0.3, -0.5, -0.05], torsoTurn: [0.4, 0, 0], footL: [0.27, 0, 0.42], footR: [0.12, 0, -0.17], face: [0.6, 0, 0] } },
    { time: FLOOR + 0.24, pose: { footR: [(0.12 + rx) / 2, 0.05, rz - back * 0.5], footL: [0.27, 0, 0.42] } },
    { time: FLOOR + 0.34, pose: { hips: [0.12, 0.88, 0.1 - back * 0.45], footR: [rx, 0, rz - back], footTurnR, footL: [0.27, 0, 0.42] } },
    { time: FLOOR + 0.46, pose: { footL: [(0.27 + lx) / 2, 0.05, (0.42 + lz - back) / 2] } },
    { time: FLOOR + 0.57, pose: { footL: [lx, 0, lz - back], footTurnL } },
  ];
};

const GOES_DOWN: readonly Key[] = [
  // He is jerked forward onto his toes.
  { time: PULLED, pose: { hips: [0.038, 0.915, 0.182], hipsTurn: [0.186, -0.921, 0.204], torsoTurn: [0.516, 0.495, 0.196], neckTurn: [-1.206, -0.369, 0.026], headTurn: [-0.3, 0, 0], upperArmR: [0.883, -0.839, 1.027], forearmR: [2.394, 1.8, 0], openR: [0.8, 0, 0], footL: [0.11, 0, 0.26], footR: [-0.13, 0.02, 0], footTurnR: [0.7, -0.5, 0], kick: [0, 0, 0.2], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Against the belly, and his feet leave the floor.
  { time: ON_HIS_BELLY, pose: { hips: [0.012, 0.966, 0.473], hipsTurn: [-0.368, 0.356, -0.214], footL: [-0.319, 0.125, 0.337], footTurnL: [0.3, 0.4, 0.05], footR: [-0.583, 0.395, 0.214], footTurnR: [0.3, 0.4, -0.05], torsoTurn: [0.638, -0.012, -0.068], neckTurn: [-0.533, 0.185, -0.022], headTurn: [0, 0, 0], upperArmR: [-0.159, -0.63, -0.099], forearmR: [2.251, -1.562, 0], kick: [1, 1, 0.8] } },
  // Across it, his legs trailing round behind.
  { time: LIFTED, pose: { hips: [-0.104, 1.012, 0.641], hipsTurn: [-0.16, 1.055, -0.643], footL: [-0.454, 0.532, 1.375], footTurnL: [0.3, 1, 0], footR: [-0.714, 0.877, 1.127], footTurnR: [0.3, 1, -0.12], torsoTurn: [0.004, -0.448, 0.157], neckTurn: [0.247, 0.048, 0.702], headTurn: [0.1, 0, 0], upperArmR: [0.367, -0.409, -0.302], forearmR: [2.062, 1.214, 0], kick: [1, 1, 1], openR: [1, 0, 0] } },
  // Over, and his head goes first.
  { time: OVER, pose: { hips: [-0.026, 0.748, 0.228], hipsTurn: [-1.016, 0.776, -0.815], footL: [-0.264, 0.604, 1.066], footTurnL: [0.3, 0.75, -0.05], footR: [-0.386, 0.541, 0.988], footTurnR: [0.3, 0.75, -0.2], torsoTurn: [0.033, -0.43, 0.077], neckTurn: [0.676, -0.141, 0.145], headTurn: [0.2, 0, 0], shoulderL: [0.04, 0.16, 0], shoulderR: [-0.04, -0.08, 0], upperArmR: [0.113, -0.542, -0.292], forearmR: [1.065, 1.004, 0] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.097, 0.086, -0.091]], [0.12, [0.093, 0.033, 0.08]], [PULLED, [0.077, 0.097, 0.08]], [ON_HIS_BELLY, [-0.037, 0.053, 0.073]], [LIFTED, [0.672, -0.133, -0.54]], [OVER, [0.259, 0.251, -0.208]], [FLOOR, [0.1, 0.05, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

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
