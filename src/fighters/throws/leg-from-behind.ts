import type { Vec3 } from '../../geometry/sdf';
import { withHandOnChest } from '../../character/motion/reel';
import type { Throw } from '../../character/motion/throw';
import { flungLegs } from '../../character/motion/fall';
import { courseThrough, createRecoil, type Key } from '../../character/motion/track';
import type { PartialPose, Pose } from '../../character/rig/pose';
import { GUARD } from '../no6tna/motion/guard';
import { GUARD as XIAO_PANGS } from '../xiao-pang/motion/guard';
import { HANGING, RISES_AFTER, downFrom, liesAndGetsUp } from '../xiao-pang/motion/moves/falls';

/*
 * No6tna throws Xiao Pang: he takes him by the jacket under the collar, steps in beside him, bends him back over his heels and sweeps his
 * front leg out from behind with his own. It is all speed: the other man's weight does the rest.
 */

/** When he stands beside him, has his leg behind the other's, has taken that one away, and has him on the floor, in seconds from the grab. He lets go as that one falls. */
export const BESIDE = 0.17;
export const BEHIND = 0.29;
export const REAPED = 0.42;
export const FLOOR = 0.76;
const LETS_GO = 0.52;
/** When Xiao Pang's seat hits the floor, just before his back. */
const SEATED = 0.67;
/** When he is back in his guard, a step clear of him. */
const STEPPED_BACK = 1.38;

/*
 * The numbers of the two halves were worked out together, so that his fist stays on the cloth, the two of them touch where one carries the
 * other, and nothing of either goes through the other, whichever way round they stand. `throws-picture.test.ts` measures that: move one, and see.
 */

/** A step in with his free arm out for the jacket. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.05], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.631, 0.795, -0.025], shoulderR: [0.176, 0.441, 0], upperArmR: [1.183, 0.097, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.133, 0.447, -0.016], wristL: [0.839, 1.347, -0.071], elbowL: [1.635, -2.705, -1.466] };

const THROWS: readonly Key[] = [
  { time: 0.08, pose: { elbowL: [0.094, -0.868, 0.767], footL: [0.333, 0.014, 0.551] } },
  // His front foot down on the outside of him, his weight on it.
  { time: BESIDE, pose: { hips: [0.295, 1.063, 0.487], hipsTurn: [-0.109, -0.493, 0.364], torsoTurn: [0.192, 0.246, -0.167], upperArmR: [1.758, -0.575, 0.5], forearmR: [1, 0, 0], footL: [0.52, 0, 0.74], footTurnL: [0, -0.2, 0.05], footR: [0.457, 0.2, -0.174], kick: [0, 0.3, 0], wristL: [0.3, 1.421, 0.979], elbowL: [0.727, -1.181, 3.882] } },
  // Chest to chest, his other leg past the front one of his.
  { time: BEHIND, pose: { hips: [0.322, 0.949, 0.667], hipsTurn: [-0.263, -0.022, 0.561], footR: [0.326, 0, 0.522], footTurnR: [0.3, -0.35, 0], torsoTurn: [0.093, 0.249, -0.291], kick: [0, 1, 0], wristL: [0.508, 1.419, 1.04], elbowL: [-0.205, -0.249, 0.167] } },
  // Back it comes with that leg on it, and his own weight goes on over him.
  { time: REAPED, pose: { hips: [0.395, 0.932, 0.711], hipsTurn: [0.381, -0.628, -0.053], footR: [0.293, 0.382, 0.01], footTurnR: [0.3, -0.5, 0], torsoTurn: [-0.037, 0.259, 0.017], upperArmR: [-1.433, 0.225, 0.492], forearmR: [0.7, 0, 0], kick: [0, 1, 0], wristL: [0.347, 1.339, 1.375], face: [1, 0, 0], elbowL: [0.024, -0.088, -0.636] } },
  // The leg that took his comes down again at once, and he bends over him as he goes.
  { time: LETS_GO, pose: { hips: [0.269, 0.951, 0.64], hipsTurn: [0.479, -0.178, 0.308], footR: [0.414, 0.165, -0.018], footTurnR: [0.3, -0.6, 0], torsoTurn: [-0.26, 0.018, -0.166], upperArmR: [1.414, -0.704, 0.887], forearmR: [0.4, 0, 0], kick: [0, 0.5, 0], wristL: [-0.071, 1.2, 1.227], elbowL: [0.212, -0.078, 0.005] } },
  { time: 0.6, pose: { elbowL: [0.711, -1.032, -0.144], hips: [0.251, 0.942, 0.598], footR: [0.31, 0, 0.2], footTurnR: [0.17, -0.74, 0], kick: [0, 0, 0] } },
  { time: FLOOR, pose: { elbowL: [0.36, -1, -0.1], hips: [0.37, 0.857, 0.484], hipsTurn: [0.312, -0.584, 0.065], torsoTurn: [0.402, -0.077, 0.009], neckTurn: [0.2, 0.3, 0], headTurn: [0.1, 0.2, 0], footL: [0.52, 0, 0.74], footR: [0.31, 0, 0.2] } },
];

/** His leg comes down behind him and he steps back off the other man. */
const stepsClear = (back: number): Key[] => {
  const { footL: [lx, , lz], footR: [rx, , rz], footTurnL, footTurnR } = GUARD;
  return [
    { time: FLOOR + 0.1, pose: { hips: [0.36, 0.85, 0.47], footR: [0.31, 0, 0.2], face: [0.5, 0, 0] } },
    { time: FLOOR + 0.2, pose: { footR: [(0.31 + rx) / 2, 0.06, (0.2 + rz - back) / 2], footL: [0.52, 0, 0.74] } },
    { time: FLOOR + 0.31, pose: { hips: [0.16, 0.88, 0.2 - back * 0.5], hipsTurn: [0.15, -0.48, 0], footR: [rx, 0, rz - back], footTurnR, footL: [0.52, 0, 0.74] } },
    { time: FLOOR + 0.42, pose: { footL: [(0.52 + lx) / 2, 0.06, (0.74 + lz - back) / 2] } },
    { time: FLOOR + 0.53, pose: { footL: [lx, 0, lz - back], footTurnL } },
  ];
};

