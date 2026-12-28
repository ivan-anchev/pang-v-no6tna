import { standingEasy, type Sway } from '../../../../character/motion/idle';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/** Up to his full height, both arms down, and a grin on him: there is nobody left to guard against. */
export const AT_EASE: Pose = {
  ...GUARD,
  hips: [0.01, 0.985, 0.01],
  hipsTurn: [-0.05, -0.62, 0.02],
  torsoTurn: [-0.02, 0.0, 0],
  neckTurn: [0.02, 0.12, 0],
  headTurn: [-0.06, 0.1, 0],
  shoulderL: [-0.02, 0, 0],
  shoulderR: [-0.04, 0, 0],
  wristL: [0.26, 1.1, 0.3],
  elbowL: [0.5, -1, -0.5],
  knucklesL: [-0.35, 0.3, 0.9],
  upperArmR: [0.55, -1.22, 0.2],
  forearmR: [0.35, 0.6, 0],
  openR: [0.7, 0, 0],
  face: [0, 0.1, 0.75],
};

/** Seconds until he has been through all of it. */
const LASTS = 19;

/** His front foot drawn in, and both arms hanging of their own weight. */
export const EASIER: Pose = {
  ...AT_EASE, knees: [1, 0, 0], footL: [0.15, 0, 0.07],
  wristL: [0.33, 1.0, 0.2], elbowL: [0.6, -0.6, -1], knucklesL: [-0.2, -0.2, 0.95],
  upperArmR: [0.36, -1.32, 0.2], forearmR: [0.24, 0.6, 0], openR: [1, 0, 0],
};
const ON_FRONT_LEG: PartialPose = { hips: [0.065, 1.03, 0.01], hipsTurn: [-0.04, -0.58, 0.05], torsoTurn: [-0.02, 0, -0.055], footTurnR: [0.14, -0.8, 0.05], footTurnL: [0, -0.2, 0.05] };
export const ON_BACK_LEG: PartialPose = { hips: [-0.055, 1.03, -0.11], hipsTurn: [-0.04, -0.63, -0.055], torsoTurn: [-0.02, 0, 0.06], footTurnR: [0, -0.8, 0], footTurnL: [0, -0.2, 0.1] };
/** All of him but what holds him up and what his fingers do. */
const ABOVE: PartialPose = (({ wristL, elbowL, knucklesL, backL, neckTurn, headTurn, face }) => ({ wristL, elbowL, knucklesL, backL, neckTurn, headTurn, face }))(EASIER);
/** Up where he can see it, to turn it over in his fingers. */
const LOOKED_AT: PartialPose = { wristL: [0.17, 1.2, 0.33], elbowL: [0.6, -1, -0.4], knucklesL: [-0.5, 0.45, 0.74], neckTurn: [0.14, 0.2, 0], headTurn: [0.24, 0.22, 0.02] };

/** He breathes from the belly, and it takes all of him along. */
const breathes: Sway = (time) => {
  const [breath, late] = [Math.sin((2 * Math.PI * 5 * time) / LASTS), Math.sin((2 * Math.PI * 5 * time) / LASTS - 0.8)];
  return {
    hips: [0, 0.003 * breath, 0], torsoTurn: [-0.02 * breath, 0, 0], neckTurn: [0.015 * breath, 0, 0], shoulderL: [0.045 * breath, 0, 0], shoulderR: [0.045 * breath, 0, 0],
    upperArmR: [0.012 * late, 0.025 * late, 0], forearmR: [0.02 * late, 0, 0], wristL: [0, 0.01 * late, 0.004 * late],
  };
};

/** He has all day. He turns the IQOS over in his fingers, looks out over the square, works the stiffness out of his shoulders, and turns it back. */
export const EASY: Sway = standingEasy(GUARD, EASIER, LASTS, [
  { time: 0, pose: { ...EASIER, ...ON_BACK_LEG } },
  { time: 0.9, pose: ABOVE },
  { time: 1.6, pose: { ...LOOKED_AT, stickToLips: [0, 0, 0] } },
  { time: 2.35, pose: { stickToLips: [0, 1, 0] } },
  { time: 3.1, pose: { ...LOOKED_AT, stickToLips: [0, 1, 0], ...ON_BACK_LEG } },
  // Out over the square, and back to the other man.
  { time: 4.1, pose: { ...ABOVE } },
  { time: 5.1, pose: { neckTurn: [0.02, -0.22, 0.02], headTurn: [-0.08, -0.3, 0.03], ...ON_FRONT_LEG } },
  { time: 7, pose: { neckTurn: [0, -0.28, 0.02], headTurn: [-0.11, -0.36, 0.02] } },
  { time: 8, pose: { ...ABOVE, ...ON_FRONT_LEG } },
  // His shoulders one after the other, up, back and down.
  { time: 8.7, pose: { shoulderL: EASIER.shoulderL, shoulderR: EASIER.shoulderR, upperArmR: EASIER.upperArmR, neckTurn: EASIER.neckTurn, headTurn: EASIER.headTurn } },
  { time: 9.3, pose: { shoulderR: [0.16, 0.06, 0], upperArmR: [0.42, -1.24, 0.2], neckTurn: [0.04, 0.12, 0.1], headTurn: [-0.02, 0.1, 0.08] } },
  { time: 9.9, pose: { shoulderR: [0.05, -0.16, 0], shoulderL: [0.12, 0.05, 0], upperArmR: [0.26, -1.26, 0.2], neckTurn: [0.02, 0.12, -0.06], headTurn: [-0.05, 0.1, -0.05] } },
  { time: 10.6, pose: { shoulderR: EASIER.shoulderR, shoulderL: [0.03, -0.12, 0], upperArmR: EASIER.upperArmR, neckTurn: [-0.04, 0.12, -0.1], headTurn: [-0.12, 0.1, -0.08] } },
  { time: 11.4, pose: { ...ABOVE, shoulderL: EASIER.shoulderL, shoulderR: EASIER.shoulderR, ...ON_FRONT_LEG } },
  { time: 12.8, pose: ON_BACK_LEG },
  { time: 13.6, pose: { ...ABOVE, stickToLips: [0, 1, 0] } },
  { time: 14.3, pose: { ...LOOKED_AT, stickToLips: [0, 1, 0] } },
  { time: 14.95, pose: { stickToLips: [0, 0, 0] } },
  { time: 15.6, pose: { ...LOOKED_AT, stickToLips: [0, 0, 0] } },
  { time: 16.5, pose: { ...ABOVE, ...ON_BACK_LEG } },
], breathes);
