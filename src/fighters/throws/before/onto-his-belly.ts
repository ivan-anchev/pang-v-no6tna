import type { Vec3 } from '../../../geometry/sdf';
import { flungLegs } from '../../../character/motion/fall';
import { withHandOnChest } from '../../../character/motion/reel';
import type { Throw } from './throw';
import { courseThrough, createRecoil, type Key } from '../../../character/motion/track';
import type { PartialPose, Pose } from '../../../character/rig/pose';
import { GUARD as NO6TNAS } from '../../no6tna/motion/guard';
import { RISES_AFTER, SHOULDERS_FIRST, downFrom, liesAndRollsUp } from '../../no6tna/motion/moves/falls';
import { GUARD } from '../../xiao-pang/motion/guard';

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
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.03], hipsTurn: [0.04, -0.2, 0], torsoTurn: [-0.059, 0.529, -0.332], shoulderR: [-0.261, 0.451, 0], upperArmR: [2.183, -0.681, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.16, 0.24, 0], wristL: [0.373, 1.375, 0.56], elbowL: [2.751, -2.112, 0.122] };

const THROWS: readonly Key[] = [
  // Every foot that goes somewhere is lifted on the way. The one behind comes after him first, if he had to step in for the grab.
  { time: 0.05, pose: { footL: [0.12, 0, 0.27], footTurnL: [0, -0.2, 0.05], footR: [-0.14, 0.03, -0.17] } },
  { time: 0.12, pose: { elbowL: [-0.943, -1.291, 3.987], footR: [-0.14, 0, -0.17], footL: [0.2, 0.045, 0.35] } },
  // Down into his knees and back, his front foot round behind the other man, his cigarette hand flat against him.
  { time: PULLED, pose: { hips: [-0.205, 0.992, 0.298], hipsTurn: [-0.382, -0.607, 0.534], torsoTurn: [0.436, 0.087, -0.262], neckTurn: [-0.265, -0.043, 0.08], headTurn: [0, 0.4, 0], shoulderR: [0.05, -0.1, 0], upperArmR: [0.867, 0.088, 0.6], forearmR: [1.4, 0.4, 0], wristL: [0.205, 1.645, 0.517], footL: [0.27, 0, 0.42], footTurnL: [0, -0.5, 0.05], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], face: [1, 0, 0], elbowL: [-0.047, -0.984, 0.454] } },
  { time: 0.27, pose: { elbowL: [-0.29, -0.374, 0.145], footR: [-0.01, 0.04, -0.17] } },
  // His belly under him, his back to where he came from.
  { time: ON_HIS_BELLY, pose: { hips: [0.193, 1.063, 0.269], hipsTurn: [0.024, -0.904, 0.169], torsoTurn: [0.095, 0.443, -0.268], neckTurn: [-0.559, 0.866, 0.075], headTurn: [0.1, 0.4, 0], upperArmR: [0.208, -0.324, 0.6], forearmR: [1.3, 0.4, 0], wristL: [0.41, 1.3, 0.727], footR: [0.12, 0, -0.17], footTurnR: [0.1, -1.1, 0], elbowL: [-1.68, -0.77, -1.245] } },
  // He straightens up under him.
  { time: LIFTED, pose: { hips: [0.242, 0.782, -0.026], hipsTurn: [-0.062, -1.52, 0.017], torsoTurn: [0.066, 0.421, 0.006], neckTurn: [0.235, 0.435, 0.118], headTurn: [0.2, 0.4, 0], upperArmR: [1.703, 0.688, 0.069], forearmR: [1.1, 0.4, 0], wristL: [0.239, 1.273, 0.456], footTurnL: [0.25, -0.7, 0.05], face: [1.4, 0.2, 0], elbowL: [0.825, -1.191, -0.616] } },
  // And turns him off it.
  { time: OVER, pose: { hips: [0.376, 0.953, 0.382], hipsTurn: [0.014, -0.997, -0.159], torsoTurn: [0.597, -0.04, -0.16], neckTurn: [0.1, 0.294, 0.011], headTurn: [0.1, 0.2, 0], upperArmR: [2.237, 0.02, 0.695], forearmR: [0.6, 0.4, 0], wristL: [0.272, 1.184, 0.885], elbowL: [-0.014, -1.01, 0.802] } },
  // He goes down after him as far as his belly lets him.
  { time: FLOOR, pose: { hips: [0.415, 0.713, 0.085], hipsTurn: [0.787, -0.468, 0.177], torsoTurn: [0.563, 0.083, -0.808], neckTurn: [0, 0.2, 0], headTurn: [0, 0.1, 0], upperArmR: [1.498, -0.113, 1.346], forearmR: [0.7, 0.4, 0], wristL: [0.566, 0.899, 0.813], footL: [0.27, 0, 0.42], footR: [0.12, 0, -0.17], footTurnL: [0, -0.4, 0.05], elbowL: [0.767, -0.216, 0.255] } },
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