/** How high his hips are as his front leg goes and once he sits, in metres, and how fast his weight is on its way by then, in metres a second: he is pulled down, and nothing that heavy hangs in the air. */
const [STANDS, SITS, SINKS] = [0.92, 0.202, 1.4];
const PULL = (2 * (STANDS - SITS - SINKS * (SEATED - REAPED))) / (SEATED - REAPED) ** 2;
const heightAt = (time: number) => STANDS - SINKS * (time - REAPED) - (PULL * (time - REAPED) ** 2) / 2;
const sinksAt = (time: number) => ({ hips: [0, -SINKS - PULL * (time - REAPED), -1.95] }) satisfies PartialPose;
const SINKING = { hips: [0.01, heightAt(LETS_GO), -0.35], hipsTurn: [-0.72, -0.25, 0] } satisfies PartialPose;
const FALLING = { hips: [0, heightAt(0.6), -0.51], hipsTurn: [-0.85, -0.12, 0] } satisfies PartialPose;
const SEAT_DOWN = { hips: [0, SITS, -0.65], hipsTurn: [-1, 0, 0] } satisfies PartialPose;

const GOES_DOWN: readonly Key[] = [
  // He is held up by the jacket and leans away from it.
  { time: BESIDE, pose: { hips: [0.135, 0.752, -0.114], hipsTurn: [-0.234, -0.754, -0.025], torsoTurn: [0.393, -0.373, -0.013], neckTurn: [0.026, 0.316, -0.202], headTurn: [-0.1, 0.2, 0], upperArmR: [1.052, -0.717, 0.32], forearmR: [2.002, 0.123, 0], openR: [0.8, 0, 0], footL: [0.12, 0, 0.27], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Bent back over his heels.
  { time: BEHIND, pose: { hips: [0.004, 0.917, -0.014], hipsTurn: [-0.667, -0.463, -0.238], torsoTurn: [-0.437, -0.438, 0.196], neckTurn: [1.015, 0.243, -0.111], footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], upperArmR: [1.106, -0.8, 0.354], forearmR: [1.953, -1.148, 0], kick: [0, 0, 0] } },
  // His front leg goes, and there is nothing under him.
  { time: REAPED, pose: { hips: [0.09, 0.83, -0.012], hipsTurn: [-0.71, -0.578, 0.299], footL: [0.125, 0.447, 0.616], footTurnL: [0.3, -0.4, 0.1], footR: [-0.14, 0, -0.17], footTurnR: [-0.1, -0.8, 0], torsoTurn: [-0.4, 0.182, -0.061], neckTurn: [0.067, -0.139, 0.277], upperArmR: [1.554, -0.974, 1.33], forearmR: [2.211, 0.822, 0], openR: [0.6, 0, 0], kick: [1, 0, 0.4] } },
  // His weight goes straight down, seat first, knees and chest drawn up, and his free arm feels for the floor behind him.
  { time: LETS_GO, speed: sinksAt(LETS_GO), pose: { ...SINKING, ...flungLegs(SINKING, { L: [1.15, 0.75, 0.12], R: [0.75, 1.05, 0.12] }), torsoTurn: [0.4, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.2, 0, 0], upperArmR: [0.392, -0.544, 0.575], forearmR: [1.382, 1.593, 0], openR: [1, 0, 0], kick: [1, 0.8, 0.9] } },
  { time: 0.6, speed: sinksAt(0.6), pose: { ...FALLING, ...flungLegs(FALLING, { L: [1.2, 0.85, 0.14], R: [1.05, 1.1, 0.14] }), ...HANGING, torsoTurn: [0.52, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.28, 0, 0], upperArmR: [-0.15, -0.75, 0.2], forearmR: [0.45, 0.4, 0], kick: [1, 1, 1] } },
  { time: SEATED, pose: { ...SEAT_DOWN, ...flungLegs(SEAT_DOWN, { L: [1, 0.7, 0.16], R: [1.05, 0.95, 0.16] }), torsoTurn: [0.48, 0, 0], neckTurn: [0.42, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [-0.25, -0.75, 0.15], forearmR: [0.35, 0.4, 0] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.077, -0.025, -0.087]], [BESIDE, [0.296, -0.166, -0.268]], [REAPED, [0.22, -0.072, -0.19]], [LETS_GO, [0.28, -0.02, -0.228]], [SEATED, [0.41, -0.178, -0.103]], [FLOOR + 0.4, [0, -0.05, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

export const LEG_FROM_BEHIND: Throw = {
  apart: 0.95,
  letsGo: LETS_GO,
  heaves: BEHIND,
  floor: FLOOR,
  still: FLOOR + 0.29,
  reaches: REACHES,
  stepsBack: 0.2,
  comesNearer: -0.1,
  throws: (back) => createRecoil(GUARD, STEPPED_BACK, [...THROWS, ...stepsClear(back)], -back, {}, REACHES),
  goesDown: (nearer) => withHandOnChest(XIAO_PANGS, createRecoil(XIAO_PANGS, FLOOR + RISES_AFTER, [...GOES_DOWN, ...liesAndGetsUp(FLOOR, nearer, 0)], nearer), courseThrough(HAND), downFrom(FLOOR)),
};
