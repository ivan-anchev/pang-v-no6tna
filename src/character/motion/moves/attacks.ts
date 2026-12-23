import type { Pose } from '../../rig/pose';
import { GUARD } from '../guard';
import { createMove, throughTheChain, type Move } from '../track';

/** Straight right at full stretch: hips and shoulders square up, left hand stays home. */
export const LIGHT_REACH: Pose = {
  ...GUARD,
  hips: [0.01, 0.94, 0.03],
  hipsTurn: [0.05, -0.12, 0],
  torsoTurn: [0.16, 0.38, 0],
  neckTurn: [0.06, -0.12, 0],
  headTurn: [-0.05, -0.12, 0],
  shoulderR: [0.02, 0.16, 0],
  upperArmR: [1.35, 0, 0.7],
  forearmR: [0.3, -0.9, 0],
  handR: [0, 0, 0],
  shoulderL: [0.06, -0.05, 0],
  wristL: [0.15, 1.32, 0.34],
  footTurnR: [0.45, -0.5, 0.1],
};

/** Coiled over the back leg: upper arm level out behind him, forearm folded forwards, left hand up in guard. */
export const HEAVY_WINDUP: Pose = {
  ...GUARD,
  hips: [-0.03, 0.9, -0.07],
  hipsTurn: [-0.03, -0.85, 0.02],
  torsoTurn: [-0.05, -0.42, 0.08],
  neckTurn: [0.1, 0.5, -0.04],
  headTurn: [-0.05, 0.48, 0],
  shoulderR: [0.02, 0, 0],
  upperArmR: [-0.05, 0.12, -0.3],
  forearmR: [1.75, 0, 0],
  handR: [0, 0, 0],
  shoulderL: [0.14, 0.3, 0],
  wristL: [0.06, 1.4, 0.36],
  footL: [0.14, 0, 0.42],
  footTurnR: [0.05, -0.95, -0.05],
};

/** Over the top: hips turned, elbow at its highest, the forearm still folded behind it. */
export const HEAVY_OVER: Pose = {
  ...GUARD,
  hips: [0.0, 0.9, 0.05],
  hipsTurn: [0.08, -0.12, 0],
  torsoTurn: [0.14, 0.06, 0],
  neckTurn: [0.05, 0.05, 0],
  headTurn: [-0.05, 0, 0],
  shoulderR: [0.15, 0.05, 0],
  upperArmR: [0.62, 0.29, 0.12],
  forearmR: [1.5, -0.5, 0],
  shoulderL: [0.12, 0.1, 0],
  wristL: [0.14, 1.33, 0.44],
  footL: [0.14, 0, 0.42],
  footTurnR: [0.35, -0.65, 0.05],
};

/** Weight driven onto the front foot, chin behind the punching shoulder, arm level and nearly straight from it. */
export const HEAVY_REACH: Pose = {
  ...GUARD,
  hips: [0.03, 0.885, 0.18],
  hipsTurn: [0.2, 0.3, -0.06],
  torsoTurn: [0.3, 0.5, -0.12],
  neckTurn: [0.06, -0.3, 0.05],
  headTurn: [0, -0.36, 0.1],
  shoulderR: [0.15, 0.1, 0],
  upperArmR: [0.58, 0.24, 0],
  forearmR: [0.35, -1.0, 0],
  handR: [0, 0, 0],
  shoulderL: [0.1, -0.1, 0],
  wristL: [0.2, 1.24, 0.5],
  footL: [0.14, 0, 0.42],
  footTurnL: [0, -0.1, 0.1],
  footTurnR: [0.6, -0.35, 0.15],
};

export type Attack = 'light' | 'heavy';

export const ATTACKS: Record<Attack, Move> = {
  light: createMove(GUARD, 0.46, [
    { time: 0.05, pose: { hipsTurn: [0.02, -0.6, 0] } },
    { time: 0.17, pose: LIGHT_REACH },
  ]),
  heavy: createMove(GUARD, 1.15, [
    // The hand drops past his ribs with the elbow behind him while the front foot steps out.
    { time: 0.11, pose: { upperArmR: [0.7, -0.76, 0.2], footL: [0.13, 0.05, 0.345] } },
    { time: 0.23, pose: { footL: HEAVY_WINDUP.footL } },
    ...throughTheChain(0.215, 0.025, HEAVY_WINDUP),
    // Hips and trunk turn through in one go; only the arm is steered over the top.
    ...throughTheChain(0.35, 0.02, { shoulderR: HEAVY_OVER.shoulderR, upperArmR: HEAVY_OVER.upperArmR, forearmR: HEAVY_OVER.forearmR }),
    ...throughTheChain(0.485, 0.012, HEAVY_REACH),
    // Every joint makes one movement of the way back and they settle together. The forearm starts folding
    // before the upper arm leaves, so the elbow stays up and leads.
    { time: 0.57, pose: { upperArmR: HEAVY_REACH.upperArmR, footL: HEAVY_REACH.footL } },
    { time: 0.86, pose: { footL: [0.13, 0.03, 0.345] } },
    { time: 1.02, pose: { forearmR: GUARD.forearmR } },
  ]),
};