const ON_HIS_SHOULDERS = { hips: [-0.03, 0.25, -0.3], hipsTurn: [-1.62, LIES_TURNED + 0.03, -0.05] } satisfies PartialPose;

const GOES_DOWN: readonly Key[] = [
  // He is jerked forward onto his toes.
  { time: PULLED, pose: { hips: [-0.073, 0.985, 0.182], hipsTurn: [0.114, -1.15, 0.052], torsoTurn: [0.626, 0.699, 0.082], neckTurn: [-1.335, -0.568, -0.007], headTurn: [-0.3, 0, 0], upperArmR: [0.196, -0.848, 0.438], forearmR: [2.34, -0.413, 0], openR: [0.8, 0, 0], footL: [0.11, 0, 0.26], footR: [-0.13, 0.02, 0], footTurnR: [0.7, -0.5, 0], kick: [0, 0, 0.2], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Against the belly, and his feet leave the floor.
  { time: ON_HIS_BELLY, pose: { hips: [-0.035, 0.984, 0.329], hipsTurn: [-0.844, -0.047, -0.034], footL: [-0.618, 0.442, -0.016], footTurnL: [0.3, 0.4, 0.05], footR: [-0.567, 0.224, 0.143], footTurnR: [0.3, 0.4, -0.05], torsoTurn: [1.257, 0.406, 0.035], neckTurn: [-0.978, -0.012, -0.611], headTurn: [0, 0, 0], upperArmR: [0.419, -0.391, 0.125], forearmR: [2.341, -0.3, 0], kick: [1, 1, 0.8] } },
  // Across it, his legs trailing round behind.
  { time: LIFTED, pose: { hips: [0.063, 0.954, 0.623], hipsTurn: [-0.483, 1.069, -0.428], footL: [-0.414, 0.498, 1.27], footTurnL: [0.3, 1, 0], footR: [-0.658, 0.922, 1.092], footTurnR: [0.3, 1, -0.12], torsoTurn: [0.454, -0.13, -0.433], neckTurn: [-0.109, -0.228, 0.696], headTurn: [0.1, 0, 0], upperArmR: [0.25, -1.018, 0.105], forearmR: [2.073, 0, 0], kick: [1, 1, 1], openR: [1, 0, 0] } },
  // Over, and his head goes first.
  { time: OVER, pose: { hips: [0.073, 0.764, 0.23], hipsTurn: [-1.093, 0.717, -0.535], footL: [-0.61, 0.271, 1.357], footTurnL: [0.3, 0.75, -0.05], footR: [-0.384, 0.541, 0.988], footTurnR: [0.3, 0.75, -0.2], torsoTurn: [0.084, -0.384, -0.032], neckTurn: [0.969, -0.124, 0.391], headTurn: [0.2, 0, 0], shoulderL: [0.04, 0.16, 0], shoulderR: [-0.04, -0.08, 0], upperArmR: [-0.286, -0.753, -0.207], forearmR: [0.742, 0.332, 0] } },
  // Onto his shoulders, and the rest of his back is a moment behind them.
  { time: FLOOR - SHOULDERS_FIRST, pose: { ...ON_HIS_SHOULDERS, ...flungLegs(ON_HIS_SHOULDERS, { L: [0.95, 0.6, 0.05], R: [0.75, 0.6, 0.1] }), torsoTurn: [0.1, 0, 0], neckTurn: [0.4, 0, 0.05] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.181, -0.006, -0.031]], [0.12, [0.057, -0.142, 0.011]], [PULLED, [0.04, -0.005, 0.101]], [ON_HIS_BELLY, [0.002, 0.138, 0.24]], [LIFTED, [0.323, -0.489, 0.113]], [OVER, [0.364, -0.184, 0.007]], [FLOOR, [0.1, 0.05, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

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
