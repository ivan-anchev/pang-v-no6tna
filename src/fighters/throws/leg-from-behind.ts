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
export const SEATED = 0.67;
/** When he is back in his guard, a step clear of him. */
const STEPPED_BACK = 1.38;

/*
 * The numbers of the two halves were worked out together, so that his fist stays on the cloth, the two of them touch where one carries the
 * other, and nothing of either goes through the other, whichever way round they stand. `throws-picture.test.ts` measures that: move one, and see.
 */

/** A step in with his free arm out for the jacket. */
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.05], hipsTurn: [0.04, -0.2, 0], torsoTurn: [1.119, 0.739, -0.22], shoulderR: [0.071, 0.618, 0], upperArmR: [1.438, 0.724, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.133, 0.447, -0.016], wristL: [0.816, 1.377, -0.082], elbowL: [-0.255, -2.636, -2.346] };

const THROWS: readonly Key[] = [
  { time: 0.08, pose: { elbowL: [0.227, -0.843, 0.349], footL: [0.333, 0.014, 0.551] } },
  // His front foot down on the outside of him, his weight on it.
  { time: BESIDE, pose: { hips: [0.293, 1.105, 0.492], hipsTurn: [-0.143, -0.385, 0.372], torsoTurn: [0.48, 0.561, 0.055], upperArmR: [1.03, -0.1, 0.5], forearmR: [1, 0, 0], footL: [0.52, 0, 0.74], footTurnL: [0, -0.2, 0.05], footR: [0.398, 0.212, -0.109], kick: [0, 0.3, 0], wristL: [0.338, 1.392, 0.915], elbowL: [0.233, -2.39, 4.561] } },
  // Chest to chest, his other leg past the front one of his.
  { time: BEHIND, pose: { hips: [0.29, 1.092, 0.7], hipsTurn: [-0.238, -0.174, 0.542], footR: [0.326, 0, 0.522], footTurnR: [0.3, -0.35, 0], torsoTurn: [0.24, 0.314, -0.298], kick: [0, 1, 0], wristL: [0.575, 1.305, 0.972], elbowL: [-0.204, -0.121, -0.034] } },
  // Back it comes with that leg on it, and his own weight goes on over him.
  { time: REAPED, pose: { hips: [0.373, 1.072, 0.701], hipsTurn: [0.393, -0.562, 0.038], footR: [0.263, 0.406, -0.013], footTurnR: [0.3, -0.5, 0], torsoTurn: [0.142, 0.359, -0.186], upperArmR: [0.829, 2.851, 0.492], forearmR: [0.7, 0, 0], kick: [0, 1, 0], wristL: [0.429, 1.268, 1.401], face: [1, 0, 0], elbowL: [-0.043, -0.059, -0.352] } },
  // His cigarette goes round the other's head as that one falls away under it.
  { time: 0.47, pose: { wristL: [0.42, 1.36, 1.2] } },
  // The leg that took his comes down again at once, and he bends over him as he goes.
  { time: LETS_GO, pose: { hips: [0.257, 0.996, 0.666], hipsTurn: [0.359, -0.196, 0.204], footR: [0.557, 0.203, 0.027], footTurnR: [0.3, -0.6, 0], torsoTurn: [-0.185, 0.189, -0.185], upperArmR: [1.638, -0.866, 1.29], forearmR: [0.4, 0, 0], kick: [0, 0.5, 0], wristL: [0.096, 1.265, 1.267], elbowL: [0.259, -0.054, -0.599] } },
  { time: 0.6, pose: { elbowL: [0.943, -1.165, 0.05], hips: [0.265, 0.938, 0.599], footR: [0.31, 0, 0.2], footTurnR: [0.17, -0.74, 0], kick: [0, 0, 0] } },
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
  { time: BESIDE, pose: { hips: [0.15, 0.739, -0.082], hipsTurn: [-0.232, -0.63, 0.129], torsoTurn: [0.315, -0.331, -0.123], neckTurn: [-0.007, 0.326, -0.114], headTurn: [-0.1, 0.2, 0], upperArmR: [1.01, -0.957, 0.384], forearmR: [2.234, 2.253, 0], openR: [0.8, 0, 0], footL: [0.12, 0, 0.27], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Bent back over his heels.
  { time: BEHIND, pose: { hips: [-0.066, 0.764, 0.028], hipsTurn: [-0.576, -0.264, -0.1], torsoTurn: [-0.608, -0.416, 0.259], neckTurn: [0.985, 0.483, -0.072], footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], upperArmR: [0.658, -0.213, -0.092], forearmR: [2.186, -1.427, 0], kick: [0, 0, 0] } },
  // His front leg goes, and there is nothing under him.
  { time: REAPED, pose: { hips: [0.073, 0.787, 0.027], hipsTurn: [-0.8, -0.717, 0.378], footL: [0.12, 0.474, 0.654], footTurnL: [0.3, -0.4, 0.1], footR: [-0.14, 0, -0.17], footTurnR: [-0.1, -0.8, 0], torsoTurn: [-0.527, -0.023, -0.056], neckTurn: [0.444, 0.115, 0.255], upperArmR: [1.369, -1.062, 1.02], forearmR: [2.236, -0.323, 0], openR: [0.6, 0, 0], kick: [1, 0, 0.4] } },
  // His weight goes straight down, seat first, knees and chest drawn up, and his free arm feels for the floor behind him.
  { time: LETS_GO, speed: sinksAt(LETS_GO), pose: { ...SINKING, ...flungLegs(SINKING, { L: [1.15, 0.75, 0.12], R: [0.75, 1.05, 0.12] }), torsoTurn: [0.4, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.2, 0, 0], upperArmR: [0.132, -0.684, 0.744], forearmR: [1.587, 1.542, 0], openR: [1, 0, 0], kick: [1, 0.8, 0.9] } },
  { time: 0.6, speed: sinksAt(0.6), pose: { ...FALLING, ...flungLegs(FALLING, { L: [1.2, 0.85, 0.14], R: [1.05, 1.1, 0.14] }), ...HANGING, torsoTurn: [0.52, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.28, 0, 0], upperArmR: [-0.15, -0.75, 0.2], forearmR: [0.45, 0.4, 0], kick: [1, 1, 1] } },
  { time: SEATED, pose: { ...SEAT_DOWN, ...flungLegs(SEAT_DOWN, { L: [1, 0.7, 0.16], R: [1.05, 0.95, 0.16] }), torsoTurn: [0.48, 0, 0], neckTurn: [0.42, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [-0.25, -0.75, 0.15], forearmR: [0.35, 0.4, 0] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.062, -0.059, -0.03]], [BESIDE, [0.335, -0.2, -0.19]], [REAPED, [0.333, -0.458, -0.266]], [LETS_GO, [0.262, -0.44, -0.076]], [SEATED, [0.386, -0.259, -0.067]], [FLOOR + 0.4, [0, -0.05, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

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
