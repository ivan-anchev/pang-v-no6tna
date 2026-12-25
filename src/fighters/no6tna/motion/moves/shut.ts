import { add } from '../../../../geometry/vec';
import type { Pose } from '../../../../character/rig/pose';
import { knocked, staggering, withHandOnChest, type Knock, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { CROUCHED } from './stances';

/*
 * He never stands and takes it: he leans away behind his shoulder with his free arm up across his face, the joint safe behind it, and
 * a blow on that sends him skipping back.
 */

export const SHUT: Pose = {
  ...GUARD,
  hips: [0, 0.93, -0.04],
  hipsTurn: [-0.05, -0.5, 0],
  torsoTurn: [0.1, 0.07, 0.06],
  neckTurn: [0.14, 0.2, 0],
  headTurn: [0.1, 0.14, -0.06],
  shoulderL: [0.12, 0.05, 0],
  shoulderR: [0.24, 0.23, 0],
  wristL: [0.17, 1.27, 0.28],
  elbowL: [0.5, -1, -0.4],
  upperArmR: [1.59, -0.6, 1.35],
  forearmR: [2.24, 0.5, 0],
  handR: [0.15, 0, 0],
  openR: [0.35, 0, 0],
  footTurnL: [0, -0.16, 0.05],
  footTurnR: [0.13, -0.74, 0.04],
  face: [0.4, 0.4, 0],
};

export const SHUT_LOW: Pose = {
  ...CROUCHED,
  hips: [0, 0.57, -0.12],
  hipsTurn: [0.14, -0.4, 0],
  torsoTurn: [0.37, 0.03, 0.02],
  neckTurn: [0, 0.14, 0],
  headTurn: [-0.1, 0.16, -0.02],
  shoulderR: [0.14, 0.2, 0],
  wristL: [0.18, 1, 0.3],
  elbowL: [0.6, -0.9, -0.3],
  upperArmR: [1.45, -0.12, 1.22],
  forearmR: [2.12, 0.5, 0],
  handR: [0.15, 0, 0],
  openR: [0.5, 0, 0],
  face: [0.4, 0.4, 0],
};

const SHAKEN: Knock = {
  straight: { hipsTurn: [-0.07, 0, 0], torsoTurn: [-0.14, -0.08, 0], headTurn: [-0.1, 0, 0], shoulderR: [0.1, -0.12, 0], upperArmR: [-0.14, 0.06, 0], face: [0.7, 0.6, 0] },
  across: { torsoTurn: [0, 0.16, -0.12], hipsTurn: [0, 0.08, 0] },
  down: { torsoTurn: [0.14, 0, 0] },
};

/** `share` is how much of all that a blow does to him. */
const givingWay = (base: Pose, share: number, push: number, seconds: number): Reel => ({
  push,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, seconds, [
    { time: 0.045, pose: { ...knocked(base, SHAKEN, [way[0] * share, way[1] * share, way[2] * share]), hips: add(base.hips, [0, 0.008, travel * 0.4]) } },
    { time: seconds * 0.5, pose: { hips: add(base.hips, [0, -0.025 * share, travel]) } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.01, to: seconds * 0.45, share: 1, lift: 0.03 }, { foot: 'footL', from: seconds * 0.3, to: seconds * 0.8, share: 1, lift: 0.03 },
  ])), courseThrough([[0, [0, 0, 0]], [0.05, [0.02 * share, 0.01, 0.02 * share]], [seconds, [0, 0, 0]]])),
});

export const SHUT_REELS = {
  'shut-light': { standing: givingWay(SHUT, 0.85, 0.18, 0.3), low: givingWay(SHUT_LOW, 0.7, 0.18, 0.3) },
  'shut-heavy': { standing: givingWay(SHUT, 1.5, 0.27, 0.42), low: givingWay(SHUT_LOW, 1.2, 0.27, 0.42) },
};
