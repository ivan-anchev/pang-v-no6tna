import type { Pose } from '../rig/pose';
import { GUARD } from './guard';
import { createMove, type Move } from './track';

/** Straight right at full stretch: hips and shoulders square up, left hand stays home. */
export const LIGHT_REACH: Pose = {
  ...GUARD,
  hips: [0.01, 0.94, 0.03],
  hipsTurn: [0.05, -0.12, 0],
  torsoTurn: [0.16, 0.38, 0],
  neckTurn: [0.06, -0.12, 0],
  headTurn: [-0.05, -0.12, 0],
  shoulderR: [0.1, 0.5, 0],
  shoulderL: [0.06, -0.05, 0],
  wristR: [0.0, 1.435, 0.72],
  elbowR: [-0.7, -0.9, 0],
  knucklesR: [0.04, 0.02, 1],
  backR: [-0.35, 0.95, 0],
  wristL: [0.15, 1.32, 0.34],
  footTurnR: [0.45, -0.5, 0.1],
};

/** Coiled over the back leg: right arm swung out and back with the elbow high, left hand up in guard. */
export const HEAVY_WINDUP: Pose = {
  ...GUARD,
  hips: [-0.03, 0.9, -0.07],
  hipsTurn: [-0.03, -0.85, 0.02],
  torsoTurn: [-0.05, -0.42, 0.12],
  neckTurn: [0.1, 0.5, -0.04],
  headTurn: [-0.05, 0.48, 0],
  shoulderR: [0.3, -0.25, 0],
  shoulderL: [0.14, 0.3, 0],
  wristR: [-0.42, 1.36, -0.42],
  elbowR: [-0.45, 0.75, -0.6],
  knucklesR: [-0.45, -0.55, -0.5],
  backR: [-0.5, 0.8, -0.3],
  wristL: [0.06, 1.4, 0.36],
  footL: [0.13, 0, 0.38],
  footTurnR: [0.05, -0.95, -0.05],
};

/** Weight driven onto the front foot, head tucked behind the punching shoulder, arm at full reach. */
export const HEAVY_REACH: Pose = {
  ...GUARD,
  hips: [0.04, 0.865, 0.17],
  hipsTurn: [0.22, 0.35, 0],
  torsoTurn: [0.62, 0.62, 0.05],
  neckTurn: [-0.08, -0.32, 0],
  headTurn: [-0.12, -0.38, 0.1],
  shoulderR: [0.2, 0.62, 0],
  shoulderL: [0.1, -0.1, 0],
  wristR: [0.05, 1.3, 1.08],
  elbowR: [-0.95, 0.3, 0.1],
  knucklesR: [0.12, -0.25, 1],
  backR: [-0.35, 0.9, 0.3],
  wristL: [0.26, 1.02, 0.6],
  elbowL: [0.6, -1, -0.2],
  footL: [0.14, 0, 0.42],
  footTurnL: [0, -0.1, 0.1],
  footTurnR: [0.6, -0.35, 0.15],
};

export type Attack = 'light' | 'heavy';

export const MOVES: Record<Attack, Move> = {
  light: createMove(GUARD, 0.46, [
    { time: 0.05, pose: { hipsTurn: [0.02, -0.6, 0], wristR: [-0.13, 1.37, 0.18] } },
    { time: 0.15, pose: LIGHT_REACH },
    { time: 0.19, pose: LIGHT_REACH },
  ]),
  heavy: createMove(GUARD, 1.45, [
    { time: 0.16, pose: { wristR: [-0.27, 1.2, 0.02], elbowR: [-0.8, -0.35, -0.5], footL: [0.125, 0.05, 0.33] } },
    { time: 0.3, pose: { footL: [0.13, 0, 0.38] } },
    { time: 0.42, pose: HEAVY_WINDUP },
    { time: 0.5, pose: HEAVY_WINDUP },
    {
      // Over the top: elbow leads above the shoulder while the hips have already turned.
      time: 0.63,
      pose: {
        hips: [0.0, 0.9, 0.06],
        hipsTurn: [0.06, -0.1, 0.02],
        torsoTurn: [0.22, 0.12, 0.12],
        neckTurn: [0.08, 0.02, 0],
        shoulderR: [0.5, 0.2, 0],
        wristR: [-0.16, 1.6, 0.38],
        elbowR: [-0.8, 0.75, -0.1],
        knucklesR: [0.25, -0.15, 1],
        backR: [-0.5, 0.85, 0.1],
        wristL: [0.2, 1.24, 0.46],
      },
    },
    { time: 0.74, pose: HEAVY_REACH },
    { time: 0.86, pose: { ...HEAVY_REACH, wristR: [0.1, 1.22, 1.03], torsoTurn: [0.66, 0.7, 0.05] } },
    {
      time: 1.08,
      pose: {
        hips: [0.02, 0.9, 0.08],
        hipsTurn: [0.1, -0.1, 0],
        torsoTurn: [0.3, 0.15, 0.03],
        wristR: [-0.16, 1.38, 0.5],
        wristL: [0.16, 1.2, 0.5],
        elbowR: [-1, -0.05, 0],
        knucklesR: [0.4, 0.2, 0.9],
        footTurnR: [0.35, -0.55, 0.05],
        footL: [0.14, 0, 0.42],
      },
    },
    { time: 1.24, pose: { footL: [0.13, 0.03, 0.33] } },
    { time: 1.32, pose: { footL: [0.12, 0, 0.27] } },
  ]),
};
