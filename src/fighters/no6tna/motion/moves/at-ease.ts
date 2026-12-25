import { standingEasy, type Sway } from '../../../../character/motion/idle';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { DRAWING } from './hit';

/** His weight on the back leg, his free arm hanging, the joint held out to the side of him like nothing happened. */
export const AT_EASE: Pose = {
  ...GUARD,
  hips: [-0.02, 0.965, -0.05],
  hipsTurn: [-0.06, -0.5, -0.05],
  torsoTurn: [0.02, 0.05, 0.08],
  neckTurn: [0.02, 0.24, -0.04],
  headTurn: [-0.04, 0.16, -0.06],
  shoulderL: [-0.02, 0.02, 0],
  shoulderR: [-0.05, -0.05, 0],
  wristL: [0.3, 1.12, 0.32],
  elbowL: [0.5, -1, -0.5],
  upperArmR: [0.4, -1.2, 0.1],
  forearmR: [0.3, 0.6, 0],
  openR: [0.8, 0, 0],
  footTurnL: [0.02, -0.1, 0.12],
  footTurnR: [0.06, -0.74, 0],
  face: [0, 0.2, 0],
};

/** Seconds until he has been through all of it. */
const LASTS = 17;

/** His front foot drawn in, and both arms hanging of their own weight. */
export const EASIER: Pose = {
  ...AT_EASE, knees: [1, 0, 0], footL: [0.13, 0, 0.03],
  wristL: [0.31, 0.99, 0.17], elbowL: [0.6, -0.5, -1], knucklesL: [-0.08, -0.42, 0.9], backL: [0.95, -0.15, 0],
  upperArmR: [0.3, -1.36, 0.1], forearmR: [0.2, 0.6, 0], openR: [1, 0, 0],
};
const ON_FRONT_LEG: PartialPose = { hips: [0.065, 1.09, -0.01], hipsTurn: [-0.04, -0.46, 0.07], torsoTurn: [0.02, 0.03, -0.08], footTurnR: [0.14, -0.74, 0.08], footTurnL: [0, -0.1, 0] };
export const ON_BACK_LEG: PartialPose = { hips: [-0.06, 1.09, -0.16], hipsTurn: [-0.04, -0.5, -0.08], torsoTurn: [0.02, 0.05, 0.1], footTurnR: [0, -0.74, 0], footTurnL: [0.05, -0.1, 0.14] };
/** Out and away from his leg, to tap the ash off. */
const LOWERED: PartialPose = { wristL: [0.35, 1.04, 0.27], elbowL: [0.6, -0.8, -0.8], knucklesL: [-0.05, -0.2, 0.97] };
const PULL: PartialPose = { ...lipsOf(DRAWING), neckTurn: [0.08, 0.24, 0], headTurn: [0.04, 0.18, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0, 0.5, 0] };

function lipsOf({ wristL, elbowL, knucklesL, backL, shoulderL }: Pose): PartialPose {
  return { wristL, elbowL, knucklesL, backL, shoulderL };
}

/** What little of him keeps still: he breathes, and rocks in his knees to something only he hears. */
const breathes: Sway = (time) => {
  const [breath, late] = [Math.sin((2 * Math.PI * 5 * time) / LASTS), Math.sin((2 * Math.PI * 5 * time) / LASTS - 0.7)];
  const beat = Math.sin((2 * Math.PI * 14 * time) / LASTS);
  return {
    hips: [0, 0.004 * beat - 0.004, 0], torsoTurn: [0.012 * breath, 0, 0], headTurn: [0.03 * beat, 0, 0], neckTurn: [-0.01 * breath, 0, 0],
    shoulderL: [0.03 * breath, 0, 0], shoulderR: [0.03 * breath, 0, 0], upperArmR: [0.02 * late, 0.02 * late, 0], wristL: [0, 0.006 * late, 0],
  };
};

