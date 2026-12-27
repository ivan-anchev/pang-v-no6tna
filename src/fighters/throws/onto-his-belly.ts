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
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.03], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.008, 0.415, -0.253], shoulderR: [0.127, 0.186, 0], upperArmR: [1.75, 0.05, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.16, 0.24, 0], wristL: [0.142, 1.41, 0.444], elbowL: [0.345, -1.006, -0.073] };

const THROWS: readonly Key[] = [
  // Every foot that goes somewhere is lifted on the way. The one behind comes after him first, if he had to step in for the grab.
  { time: 0.05, pose: { footL: [0.12, 0, 0.27], footTurnL: [0, -0.2, 0.05], footR: [-0.14, 0.03, -0.17] } },
  { time: 0.12, pose: { footR: [-0.14, 0, -0.17], footL: [0.2, 0.045, 0.35] } },
  // Down into his knees and back, his front foot round behind the other man, his cigarette hand flat against him.
  { time: PULLED, pose: { hips: [0.073, 0.85, 0.189], hipsTurn: [-0.014, -0.331, 0.426], torsoTurn: [0.183, -0.11, 0.326], neckTurn: [0.124, 0.315, 0], headTurn: [0, 0.4, 0], shoulderR: [0.05, -0.1, 0], upperArmR: [0.372, 1.57, 0.6], forearmR: [1.4, 0.4, 0], wristL: [0.314, 1.444, 0.368], footL: [0.27, 0, 0.42], footTurnL: [0, -0.5, 0.05], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], face: [1, 0, 0], elbowL: [0.659, 0.557, 0.564] } },
  { time: 0.27, pose: { footR: [-0.01, 0.04, -0.17] } },
  // His belly under him, his back to where he came from.
  { time: ON_HIS_BELLY, pose: { hips: [0.286, 0.841, 0.176], hipsTurn: [0.019, -1.037, 0.159], torsoTurn: [0.049, -0.2, 0.043], neckTurn: [0.021, 0.498, -0.063], headTurn: [0.1, 0.4, 0], upperArmR: [1.012, 0.424, 0.6], forearmR: [1.3, 0.4, 0], wristL: [0.362, 1.284, 0.695], footR: [0.12, 0, -0.17], footTurnR: [0.1, -1.1, 0], elbowL: [0.257, 0.332, 0.424] } },
  // He straightens up under him.
  { time: LIFTED, pose: { hips: [0.231, 0.941, 0.171], hipsTurn: [-0.306, -1.299, -0.163], torsoTurn: [-0.18, -0.05, -0.296], neckTurn: [0.2, 0.4, 0], headTurn: [0.2, 0.4, 0], upperArmR: [0.938, -0.443, 0.597], forearmR: [1.1, 0.4, 0], wristL: [0.322, 1.324, 0.695], footTurnL: [0.25, -0.7, 0.05], face: [1.4, 0.2, 0], elbowL: [-0.244, -0.736, -0.256] } },
  // And turns him off it.
  { time: OVER, pose: { hips: [0.322, 0.929, 0.35], hipsTurn: [0.054, -0.948, -0.23], torsoTurn: [0.175, 0.154, -0.112], neckTurn: [0.1, 0.3, 0], headTurn: [0.1, 0.2, 0], upperArmR: [1.474, -0.22, 0.621], forearmR: [0.6, 0.4, 0], wristL: [0.144, 1.257, 0.977], elbowL: [0.227, -1.083, -0.181] } },
  // He goes down after him as far as his belly lets him.
  { time: FLOOR, pose: { hips: [0.524, 0.778, 0.22], hipsTurn: [0.362, -0.469, -0.065], torsoTurn: [0.534, 0.141, 0.046], neckTurn: [0, 0.2, 0], headTurn: [0, 0.1, 0], upperArmR: [1.256, -0.444, 0.716], forearmR: [0.4, 0.4, 0], wristL: [0.409, 0.947, 0.677], footL: [0.27, 0, 0.42], footR: [0.12, 0, -0.17], footTurnL: [0, -0.4, 0.05], elbowL: [0.297, -0.835, -0.264] } },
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
  { time: PULLED, pose: { hips: [-0.071, 0.991, 0.241], hipsTurn: [0.323, -0.345, 0.069], torsoTurn: [0.127, 0.089, -0.025], neckTurn: [-0.195, 0.01, -0.012], headTurn: [-0.3, 0, 0], upperArmR: [0.233, -0.598, 0.65], forearmR: [2.143, 1.051, 0], openR: [0.8, 0, 0], footL: [0.11, 0, 0.26], footR: [-0.13, 0.02, 0], footTurnR: [0.7, -0.5, 0], kick: [0, 0, 0.2], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Against the belly, and his feet leave the floor.
  { time: ON_HIS_BELLY, pose: { hips: [-0.049, 1.017, 0.538], hipsTurn: [-0.014, 0.493, -0.416], footL: [-0.284, 0.179, 0.442], footTurnL: [0.3, 0.4, 0.05], footR: [-0.582, 0.393, 0.214], footTurnR: [0.3, 0.4, -0.05], torsoTurn: [-0.029, 0.05, -0.133], neckTurn: [-0.046, -0.04, 0.047], headTurn: [0, 0, 0], upperArmR: [0.143, -0.206, -0.164], forearmR: [2.203, -0.713, 0], kick: [1, 1, 0.8] } },
  // Across it, his legs trailing round behind.
  { time: LIFTED, pose: { hips: [-0.067, 1.022, 0.577], hipsTurn: [-0.288, 1.038, -1.057], footL: [-0.433, 0.634, 1.306], footTurnL: [0.3, 1, 0], footR: [-0.715, 0.877, 1.133], footTurnR: [0.3, 1, -0.12], torsoTurn: [0.069, -0.079, -0.047], neckTurn: [0.064, -0.143, 0.154], headTurn: [0.1, 0, 0], upperArmR: [0.646, -0.241, -0.282], forearmR: [1.805, 0.271, 0], kick: [1, 1, 1], openR: [1, 0, 0] } },
  // Over, and his head goes first.
  { time: OVER, pose: { hips: [-0.063, 0.812, 0.237], hipsTurn: [-0.97, 0.819, -0.617], footL: [-0.148, 0.679, 1.076], footTurnL: [0.3, 0.75, -0.05], footR: [-0.385, 0.549, 0.973], footTurnR: [0.3, 0.75, -0.2], torsoTurn: [0.176, -0.021, -0.023], neckTurn: [0.349, 0, 0.007], headTurn: [0.2, 0, 0], shoulderL: [0.04, 0.16, 0], shoulderR: [-0.04, -0.08, 0], upperArmR: [0.298, -0.285, 0.395], forearmR: [0.662, 0.456, 0] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.045, -0.029, -0.029]], [PULLED, [0.057, 0.272, -0.02]], [ON_HIS_BELLY, [0.278, 0.043, -0.088]], [LIFTED, [0.172, 0.021, 0.007]], [OVER, [0.127, 0.057, -0.008]], [FLOOR, [0.05, 0, 0.02]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

export const ONTO_HIS_BELLY: Throw = {
  apart: 0.95,
  letsGo: LETS_GO,
  floor: FLOOR,
  still: FLOOR + 0.22,
  reaches: REACHES,
  stepsBack: 0.5,
  comesNearer: 0.24,
  throws: (back) => createRecoil(GUARD, STEPPED_BACK, [...THROWS, ...stepsClear(back)], -back, {}, REACHES),
  goesDown: (nearer) => withHandOnChest(NO6TNAS, createRecoil(NO6TNAS, FLOOR + RISES_AFTER, [...GOES_DOWN, ...liesAndRollsUp(FLOOR, nearer, LIES_TURNED)], nearer), courseThrough(HAND), downFrom(FLOOR)),
};
