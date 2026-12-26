import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { additionTo, type Act } from '../../../../character/motion/act';
import { createMove } from '../../../../character/motion/track';

/** The IQOS up in front of his mouth, elbow hanging below it, and his chin up over it: he is in no hurry. The right hand stays up, but slackens. */
export const DRAWING: Pose = {
  ...GUARD,
  hipsTurn: [-0.02, -0.34, 0],
  torsoTurn: [0.14, -0.04, 0],
  neckTurn: [0.06, 0.12, 0],
  headTurn: [-0.13, 0.14, 0.03],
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

/** His weight goes onto his front foot as he straightens up, so that his head stays where the other man can hit it. */
const OVER_FRONT_FOOT: PartialPose = { hips: [0, 0.95, 0.03] };
/** His chest and his belly are full of it: he is as tall and as wide as he gets, belly first. */
const FILLED: PartialPose = { hips: [0, 0.957, 0.06], hipsTurn: [-0.05, -0.34, 0], torsoTurn: [0.08, -0.04, 0], shoulderL: [0.13, -0.02, 0], shoulderR: [0.15, -0.06, 0] };

/** When the stick is at his lips, his lungs are full, his hand is home and the smoke starts to leave him, and when the last of it has, in seconds. */
const [AT_HIS_LIPS, DRAWN, HAND_HOME, LETS_GO, BLOWN_OUT] = [0.21, 0.66, 0.87, 0.88, 1.72];

/** One long calm pull on the IQOS that fills all of him. He lets it out slowly, rolls his shoulders, and shuts his fist in the middle of the cloud. */
const DRAG = { freeFrom: LETS_GO + 0.02, ...additionTo(GUARD, createMove(GUARD, 2.05, [
  // The hand is off before the rest of him.
  { time: 0.058, pose: { wristL: [0.079, 1.44, 0.338], stickToLips: [0.08, 0, 0] } },
  { time: AT_HIS_LIPS, pose: { ...DRAWING, ...OVER_FRONT_FOOT } },
  { time: DRAWN, pose: { ...DRAWING, ...FILLED, neckTurn: [0.04, 0.14, 0], headTurn: [-0.18, 0.15, 0.03], face: [0.05, 0.7, 0] } },
  { time: DRAWN + 0.12, pose: { mouth: [0, 0.2, 0] } },
  // He holds it for as long as the hand takes to get home.
  { time: HAND_HOME, pose: { ...GUARD, ...FILLED, headTurn: [-0.26, 0.24, 0.03], neckTurn: [0.02, 0.2, 0], openR: [0.7, 0, 0], mouth: [0, 0.9, 0], face: [0, 0.6, 0] } },
  { time: LETS_GO + 0.1, pose: { mouth: [0, 1, 0.8] } },
  // One shoulder after the other goes up, back and down.
  { time: 1.08, pose: { shoulderL: [0.2, -0.12, 0], shoulderR: [0.12, -0.12, 0], torsoTurn: [0.12, -0.02, 0.05], upperArmR: [1.8, -0.82, 0.82], forearmR: [1.74, 1.33, 0], handR: [-0.22, 0.4, 0], openR: [0.9, 0, 0], mouth: [0, 1, 1] } },
  { time: 1.26, pose: { shoulderL: [0.08, 0.02, 0], shoulderR: [0.2, -0.04, 0], torsoTurn: [0.14, -0.16, -0.08], headTurn: [-0.22, 0.24, 0.05], openR: [0.75, 0, 0] } },
  { time: 1.4, pose: { hips: [0, 0.945, -0.02], hipsTurn: [0.02, -0.46, 0], shoulderL: [0.14, 0.2, 0], shoulderR: [0.1, 0.12, 0], torsoTurn: [0.24, -0.1, -0.04], headTurn: [-0.2, 0.24, 0.03], upperArmR: [1.8, -0.37, 0.54], forearmR: [1.8, 1.4, 0], handR: [-0.06, 0.4, 0], openR: [0, 0, 0], mouth: [0, 1, 0.7], face: [0.5, 0.3, 0] } },
  { time: 1.52, pose: { upperArmR: [1.78, -0.42, 0.55], forearmR: [1.85, 1.35, 0], openR: [0, 0, 0] } },
  { time: BLOWN_OUT, pose: { mouth: [0, 0.2, 0], face: [0.1, 0, 0] } },
])) };

/** The stick meets his lips wherever his head is, so one drag does for every stance. */
export const SMOKE: Act = { standing: DRAG, low: DRAG, airborne: DRAG };
