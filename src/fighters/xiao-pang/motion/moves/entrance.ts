import { createMove, startingAt, type Move } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { EASIER, ON_BACK_LEG } from './at-ease';
import { DRAWING } from './smoke';

/** Standing about as he is, he comes in from there. */
const STANDS: Pose = { ...EASIER, ...ON_BACK_LEG };
/** When he starts on it, in seconds: a move begins in his guard, and he isn't in that yet. */
const BEGINS = 0.4;

const { wristL, elbowL, knucklesL, backL, shoulderL } = DRAWING;
const AT_HIS_LIPS: PartialPose = { wristL, elbowL, knucklesL, backL, shoulderL, neckTurn: [0.12, 0.16, 0], headTurn: [0.06, 0.14, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0.1, 0.45, 0] };
const { wristL: hangs, elbowL: points, knucklesL: ahead, backL: up } = EASIER;
const HAND_DOWN: PartialPose = { wristL: hangs, elbowL: points, knucklesL: ahead, backL: up, stickToLips: [0, 0, 0] };

const at = (time: number) => BEGINS + time;

/** One drag, and his chin goes up at the other man with the smoke coming out under it: what do you want? Then his fists. */
export const ENTRANCE: Move = startingAt(createMove(GUARD, at(1.95), [
  { time: at(0), pose: { ...STANDS, stickToLips: [0, 0, 0] } },
  { time: at(0.32), pose: AT_HIS_LIPS },
  { time: at(0.66), pose: { ...AT_HIS_LIPS, torsoTurn: [-0.09, 0, 0], shoulderL: [0.07, 0, 0], shoulderR: [0.06, -0.04, 0], face: [0.15, 0.6, 0] } },
  { time: at(0.76), pose: { mouth: [0, 0.6, 0], stickToLips: [0, 0, 0] } },
  { time: at(0.9), pose: { neckTurn: [0.14, 0.12, 0], headTurn: [0.1, 0.1, 0.02], mouth: [0, 0.9, 0.2] } },
  // The chin.
  { time: at(1.04), pose: { ...HAND_DOWN, shoulderR: [0, 0, 0], neckTurn: [-0.12, 0.12, 0.03], headTurn: [-0.34, 0.1, 0.05], torsoTurn: [-0.05, 0.02, 0], mouth: [0, 1, 1], face: [-0.3, 0.2, 0] } },
  { time: at(1.22), pose: { ...HAND_DOWN, neckTurn: [-0.09, 0.12, 0.03], headTurn: [-0.26, 0.1, 0.04], mouth: [0, 0.9, 0.7], knees: [1, 0, 0], footL: EASIER.footL, hips: STANDS.hips, upperArmR: EASIER.upperArmR, forearmR: EASIER.forearmR, openR: [1, 0, 0] } },
  // And a grin, which stays while his fists come up.
  { time: at(1.4), pose: { mouth: [0, 0, 0], face: [0, 0.15, 0.75], footL: [0.13, 0.05, 0.19], hips: [0, 0.96, -0.04] } },
  { time: at(1.52), pose: { face: [0, 0.1, 0.75], footL: GUARD.footL, knees: [0, 0, 0], openR: [0, 0, 0], hips: [0.01, GUARD.hips[1] - 0.05, 0.01] } },
  { time: at(1.7), pose: { face: [0, 0.1, 0.75] } },
]), BEGINS);