/** Nobody is fighting yet, and he is in no hurry: a look over the square, a pull, the ash tapped off, and his neck rolled loose. */
export const EASY: Sway = standingEasy(GUARD, EASIER, LASTS, [
  { time: 0, pose: { ...EASIER, ...ON_BACK_LEG } },
  { time: 1.4, pose: { ...EASIER, ...ON_FRONT_LEG } },
  // Over the square, and back to the other man.
  { time: 2.2, pose: { neckTurn: [0.02, 0.2, -0.04], headTurn: [-0.04, 0.12, -0.05] } },
  { time: 2.9, pose: { neckTurn: [0, -0.22, 0.03], headTurn: [-0.1, -0.36, 0.05] } },
  { time: 4.2, pose: { neckTurn: [-0.02, -0.28, 0.03], headTurn: [-0.13, -0.42, 0.04], ...ON_FRONT_LEG } },
  { time: 4.9, pose: EASIER },
  { time: 5.3, pose: ON_BACK_LEG },
  { time: 5.5, pose: { ...lipsOf(EASIER), stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: EASIER.face } },
  { time: 6.1, pose: PULL },
  { time: 7.1, pose: { ...PULL, shoulderL: [0.05, 0.02, 0], shoulderR: [0.03, -0.05, 0], face: [0.03, 0.7, 0] } },
  { time: 7.3, pose: { stickToLips: [0, 0, 0], mouth: [0, 0.2, 0], shoulderL: [0.04, 0.02, 0] } },
  { time: 7.9, pose: { ...lipsOf(EASIER), shoulderR: EASIER.shoulderR, neckTurn: [-0.1, 0.16, -0.04], headTurn: [-0.22, 0.02, -0.05], mouth: [0, 1, 1], face: [0, 0.4, 0] } },
  { time: 8.8, pose: { neckTurn: [-0.08, 0.16, -0.04], headTurn: [-0.18, 0, -0.05], mouth: [0, 0.9, 0.7] } },
  { time: 9.1, pose: { mouth: [0, 0, 0], face: EASIER.face, ...ON_BACK_LEG } },
  // The ash comes off in two taps.
  { time: 9.6, pose: { ...lipsOf(EASIER), neckTurn: [0.12, 0.26, -0.02], headTurn: [0.2, 0.3, -0.04], stickToLips: [0, 0, 0] } },
  { time: 10.1, pose: { ...LOWERED, stickToLips: [0, 0, 0] } },
  { time: 10.22, pose: { stickToLips: [0, 1, 0] } },
  { time: 10.32, pose: { stickToLips: [0, 0, 0], wristL: [0.35, 1.025, 0.27] } },
  { time: 10.5, pose: { stickToLips: [0, 0, 0] } },
  { time: 10.62, pose: { stickToLips: [0, 1, 0], neckTurn: [0.12, 0.26, -0.02], headTurn: [0.22, 0.3, -0.04] } },
  { time: 10.72, pose: { ...LOWERED, stickToLips: [0, 0, 0] } },
  { time: 11.3, pose: { ...lipsOf(EASIER), neckTurn: EASIER.neckTurn, headTurn: EASIER.headTurn, ...ON_BACK_LEG } },
  { time: 12.3, pose: ON_FRONT_LEG },
  // Round with his neck, and a shrug to shake out his shoulders.
  { time: 12.5, pose: { neckTurn: [0.12, 0.2, 0.2], headTurn: [0.08, 0.14, 0.2], shoulderL: [0.04, 0, 0], shoulderR: [-0.06, -0.05, 0], upperArmR: EASIER.upperArmR } },
  { time: 13.1, pose: { neckTurn: [0.24, 0.2, 0], headTurn: [0.2, 0.14, 0] } },
  { time: 13.7, pose: { neckTurn: [0.1, 0.22, -0.22], headTurn: [0.04, 0.14, -0.22], shoulderL: [-0.04, 0, 0], shoulderR: [0.02, -0.05, 0], upperArmR: EASIER.upperArmR } },
  { time: 14.4, pose: { neckTurn: EASIER.neckTurn, headTurn: EASIER.headTurn, shoulderL: [0.12, 0.05, 0], shoulderR: [0.14, 0.02, 0], upperArmR: [0.36, -1.28, 0.1] } },
  { time: 14.8, pose: { shoulderL: EASIER.shoulderL, shoulderR: EASIER.shoulderR, upperArmR: EASIER.upperArmR } },
  { time: 15.4, pose: { ...EASIER, ...ON_FRONT_LEG } },
], breathes);
