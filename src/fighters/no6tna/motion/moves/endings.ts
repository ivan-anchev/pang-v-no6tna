import type { Ending } from '../../../../character/motion/move-set';
import { createMove, stayingAt, type Move } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { DRAWING } from './hit';

/** His weight on the back leg, his free arm hanging, the joint held out to the side of him like nothing happened. */
const AT_EASE: Pose = {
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

const LONG_HIT: Pose = { ...AT_EASE, ...lipsOf(DRAWING), neckTurn: [0.08, 0.24, 0], headTurn: [0.04, 0.18, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0, 0.6, 0] };

function lipsOf({ wristL, elbowL, knucklesL, backL, shoulderL }: Pose): PartialPose {
  return { wristL, elbowL, knucklesL, backL, shoulderL };
}

/** He is at it before the other has stopped rolling: a long hit, held in, and a cloud over his shoulder. */
const won: Move = stayingAt(createMove(GUARD, 5, [
  { time: 0.35, pose: { ...AT_EASE, hipsTurn: [0, -0.5, 0.04] } },
  { time: 0.8, pose: LONG_HIT },
  { time: 1.6, pose: { ...LONG_HIT, torsoTurn: [-0.08, 0.05, 0.06], shoulderL: [0.06, 0, 0], shoulderR: [0.04, -0.05, 0], face: [0.05, 0.8, 0] } },
  { time: 1.78, pose: { mouth: [0, 0.2, 0], stickToLips: [0, 0, 0] } },
  { time: 2.2, pose: { ...AT_EASE, torsoTurn: [-0.1, 0.05, 0.08], headTurn: [-0.12, 0.2, -0.04], face: [0.1, 0.7, 0] } },
  { time: 2.45, pose: { neckTurn: [-0.16, 0.3, -0.04], headTurn: [-0.3, 0.24, -0.05], mouth: [0, 1, 1], face: [0, 0.5, 0] } },
  { time: 3.3, pose: { neckTurn: [-0.14, 0.3, -0.04], headTurn: [-0.26, 0.24, -0.05], mouth: [0, 0.9, 0.7], torsoTurn: [0.04, 0.05, 0.08] } },
  { time: 3.6, pose: { mouth: [0, 0, 0] } },
  { time: 3.9, pose: AT_EASE },
  { time: 4.2, pose: AT_EASE },
]), 4.2);

/** Beaten on the clock: his head drops back, he looks at the sky for a moment, and then at his shoes. */
const SPENT: Pose = {
  ...AT_EASE,
  hips: [-0.02, 0.95, -0.05],
  torsoTurn: [0.24, 0.02, 0.06],
  neckTurn: [0.24, 0.14, 0],
  headTurn: [0.3, 0.08, -0.04],
  shoulderR: [-0.1, 0.1, 0],
  shoulderL: [-0.06, 0.1, 0],
  wristL: [0.28, 1.02, 0.34],
  upperArmR: [0.7, -1.25, 0.1],
  forearmR: [0.25, 0.5, 0],
  mouth: [0, 0.2, 0],
  face: [0.1, 0.6, 0],
};
const lost: Move = stayingAt(createMove(GUARD, 4, [
  { time: 0.45, pose: { ...AT_EASE, neckTurn: [-0.12, 0.2, 0], headTurn: [-0.4, 0.14, -0.04], face: [0.6, 1, 0], mouth: [0, 0.5, 0.3] } },
  { time: 0.9, pose: { headTurn: [-0.36, 0.14, -0.04], neckTurn: [-0.12, 0.2, 0], mouth: [0, 0.7, 0.4] } },
  { time: 1.7, pose: SPENT },
  { time: 2.2, pose: { headTurn: [0.28, 0.24, -0.04] } },
  { time: 2.6, pose: { headTurn: [0.28, -0.04, -0.04] } },
  { time: 3, pose: SPENT },
  { time: 3.3, pose: SPENT },
]), 3.3);

export const ENDINGS: Record<Ending, Move> = { won, lost };
