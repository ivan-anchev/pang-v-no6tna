import type { Pose } from '../rig/pose';
import { staggering } from './reel';
import { createMove, type Move } from './track';

/** How long it takes to break a hold and be back in his guard, in seconds: as long as he takes who is shoved off. */
export const SHOVE = 0.44;

/** Out of a hold: a short shove with both forearms, and a step back, `metres` in all. */
export function shoving(guard: Pose, metres: number): Move {
  const { hips: [x, y, z], wristL: [across, up, ahead], footL, footR } = guard;
  return createMove(guard, SHOVE, [
    { time: 0.05, pose: { hips: [x, y - 0.05, z - 0.02], torsoTurn: [0.2, -0.1, 0], wristL: [across, up - 0.03, ahead - 0.1], upperArmR: [0.9, -0.5, 0.5], forearmR: [1.9, 0.4, 0], openR: [0.7, 0, 0], face: [0.8, 0, 0] } },
    { time: 0.13, pose: { hips: [x, y - 0.03, z + 0.05], torsoTurn: [0.3, 0.05, 0], wristL: [across, up, ahead + 0.05], upperArmR: [1.35, -0.2, 0.4], forearmR: [1, 0.4, 0], openR: [1, 0, 0], face: [1.4, 0, 0] } },
    { time: 0.2, pose: { hips: [x, y - 0.03, z + 0.02 - metres * 0.3] } },
  ], -metres, staggering({ ...guard, footL, footR }, -metres, [{ foot: 'footR', from: 0.1, to: 0.24, share: 1, lift: 0.03 }, { foot: 'footL', from: 0.2, to: 0.36, share: 1, lift: 0.035 }]));
}
