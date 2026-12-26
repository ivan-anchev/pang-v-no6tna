import type { PartialPose, Pose } from '../../../../character/rig/pose';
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

/** His weight goes onto his front foot as he straightens up, so that his head stays where the other man can hit it. */
const OVER_FRONT_FOOT: PartialPose = { hips: [0, 0.952, 0.032] };
/** Deep in his lungs, with his shoulders up by his ears. */
const HELD: PartialPose = { ...OVER_FRONT_FOOT, torsoTurn: [0.1, -0.06, 0], shoulderL: [0.12, 0.02, 0], shoulderR: [0.12, -0.05, 0] };
/** His free fist up in front of his mouth, knuckles to the sky. */
const OVER_HIS_KNUCKLES: PartialPose = { upperArmR: [1.8, -0.47, 0.6], forearmR: [1.9, 1.38, 0], handR: [-0.03, 0.4, 0] };

/** When the joint is at his lips, his lungs are full, his hand is home and the smoke starts to leave him, and when the last of it has, in seconds. */
const [AT_HIS_LIPS, DRAWN, HAND_HOME, LETS_GO, BLOWN_OUT] = [0.17, 0.46, 0.68, 0.86, 1.4];

/** A quick deep pull that he holds for a beat. He blows it out over his knuckles, and up goes his chin. */
const PULL = { freeFrom: LETS_GO + 0.02, ...additionTo(GUARD, createMove(GUARD, 1.85, [
  { time: 0.05, pose: { wristL: [0.087, 1.409, 0.361], stickToLips: [0.08, 0, 0] } },
  { time: AT_HIS_LIPS, pose: { ...DRAWING, ...OVER_FRONT_FOOT, torsoTurn: [0.11, -0.06, 0] } },
  { time: DRAWN, pose: { ...DRAWING, ...HELD, headTurn: [0.02, 0.18, 0.03], face: [0.25, 0.7, 0] } },
  { time: DRAWN + 0.1, pose: { mouth: [0, 0, 0] } },
  { time: HAND_HOME, pose: { ...GUARD, ...HELD, headTurn: [-0.1, 0.26, 0.05], neckTurn: [0.02, 0.4, 0], face: [0.1, 0.6, 0.2] } },
  { time: LETS_GO - 0.06, pose: { ...OVER_HIS_KNUCKLES, ...HELD, headTurn: [-0.08, 0.22, 0.03], mouth: [0, 0.9, 0] } },
  { time: LETS_GO + 0.09, pose: { ...OVER_HIS_KNUCKLES, hips: GUARD.hips, torsoTurn: [0.2, -0.05, 0], shoulderL: [0.1, 0.1, 0], shoulderR: [0.05, 0.02, 0], headTurn: [-0.04, 0.2, 0.02], neckTurn: [0.12, 0.36, 0], mouth: [0, 1, 1], face: [0, 0.4, 0] } },
  { time: 1.18, pose: { ...OVER_HIS_KNUCKLES, torsoTurn: [0.24, -0.02, 0], headTurn: [-0.02, 0.08, 0], mouth: [0, 1, 0.8] } },
  { time: BLOWN_OUT, pose: { torsoTurn: [0.1, -0.16, 0.03], headTurn: [-0.32, 0.24, 0.1], neckTurn: [-0.02, 0.4, 0], mouth: [0, 0, 0], face: [-0.2, 0.35, 0.6] } },
  { time: 1.56, pose: { headTurn: [-0.32, 0.24, 0.1], face: [-0.2, 0.3, 0.6], upperArmR: GUARD.upperArmR, forearmR: GUARD.forearmR, handR: GUARD.handR } },
])) };

/** The joint meets his lips wherever his head is, so one pull does for every stance. */
export const HIT: Act = { standing: PULL, low: PULL, airborne: PULL };
