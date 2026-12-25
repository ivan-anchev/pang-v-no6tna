import type { Ending } from '../../../../character/motion/move-set';
import { createMove, stayingAt, type Move } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { AT_EASE } from './at-ease';
import { DRAWING } from './smoke';

const LONG_DRAG: Pose = { ...AT_EASE, ...lipsOf(DRAWING), neckTurn: [0.06, 0.16, 0], headTurn: [-0.02, 0.14, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0.1, 0.45, 0] };

function lipsOf({ wristL, elbowL, knucklesL, backL, shoulderL }: Pose): PartialPose {
  return { wristL, elbowL, knucklesL, backL, shoulderL };
}

/** He takes his time: guard down, one long drag, and he lets it go at the sky. */
const won: Move = stayingAt(createMove(GUARD, 5, [
  { time: 0.5, pose: AT_EASE },
  { time: 0.75, pose: AT_EASE },
  { time: 1.15, pose: LONG_DRAG },
  { time: 1.95, pose: { ...LONG_DRAG, torsoTurn: [-0.1, 0, 0], shoulderL: [0.07, 0, 0], shoulderR: [0.06, -0.04, 0], face: [0.2, 0.75, 0] } },
  { time: 2.15, pose: { mouth: [0, 0.5, 0], stickToLips: [0, 0, 0] } },
  { time: 2.5, pose: { ...AT_EASE, torsoTurn: [-0.08, 0, 0], neckTurn: [-0.14, 0.14, 0], headTurn: [-0.28, 0.1, 0], mouth: [0, 1, 1], face: [0, 0.6, 0] } },
  { time: 3.3, pose: { neckTurn: [-0.12, 0.14, 0], headTurn: [-0.24, 0.1, 0], mouth: [0, 0.9, 0.6], torsoTurn: [0.02, 0, 0] } },
  { time: 3.6, pose: { mouth: [0, 0, 0] } },
  { time: 3.9, pose: AT_EASE },
  { time: 4.2, pose: AT_EASE },
]), 4.2);

/** Beaten on the clock: he lets go of all of it at once, bends over and gets his breath back, his free hand on his knee. */
const SPENT: Pose = {
  ...GUARD,
  hips: [0, 0.89, -0.09],
  hipsTurn: [0.4, -0.45, 0],
  torsoTurn: [0.42, -0.08, 0],
  neckTurn: [0.26, 0.1, 0],
  headTurn: [0.24, 0.08, 0],
  shoulderL: [0.02, 0.1, 0],
  shoulderR: [0.12, 0.05, 0],
  wristL: [0.24, 0.93, 0.36],
  elbowL: [0.8, -0.7, -0.4],
  knucklesL: [-0.3, -0.2, 0.9],
  upperArmR: [1.25, -0.9, 0.2],
  forearmR: [0.35, 0.3, 0],
  openR: [0.6, 0, 0],
  mouth: [0, 0.4, 0],
  face: [0.3, 0.5, 0],
};
/** With every breath his back comes up and goes down again. */
const BREATHES_IN: PartialPose = { torsoTurn: [0.33, -0.08, 0], shoulderL: [0.08, 0.08, 0], shoulderR: [0.19, 0.03, 0], mouth: [0, 0.8, 0.2] };
const BREATHES_OUT: PartialPose = { torsoTurn: SPENT.torsoTurn, shoulderL: SPENT.shoulderL, shoulderR: SPENT.shoulderR, mouth: SPENT.mouth };
const lost: Move = stayingAt(createMove(GUARD, 6, [
  { time: 0.4, pose: { ...AT_EASE, headTurn: [-0.2, 0.1, 0], face: [0.5, 0.9, 0] } },
  { time: 1.1, pose: SPENT },
  { time: 1.65, pose: BREATHES_IN },
  { time: 2.2, pose: SPENT },
  { time: 2.75, pose: BREATHES_IN },
  // Up at the other man, over his glasses, and down again.
  { time: 3.3, pose: { ...BREATHES_OUT, neckTurn: [-0.05, 0.12, 0], headTurn: [-0.12, 0.1, 0] } },
  { time: 3.85, pose: { ...BREATHES_IN, neckTurn: [-0.05, 0.12, 0], headTurn: [-0.12, 0.1, 0] } },
  { time: 4.5, pose: SPENT },
  { time: 5.1, pose: BREATHES_IN },
  { time: 5.7, pose: SPENT },
]), 5.7);

export const ENDINGS: Record<Ending, Move> = { won, lost };
