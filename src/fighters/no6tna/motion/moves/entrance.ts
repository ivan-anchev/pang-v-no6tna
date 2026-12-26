import { createMove, startingAt, type Move } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { EASIER, ON_BACK_LEG } from './at-ease';

/** Standing about as he is, he comes in from there. */
const STANDS: Pose = { ...EASIER, ...ON_BACK_LEG };
/** When he starts on it, in seconds: a move begins in his guard, and he isn't in that yet. */
const BEGINS = 0.4;

/** His bare arm out to the side at the height of his shoulder, the fist by his ear, and all of it as big as it gets. */
const ARM_UP: PartialPose = { shoulderR: [0.02, -0.1, 0], upperArmR: [0.35, 0.02, 1.45], forearmR: [1.75, 0.9, 0], handR: [-0.35, 0, 0], openR: [0, 0, 0] };
const FLEXED: PartialPose = { ...ARM_UP, shoulderR: [0.08, -0.12, 0], upperArmR: [0.35, 0.1, 1.5], forearmR: [2.15, 1, 0], handR: [-0.55, 0, 0] };
/** He looks at it himself first. */
const LOOKS_AT_IT: PartialPose = { neckTurn: [0.04, -0.14, -0.04], headTurn: [0, -0.34, -0.05] };
const LOOKS_AT_HIM: PartialPose = { neckTurn: [0, 0.3, -0.03], headTurn: [-0.1, 0.24, -0.1] };

const at = (time: number) => BEGINS + time;

/** He rolls the shoulder of his bare arm loose, shows what he has got there once, and grins at the other man over it. */
export const ENTRANCE: Move = startingAt(createMove(GUARD, at(1.95), [
  { time: at(0), pose: STANDS },
  { time: at(0.16), pose: { shoulderR: [0.16, 0.12, 0], upperArmR: [0.36, -1.28, 0.1], neckTurn: [0.04, 0.2, 0.08], headTurn: [0, 0.14, 0.08] } },
  { time: at(0.32), pose: { shoulderR: [0.14, -0.16, 0], upperArmR: [0.2, -1.2, 0.2], torsoTurn: [-0.04, 0, 0.08] } },
  { time: at(0.44), pose: { shoulderR: [-0.05, -0.1, 0], upperArmR: [0.25, -1.05, 0.5], forearmR: [0.7, 0.7, 0], openR: [0.3, 0, 0] } },
  { time: at(0.72), pose: { ...ARM_UP, ...LOOKS_AT_IT, torsoTurn: [-0.05, -0.04, 0.04], face: [0.1, 0.1, 0] } },
  { time: at(0.9), pose: { ...FLEXED, ...LOOKS_AT_IT, torsoTurn: [-0.08, -0.06, 0.03], face: [0.35, 0.1, 0] } },
  { time: at(1.05), pose: { ...FLEXED, ...LOOKS_AT_HIM, face: [0, 0.1, 0.8] } },
  { time: at(1.22), pose: { ...FLEXED, ...LOOKS_AT_HIM, hips: STANDS.hips, footL: STANDS.footL, knees: [1, 0, 0], face: [0, 0.05, 0.9] } },
  { time: at(1.42), pose: { footL: [0.12, 0.05, 0.15], hips: [0, 1, -0.05] } },
  { time: at(1.54), pose: { footL: GUARD.footL, knees: [0, 0, 0], hips: [0, GUARD.hips[1] - 0.04, 0.01], face: [0, 0.1, 0.8] } },
]), BEGINS);
