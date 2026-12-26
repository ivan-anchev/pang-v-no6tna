import type { Ending } from '../../../../character/motion/move-set';
import { createMove, stayingAt, type Move } from '../../../../character/motion/track';
import type { PartialPose, Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { AT_EASE, EASIER, ON_BACK_LEG } from './at-ease';
import { DRAWING } from './hit';

/** At ease side-on to who watches, as he is in a fight: all he does then is meant for the other man. */
const SIDE_ON: Pose = { ...AT_EASE, hipsTurn: [-0.06, -0.28, -0.05], torsoTurn: [0.02, 0, 0.08], neckTurn: [0.02, 0.1, -0.04], headTurn: [-0.04, 0.06, -0.06] };
/** The joint up before him in his fingers, clear of his chest. */
const HELD_UP: PartialPose = { wristL: [0.18, 1.41, 0.4], elbowL: [0.5, -1, -0.3] };

const LONG_HIT: Pose = { ...SIDE_ON, ...lipsOf(DRAWING), neckTurn: [0.08, 0.1, 0], headTurn: [0.04, 0.08, 0.03], stickToLips: [1, 0, 0], mouth: [1, 0, 0], face: [0, 0.6, 0] };

function lipsOf({ wristL, elbowL, knucklesL, backL, shoulderL }: Pose): PartialPose {
  return { wristL, elbowL, knucklesL, backL, shoulderL };
}

/** He is at it before the other has stopped rolling: a long hit, held in, and a cloud over his shoulder. */
const won: Move = stayingAt(createMove(GUARD, 5, [
  { time: 0.35, pose: { ...SIDE_ON, hipsTurn: [0, -0.28, 0.04] } },
  { time: 0.8, pose: LONG_HIT },
  { time: 1.6, pose: { ...LONG_HIT, torsoTurn: [-0.08, 0, 0.06], shoulderL: [0.06, 0, 0], shoulderR: [0.04, -0.05, 0], face: [0.05, 0.8, 0] } },
  { time: 1.78, pose: { mouth: [0, 0.2, 0], stickToLips: [0, 0, 0] } },
  { time: 2.2, pose: { ...SIDE_ON, ...HELD_UP, torsoTurn: [-0.1, 0, 0.08], headTurn: [-0.12, 0.08, -0.04], face: [0.1, 0.7, 0] } },
  { time: 2.45, pose: { neckTurn: [-0.16, 0.12, -0.04], headTurn: [-0.3, 0.1, -0.05], mouth: [0, 1, 1], face: [0, 0.5, 0] } },
  { time: 3.3, pose: { neckTurn: [-0.14, 0.12, -0.04], headTurn: [-0.26, 0.1, -0.05], mouth: [0, 0.9, 0.7], torsoTurn: [0.04, 0, 0.08] } },
  { time: 3.6, pose: { mouth: [0, 0, 0] } },
  { time: 3.9, pose: { ...SIDE_ON, ...HELD_UP } },
  { time: 4.2, pose: { ...SIDE_ON, ...HELD_UP } },
]), 4.2);

/** His free hand holds his side, where he has a stitch, as he leans back and as he bends over it. */
const HOLDS_HIS_SIDE: PartialPose = { upperArmR: [-0.025, -0.83, -0.92], forearmR: [1.93, -0.29, 0], handR: [-0.28, 0, 0], openR: [0.6, 0, 0] };
const BENT_OVER_IT: PartialPose = { upperArmR: [0.07, -0.76, -0.84], forearmR: [1.98, 0.06, 0], handR: [-0.11, 0, 0] };

/** Spent: all his weight on his back leg, his chest working, and his face to the sky for air or his chin on his chest. */
const SPENT: Pose = { ...EASIER, ...ON_BACK_LEG, ...HOLDS_HIS_SIDE, hipsTurn: [-0.04, -0.28, -0.08], face: [0.1, 0.6, 0] };
const FOR_AIR: PartialPose = { torsoTurn: [-0.14, 0.02, 0.12], neckTurn: [-0.16, 0.06, -0.02], headTurn: [-0.42, 0.02, -0.05], shoulderL: [0.1, -0.03, 0], shoulderR: [0.12, -0.03, 0], mouth: [0, 0.3, 0], face: [0.35, 0.95, 0] };
const LETS_IT_OUT: PartialPose = { torsoTurn: [0.24, 0, 0.1], neckTurn: [0.2, 0.06, 0], headTurn: [0.24, 0.04, -0.04], shoulderL: [-0.05, 0.06, 0], shoulderR: [-0.04, 0.04, 0], ...BENT_OVER_IT, mouth: [0, 0.9, 0.2], face: [0.1, 0.7, 0] };

/** Out of breath as the clock runs out: he straightens up, holds his side and gasps at the sky, and shakes his head at how it went. */
const lost: Move = stayingAt(createMove(GUARD, 6, [
  { time: 0.3, pose: { footL: [0.12, 0.05, 0.13], knees: [0.5, 0, 0], headTurn: [0.12, 0.2, -0.02], mouth: [0, 0.7, 0.2] } },
  { time: 0.6, pose: { ...SPENT, upperArmR: [0.2, -1.1, -0.4], forearmR: [1.5, 0, 0], headTurn: [0, 0.16, -0.04], mouth: [0, 0.4, 0] } },
  { time: 1, pose: { ...SPENT, ...FOR_AIR } },
  { time: 1.2, pose: { ...SPENT, ...FOR_AIR } },
  { time: 1.75, pose: { ...SPENT, ...LETS_IT_OUT } },
  { time: 2.3, pose: { ...SPENT, ...FOR_AIR, headTurn: [-0.3, -0.02, -0.04] } },
  { time: 2.85, pose: { ...SPENT, ...LETS_IT_OUT } },
  { time: 3.15, pose: { ...SPENT, ...LETS_IT_OUT, headTurn: [0.26, 0.2, -0.04], mouth: [0, 0.3, 0] } },
  { time: 3.5, pose: { ...SPENT, ...LETS_IT_OUT, headTurn: [0.26, -0.08, -0.02], shoulderL: [0.03, 0.06, 0], shoulderR: [0.04, 0.04, 0], mouth: [0, 0, 0] } },
  { time: 3.85, pose: { ...SPENT, ...LETS_IT_OUT, headTurn: [0.24, 0.18, -0.04], mouth: [0, 0.5, 0] } },
  { time: 4.4, pose: { ...SPENT, ...FOR_AIR, headTurn: [-0.2, 0.1, -0.04], face: [0.2, 0.6, 0] } },
  { time: 5, pose: { ...SPENT, ...LETS_IT_OUT, headTurn: [0.1, 0.12, -0.04] } },
  { time: 5.5, pose: { ...SPENT, neckTurn: [0.1, 0.08, 0], headTurn: [0.06, 0.06, -0.04] } },
]), 5.5);

/** He had him: he walks it off on the spot, blowing hard, his free arm shaken out from the shoulder and his neck rolled loose for another go. */
const BLOWS: PartialPose = { torsoTurn: [0.1, 0, 0.05], neckTurn: [0.1, 0.1, 0], headTurn: [0.02, 0.06, -0.04], shoulderL: [-0.03, 0.03, 0], shoulderR: [-0.03, 0.02, 0], mouth: [0, 0.6, 0.6], face: [0, 0.4, 0] };
const BREATHES: PartialPose = { torsoTurn: [-0.07, 0, 0.07], neckTurn: [0, 0.1, -0.02], headTurn: [-0.12, 0.06, -0.05], shoulderL: [0.09, -0.02, 0], shoulderR: [0.1, -0.04, 0], mouth: [0, 0.5, 0], face: [0.1, 0.6, 0] };
const ON_FRONT_FOOT: PartialPose = { hips: [0.05, 0.965, 0.04], hipsTurn: [-0.02, -0.24, 0.05] };
const ON_BACK_FOOT: PartialPose = { hips: [-0.05, 0.965, -0.09], hipsTurn: [-0.02, -0.32, -0.05] };
const drawn: Move = stayingAt(createMove(GUARD, 5.4, [
  { time: 0.4, pose: { ...SIDE_ON, ...ON_BACK_FOOT, ...BREATHES } },
  { time: 0.85, pose: { ...SIDE_ON, ...ON_BACK_FOOT, ...BLOWS } },
  { time: 1.3, pose: { ...SIDE_ON, ...ON_FRONT_FOOT, ...BREATHES } },
  // The arm hangs, and he shakes it from the shoulder down.
  { time: 1.65, pose: { ...SIDE_ON, ...ON_FRONT_FOOT, ...BLOWS, upperArmR: [0.5, -1.05, 0.1], forearmR: [0.5, 0.7, 0] } },
  { time: 1.8, pose: { shoulderR: [0.06, 0.06, 0], upperArmR: [0.62, -1.12, 0.6], forearmR: [0.25, 0.1, 0], handR: [0.4, 0, 0], openR: [1, 0, 0] } },
  { time: 1.95, pose: { shoulderR: [-0.04, 0, 0], upperArmR: [0.42, -1.02, -0.1], forearmR: [0.5, 0.9, 0], handR: [-0.4, 0, 0] } },
  { time: 2.1, pose: { shoulderR: [0.05, 0.05, 0], upperArmR: [0.6, -1.12, 0.55], forearmR: [0.25, 0.1, 0], handR: [0.35, 0, 0] } },
  { time: 2.3, pose: { ...SIDE_ON, ...ON_BACK_FOOT, ...BREATHES } },
  // Round with his neck.
  { time: 2.75, pose: { ...SIDE_ON, ...ON_BACK_FOOT, neckTurn: [0.12, 0.08, 0.2], headTurn: [0.08, 0.04, 0.2], shoulderR: [0.05, 0, 0] } },
  { time: 3.1, pose: { neckTurn: [0.24, 0.08, 0], headTurn: [0.18, 0.04, 0], mouth: [0, 0.3, 0.3] } },
  { time: 3.45, pose: { ...SIDE_ON, ...ON_FRONT_FOOT, neckTurn: [0.1, 0.1, -0.2], headTurn: [0.04, 0.04, -0.2] } },
  { time: 4, pose: { ...SIDE_ON, ...ON_FRONT_FOOT, ...BREATHES } },
  { time: 4.5, pose: { ...SIDE_ON, ...ON_BACK_FOOT, ...BLOWS, mouth: [0, 0.3, 0.2] } },
  { time: 5, pose: SIDE_ON },
]), 5);

export const ENDINGS: Record<Ending, Move> = { won, lost, drawn };
