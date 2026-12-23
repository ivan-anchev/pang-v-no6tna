import type { PartialPose, Pose } from '../rig/pose';
import { GUARD } from './guard';
import { createMove, throughTheChain, type Move } from './track';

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
  footL: [0.13, 0, 0.38],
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
  footL: [0.135, 0, 0.4],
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

/** The fist sinks a little past the reach before it comes back. */
const FOLLOW_THROUGH: PartialPose = {
  ...HEAVY_REACH,
  torsoTurn: [0.33, 0.56, -0.12],
  upperArmR: [0.62, 0.16, -0.1],
  forearmR: [0.42, -1.0, 0],
};

export type Attack = 'light' | 'heavy';

export const MOVES: Record<Attack, Move> = {
  light: createMove(GUARD, 0.46, [
    { time: 0.05, pose: { hipsTurn: [0.02, -0.6, 0] } },
    { time: 0.15, pose: LIGHT_REACH },
    { time: 0.19, pose: LIGHT_REACH },
  ]),
  heavy: createMove(GUARD, 1.45, [
    // The hand drops past his ribs with the elbow behind him.
    { time: 0.17, pose: { upperArmR: [0.2, -1.0, 0.2], forearmR: [1.9, 0.4, 0], footL: [0.125, 0.05, 0.33] } },
    { time: 0.3, pose: { footL: [0.13, 0, 0.38] } },
    ...throughTheChain(0.415, 0.025, HEAVY_WINDUP),
    ...throughTheChain(0.55, 0.02, HEAVY_OVER),
    ...throughTheChain(0.665, 0.014, HEAVY_REACH),
    ...throughTheChain(0.79, 0.01, FOLLOW_THROUGH),
    // The elbow leads the way back at shoulder height, out to his side, until the fist is by his shoulder.
    {
      time: 0.92,
      pose: {
        hips: [0.02, 0.9, 0.1],
        hipsTurn: [0.14, 0.02, -0.02],
        torsoTurn: [0.22, 0.25, -0.05],
        upperArmR: [0.5, 0.08, 0],
        forearmR: [1.6, -0.5, 0],
        footTurnR: [0.4, -0.5, 0.08],
        footL: [0.14, 0, 0.42],
      },
    },
    { time: 1.03, pose: { torsoTurn: [0.13, -0.02, 0], upperArmR: [0.4, -0.08, 0.3], forearmR: [1.92, 0, 0] } },
    { time: 1.15, pose: { upperArmR: [0.75, -0.42, 0.55] } },
    { time: 1.24, pose: { footL: [0.13, 0.03, 0.33] } },
    { time: 1.32, pose: { footL: [0.12, 0, 0.27] } },
  ]),
};
