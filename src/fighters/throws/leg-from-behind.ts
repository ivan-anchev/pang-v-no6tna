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
const REACHES: Pose = { ...GUARD, hips: [0, 0.93, 0.05], hipsTurn: [0.04, -0.2, 0], torsoTurn: [0.874, 1.086, 0.088], shoulderR: [-0.178, -0.077, 0], upperArmR: [2.233, -0.406, 0.5], forearmR: [0.6, 0, 0], face: [0.6, 0, 0], neckTurn: [0.094, 0.444, -0.022], wristL: [0.751, 1.392, 0.088], elbowL: [1.996, -0.346, 0.132] };

const THROWS: readonly Key[] = [
  { time: 0.08, pose: { elbowL: [0.222, -1.181, 0.461], footL: [0.333, 0.014, 0.551] } },
  // His front foot down on the outside of him, his weight on it.
  { time: BESIDE, pose: { hips: [0.361, 1.094, 0.485], hipsTurn: [-0.411, -0.443, 0.424], torsoTurn: [0.731, 0.722, 0.026], upperArmR: [1.257, 0.695, 0.5], forearmR: [1, 0, 0], footL: [0.52, 0, 0.74], footTurnL: [0, -0.2, 0.05], footR: [0.417, 0.324, -0.079], kick: [0, 0.3, 0], wristL: [0.432, 1.31, 0.945], elbowL: [-0.812, -1.614, -1.578] } },
  // Chest to chest, his other leg past the front one of his.
  { time: BEHIND, pose: { hips: [0.31, 0.81, 0.711], hipsTurn: [-0.422, -0.217, 0.533], footR: [0.326, 0, 0.522], footTurnR: [0.3, -0.35, 0], torsoTurn: [0.068, 0.303, -0.421], kick: [0, 1, 0], wristL: [0.607, 1.263, 1.031], elbowL: [1.236, -1.176, 1.723] } },
  // Back it comes with that leg on it, and his own weight goes on over him.
  { time: REAPED, pose: { hips: [0.43, 1.001, 0.768], hipsTurn: [-0.045, -0.652, 0.068], footR: [0.327, 0.606, 0.053], footTurnR: [0.3, -0.5, 0], torsoTurn: [-0.002, 0.232, -0.017], upperArmR: [0.215, 0.72, 0.492], forearmR: [0.7, 0, 0], kick: [0, 1, 0], wristL: [0.447, 1.289, 1.367], face: [1, 0, 0], elbowL: [-0.867, -0.987, 0.986] } },
  // His cigarette goes round the other's head as that one falls away under it.
  { time: 0.47, pose: { elbowL: [-0.712, -0.513, -0.1], wristL: [0.436, 1.335, 1.43] } },
  // The leg that took his comes down again at once, and he bends over him as he goes.
  { time: LETS_GO, pose: { hips: [0.305, 1.059, 0.814], hipsTurn: [0.239, -0.158, 0.035], footR: [0.492, 0.267, 0.101], footTurnR: [0.3, -0.6, 0], torsoTurn: [-0.106, 0.061, 0.56], upperArmR: [1.598, -0.912, 0.801], forearmR: [0.4, 0, 0], kick: [0, 0.5, 0], wristL: [0.345, 1.298, 1.393], elbowL: [0.052, -0.37, 0.622] } },
  { time: 0.6, pose: { elbowL: [-0.658, -0.482, -0.572], hips: [0.309, 1.064, 0.686], footR: [0.31, 0, 0.2], footTurnR: [0.17, -0.74, 0], kick: [0, 0, 0] } },
  { time: FLOOR, pose: { elbowL: [0.5, -1, 0.1], hips: [0.37, 0.857, 0.484], hipsTurn: [0.312, -0.584, 0.065], torsoTurn: [0.402, -0.077, 0.009], neckTurn: [0.2, 0.3, 0], headTurn: [0.1, 0.2, 0], footL: [0.52, 0, 0.74], footR: [0.31, 0, 0.2] } },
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
  { time: BESIDE, pose: { hips: [0.19, 0.699, -0.007], hipsTurn: [-0.266, -0.811, 0.188], torsoTurn: [0.13, -0.157, -0.11], neckTurn: [-0.221, 0.222, 0.037], headTurn: [-0.1, 0.2, 0], upperArmR: [0.947, -0.519, 0.137], forearmR: [2.186, 2, 0], openR: [0.8, 0, 0], footL: [0.12, 0, 0.27], face: [1, 0, 0], mouth: [0, 0.6, 0] } },
  // Bent back over his heels.
  { time: BEHIND, pose: { hips: [-0.031, 0.824, -0.053], hipsTurn: [-0.329, -0.346, -0.415], torsoTurn: [-0.344, -0.165, 0.358], neckTurn: [0.33, -0.103, 0.083], footL: [0.12, 0, 0.27], footR: [-0.14, 0, -0.17], footTurnR: [0.12, -0.8, 0], upperArmR: [0.277, -0.403, -0.316], forearmR: [2.283, -0.984, 0], kick: [0, 0, 0] } },
  // His front leg goes, and there is nothing under him.
  { time: REAPED, pose: { hips: [0.119, 0.879, -0.05], hipsTurn: [-0.661, -0.493, 0.282], footL: [0.12, 0.508, 0.576], footTurnL: [0.3, -0.4, 0.1], footR: [-0.14, 0, -0.17], footTurnR: [-0.1, -0.8, 0], torsoTurn: [0.145, 0.004, -0.279], neckTurn: [0.455, 0.124, 0.045], upperArmR: [1.25, -1.029, 0.805], forearmR: [2.289, 2.444, 0], openR: [0.6, 0, 0], kick: [1, 0, 0.4] } },
  // His weight goes straight down, seat first, knees and chest drawn up, and his free arm feels for the floor behind him.
  { time: LETS_GO, speed: sinksAt(LETS_GO), pose: { ...SINKING, ...flungLegs(SINKING, { L: [1.15, 0.75, 0.12], R: [0.75, 1.05, 0.12] }), torsoTurn: [0.4, 0, 0], neckTurn: [0.3, 0, 0], headTurn: [0.2, 0, 0], upperArmR: [0.094, -0.929, 0.945], forearmR: [1.621, 2.028, 0], openR: [1, 0, 0], kick: [1, 0.8, 0.9] } },
  { time: 0.6, speed: sinksAt(0.6), pose: { ...FALLING, ...flungLegs(FALLING, { L: [1.2, 0.85, 0.14], R: [1.05, 1.1, 0.14] }), ...HANGING, torsoTurn: [0.52, 0, 0], neckTurn: [0.4, 0, 0], headTurn: [0.28, 0, 0], upperArmR: [-0.15, -0.75, 0.2], forearmR: [0.45, 0.4, 0], kick: [1, 1, 1] } },
  { time: SEATED, pose: { ...SEAT_DOWN, ...flungLegs(SEAT_DOWN, { L: [1, 0.7, 0.16], R: [1.05, 0.95, 0.16] }), torsoTurn: [0.48, 0, 0], neckTurn: [0.42, 0, 0], headTurn: [0.3, 0, 0], upperArmR: [-0.25, -0.75, 0.15], forearmR: [0.35, 0.4, 0] } },
];
const HAND: readonly (readonly [number, Vec3])[] = [[0, [0, 0, 0]], [0.06, [0.176, -0.126, -0.074]], [BESIDE, [0.444, -0.25, -0.143]], [REAPED, [0.361, -0.47, -0.23]], [LETS_GO, [0.324, -0.462, -0.281]], [SEATED, [0.402, -0.26, -0.079]], [FLOOR + 0.4, [0, -0.05, 0]], [FLOOR + RISES_AFTER, [0, 0, 0]]];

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
