import type { Pose } from '../../../../character/rig/pose';
import { additionTo, type Act } from '../../../../character/motion/act';
import { createMove } from '../../../../character/motion/track';
import { GUARD } from '../guard';

/** The joint at his lips, elbow hanging under it, shoulders let go and his eyes half shut. */
export const DRAWING: Pose = {
  ...GUARD,
  hipsTurn: [-0.04, -0.4, 0],
  torsoTurn: [0.12, -0.06, 0],
  neckTurn: [0.06, 0.24, 0],
  headTurn: [-0.02, 0.18, 0.03],
  shoulderL: [-0.02, 0.02, 0],
  elbowL: [0.6, -1, 0.05],
  wristL: [0.12, 1.5, 0.27],
  upperArmR: [1.5, -0.92, 0.44],
  openR: [0.35, 0, 0],
  stickToLips: [1, 0, 0],
  mouth: [1, 0, 0],
  face: [0, 0.35, 0],
};

const AT_HIS_LIPS = 0.24;
const DRAWN = 0.52;
const BACK_IN_GUARD = 0.8;
const BLOWN_OUT = 1.5;
/** The smoke is on its way out of him. */
const LETS_GO = 0.72;

/** A quick pull: up, in, and his hand is home before he lets it all out over the other man's head. */
const PULL = { freeFrom: LETS_GO, ...additionTo(GUARD, createMove(GUARD, 1.65, [
  { time: 0.06, pose: { wristL: [0.083, 1.4, 0.37], stickToLips: [0.08, 0, 0] } },
  { time: AT_HIS_LIPS, pose: DRAWING },
  { time: DRAWN, pose: { ...DRAWING, face: [0.08, 0.6, 0], torsoTurn: [0.04, -0.06, 0], shoulderL: [0.05, 0.02, 0], shoulderR: [0.05, -0.05, 0] } },
  { time: DRAWN + 0.15, pose: { mouth: [0, 0.4, 0] } },
  { time: BACK_IN_GUARD, pose: { ...GUARD, torsoTurn: [0.15, -0.17, 0.02], shoulderR: [0.03, -0.06, 0], headTurn: [-0.16, 0.24, 0.03], neckTurn: [-0.02, 0.44, 0], mouth: [0, 1, 1], face: [0, 0.4, 0] } },
  { time: BLOWN_OUT - 0.25, pose: { mouth: [0, 1, 0.8], headTurn: [-0.14, 0.24, 0.02], torsoTurn: [0.21, -0.18, 0.02] } },
  { time: BLOWN_OUT, pose: { mouth: [0, 0.2, 0], face: [0, 0.12, 0] } },
])) };

/** The joint meets his lips wherever his head is, so one pull does for every stance. */
export const HIT: Act = { standing: PULL, low: PULL, airborne: PULL };
