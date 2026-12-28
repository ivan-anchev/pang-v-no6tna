import type { Pose } from '../../../../character/rig/pose';
import type { Vec3 } from '../../../../geometry/sdf';
import { ThrownLeg, guardOnChest, type LegKey } from '../../../../character/motion/thrown-leg';
import { courseThrough, createMove } from '../../../../character/motion/track';
import { GUARD } from '../guard';

/*
 * What his high kick looks like when the other man is right up against him, and the leg has no room to open: the same leg comes up as a knee
 * into that one's belly. It takes the steps of the kick and is home when that is, and it is there sooner, as the shin of the kick is then.
 */

/** His leg on its way: past the other one with the heel behind it, up in front of him with the shin hanging from the knee, and straight down again. */
const UP_AND_DOWN = new ThrownLeg([
  { time: 0.09, share: 0, ankle: [-0.03, -0.77, -0.26], turn: [0.6, -0.5, 0] },
  { time: 0.17, share: 0.9, ankle: [-0.04, -0.54, -0.15], turn: [0.9, -0.2, 0] },
  { time: 0.235, share: 1, ankle: [-0.02, -0.44, 0.09], turn: [1.05, 0, 0] },
  { time: 0.3, share: 1, ankle: [0, -0.34, 0.25], turn: [1.1, 0.08, 0] },
  { time: 0.4, share: 1, ankle: [0, -0.29, 0.33], turn: [1.1, 0.08, 0] },
  { time: 0.45, share: 1, ankle: [0, -0.3, 0.33], turn: [1.1, 0.06, 0] },
  { time: 0.55, share: 1, ankle: [-0.01, -0.46, 0.22], turn: [0.8, 0, 0] },
  { time: 0.65, share: 0.75, ankle: [-0.03, -0.76, 0], turn: [0.5, -0.2, 0] },
  { time: 0.72, share: 0, ankle: [-0.05, -0.84, -0.16], turn: [0.3, -0.6, 0] },
] satisfies readonly LegKey[]);

/** The hand with the joint goes up out of the way of his own knee. */
const LIFTED = courseThrough([[0.1, [0, 0, 0]], [0.28, [-0.03, 0.06, -0.03]], [0.5, [-0.03, 0.06, -0.03]], [0.72, [0, 0, 0]]]);

/** Him doing that in `lasts` seconds, `distance` metres further on by the end, on the feet that `steps` has. */
export function kneeing(lasts: number, distance: number, steps: Record<'footL' | 'footR', (time: number) => Vec3>): (time: number) => Pose {
  const { hips: [x, height, z] } = GUARD;
  const hipsAt = (share: number, up: number, ahead = 0): Vec3 => [x, height + up, z + ahead + share * distance];
  const trunk = createMove(GUARD, lasts, [
    { time: 0.07, pose: { hips: hipsAt(0.12, -0.035, 0.02), torsoTurn: [0.14, -0.2, 0.02] } },
    { time: 0.17, pose: { hips: hipsAt(0.55, -0.02, 0.09), hipsTurn: [0.02, -0.25, 0], torsoTurn: [0.2, -0.1, 0], upperArmR: [1.1, -0.9, 0.6], forearmR: [1.5, 0.6, 0] } },
    { time: 0.3, pose: { hips: hipsAt(1, 0.07, 0.21), hipsTurn: [-0.2, 0.3, 0], torsoTurn: [0.16, 0, -0.03], neckTurn: [0.08, -0.12, 0], headTurn: [-0.06, -0.12, 0], footTurnL: [0.2, 0.35, 0], upperArmR: [-0.2, -1.1, 0.1], forearmR: [0.7, 0.3, 0], face: [1, 0.1, 0] } },
    { time: 0.4, pose: { hips: hipsAt(1, 0.07, 0.22), hipsTurn: [-0.24, 0.34, 0], torsoTurn: [0.14, 0.02, -0.03] } },
    { time: 0.45, pose: { hips: hipsAt(1, 0.055, 0.22), hipsTurn: [-0.2, 0.3, 0], torsoTurn: [0.16, 0.02, -0.03], footTurnL: [0.2, 0.35, 0], upperArmR: [0, -1.05, 0.15], forearmR: [0.9, 0.35, 0], face: [0.8, 0, 0] } },
    { time: 0.58, pose: { hips: hipsAt(1, -0.02, 0.13), hipsTurn: [0, -0.1, 0], torsoTurn: [0.24, -0.08, -0.04], neckTurn: [0.1, 0.15, 0], headTurn: [-0.16, 0.06, 0] } },
    { time: 0.72, pose: { hips: hipsAt(1, -0.045), footTurnL: [0.12, -0.05, 0.06], face: [0.2, 0, 0] } },
  ], distance, steps);
  return (time) => UP_AND_DOWN.throwIn(guardOnChest(trunk.sample(time), GUARD, LIFTED(time)), time);
}
