import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { additionTo, type Act } from '../../../../character/motion/act';
import { createMove } from '../../../../character/motion/track';

/** The IQOS up in front of his mouth, elbow hanging below it, chin a little raised to meet it. The right hand stays up, but slackens. */
export const DRAWING: Pose = {
  ...GUARD,
  hipsTurn: [-0.02, -0.34, 0],
  torsoTurn: [0.14, -0.04, 0],
  neckTurn: [0.08, 0.12, 0],
  headTurn: [-0.05, 0.14, 0.03],
  shoulderL: [-0.02, 0.0, 0],
  wristL: [0.14, 1.52, 0.27],
  elbowL: [0.75, -1, 0.1],
  knucklesL: [-0.42, 0.85, 0.32],
  backL: [0.9, 0.43, 0.03],
  upperArmR: [1.62, -0.84, 0.46],
  openR: [0.4, 0, 0],
  stickToLips: [1, 0, 0],
  mouth: [1, 0, 0],
  face: [0.1, 0.3, 0],
};

const AT_HIS_LIPS = 0.25;
const DRAWN = 0.5;
const BACK_IN_GUARD = 0.78;
const BLOWN_OUT = 1.36;
/** The smoke is on its way out of him. */
const LETS_GO = 0.7;

/** A short sharp draw on the IQOS between two punches: up, in, down, and he breathes it out from behind his guard. */
const DRAG = { freeFrom: LETS_GO, ...additionTo(GUARD, createMove(GUARD, 1.5, [
  // The hand is off before the rest of him.
  { time: 0.058, pose: { wristL: [0.079, 1.44, 0.338], stickToLips: [0.08, 0, 0] } },
  { time: AT_HIS_LIPS, pose: DRAWING },
  // His chest fills.
  { time: DRAWN, pose: { ...DRAWING, face: [0.22, 0.5, 0], torsoTurn: [0.06, -0.04, 0], shoulderL: [0.04, 0.0, 0], shoulderR: [0.07, -0.03, 0] } },
  { time: DRAWN + 0.16, pose: { mouth: [0, 1, 0] } },
  // The hand is home while he lifts his chin to blow.
  { time: BACK_IN_GUARD, pose: { ...GUARD, torsoTurn: [0.22, -0.18, 0.02], shoulderR: [0.05, -0.04, 0], headTurn: [-0.17, 0.3, 0.04], neckTurn: [0.03, 0.24, 0], mouth: [0, 1, 1], face: [0, 0.3, 0] } },
  { time: BLOWN_OUT - 0.2, pose: { mouth: [0, 1, 0.7], headTurn: [-0.15, 0.3, 0.03], torsoTurn: [0.28, -0.2, 0.02] } },
  { time: BLOWN_OUT, pose: { mouth: [0, 0.2, 0], face: [0, 0.1, 0] } },
])) };

/** The stick meets his lips wherever his head is, so one drag does for every stance. */
export const SMOKE: Act = { standing: DRAG, low: DRAG, airborne: DRAG };
