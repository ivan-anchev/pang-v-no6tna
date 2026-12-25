import { add } from '../../../../geometry/vec';
import type { Pose } from '../../../../character/rig/pose';
import { knocked, staggering, withHandOnChest, type Knock, type Reel } from '../../../../character/motion/reel';
import { courseThrough, createRecoil } from '../../../../character/motion/track';
import { GUARD } from '../guard';
import { CROUCHED } from './stances';

/*
 * He shuts up like a gate: both forearms upright in front of him, his chin behind them and his weight on both feet. Whatever lands
 * there shakes him and moves him a hand's breadth.
 */

export const SHUT: Pose = {
  ...GUARD,
  hips: [0, 0.9, -0.05],
  hipsTurn: [0.06, -0.36, 0],
  torsoTurn: [0.24, -0.08, 0],
  neckTurn: [0.2, 0.18, 0],
  headTurn: [0.14, 0.16, 0],
  shoulderL: [0.26, 0.3, 0],
  shoulderR: [0.2, 0.2, 0],
  wristL: [0.1, 1.55, 0.36],
  elbowL: [0.3, -1, 0.1],
  knucklesL: [-0.18, 0.96, 0.16],
  backL: [0.62, 0.06, 0.78],
  upperArmR: [1.62, -0.42, 1.1],
  forearmR: [1.98, 0.5, 0],
  handR: [0.1, 0.1, 0],
  footTurnL: [0, -0.2, 0.14],
  footTurnR: [0.06, -0.72, -0.06],
  face: [0.5, 0.35, 0],
};

export const SHUT_LOW: Pose = {
  ...CROUCHED,
  hips: [0, 0.56, -0.07],
  hipsTurn: [0.28, -0.34, 0],
  torsoTurn: [0.5, -0.06, 0],
  neckTurn: [0.02, 0.16, 0],
  headTurn: [-0.12, 0.16, 0],
  shoulderL: [0.24, 0.3, 0],
  shoulderR: [0.16, 0.2, 0],
  wristL: [0.1, 0.98, 0.52],
  elbowL: [0.5, -0.8, -0.1],
  knucklesL: [-0.2, 0.9, 0.38],
  backL: [0.62, 0.0, 0.78],
  upperArmR: [1.55, -0.6, 0.85],
  forearmR: [1.55, 0.5, 0],
  handR: [0.1, 0.1, 0],
  face: [0.5, 0.35, 0],
};

const SHAKEN: Knock = {
  straight: { hipsTurn: [-0.03, 0, 0], torsoTurn: [-0.09, 0, 0], neckTurn: [0.08, 0, 0], shoulderL: [0.08, -0.08, 0], shoulderR: [0.08, -0.08, 0], face: [0.6, 0.5, 0] },
  across: { torsoTurn: [0, 0.1, -0.07], hipsTurn: [0, 0.05, 0] },
  down: { torsoTurn: [0.12, 0, 0] },
};

/** `share` is how much of all that a blow does to him. */
const takingIt = (base: Pose, share: number, push: number, seconds: number): Reel => ({
  push,
  create: (travel, way) => withHandOnChest(base, createRecoil(base, seconds, [
    { time: 0.05, pose: { ...knocked(base, SHAKEN, [way[0] * share, way[1] * share, way[2] * share]), hips: add(base.hips, [0, -0.02 * share, travel * 0.35 - 0.02 * share]) } },
    { time: seconds * 0.55, pose: { hips: add(base.hips, [0, -0.03 * share, travel]) } },
  ], travel, staggering(base, travel, [
    { foot: 'footR', from: 0.015, to: seconds * 0.5, share: 1, lift: 0.015 }, { foot: 'footL', from: seconds * 0.4, to: seconds * 0.9, share: 1, lift: 0.015 },
  ])), courseThrough([[0, [0, 0, 0]], [0.05, [0, 0.01 * share, -0.05 * share]], [seconds, [0, 0, 0]]])),
});

export const SHUT_REELS = {
  'shut-light': { standing: takingIt(SHUT, 0.6, 0.09, 0.22), low: takingIt(SHUT_LOW, 0.5, 0.09, 0.22) },
  'shut-heavy': { standing: takingIt(SHUT, 1.35, 0.22, 0.3), low: takingIt(SHUT_LOW, 1.1, 0.2, 0.3) },
};
