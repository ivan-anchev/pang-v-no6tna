import { footsteps } from '../courses';
import { GUARD } from '../guard';
import { createMove } from '../track';
import { DRAWING, RELAXED } from './stances';

const AT_EASE = 0.62;
const AT_HIS_LIPS = 1.35;
const DRAWN = 2.4;
const LOWERED = 2.95;
const BLOWN_OUT = 3.85;
const BACK_TO_WORK = 4.02;

/** Steps out of his guard, takes a slow draw on the IQOS, lets it out with his chin up, and squares up again. */
export const SMOKE = createMove(GUARD, 4.7, [
  { time: 0.07, pose: { footTurnR: GUARD.footTurnR } },
  { time: 0.33, pose: { footTurnR: RELAXED.footTurnR, footTurnL: GUARD.footTurnL } },
  { time: 0.45, pose: { footTurnL: [0.08, -0.02, 0.03] } },
  { time: 0.58, pose: { footTurnL: RELAXED.footTurnL } },
  { time: AT_EASE, pose: { ...RELAXED, wristL: [0.265, 1.12, 0.32] } },

  // The hand comes up in front of his chest and turns the stick towards him; his chin meets it.
  { time: 0.78, pose: { ...RELAXED, wristL: [0.265, 1.12, 0.32] } },
  { time: AT_HIS_LIPS, pose: { ...DRAWING, torsoTurn: RELAXED.torsoTurn, shoulderR: RELAXED.shoulderR } },
  // A second's draw: his chest fills.
  { time: DRAWN - 0.08, pose: { ...DRAWING, torsoTurn: [-0.035, -0.08, 0], shoulderL: [0.05, 0.14, 0], shoulderR: [0.05, 0, 0], hips: [0.004, 0.988, -0.012] } },

  { time: LOWERED, pose: {
    ...RELAXED, wristL: [0.29, 1.1, 0.31], torsoTurn: [-0.04, -0.03, 0], headTurn: [-0.2, 0.05, 0.04], neckTurn: [0.0, 0.1, 0],
    hips: [-0.012, 0.986, -0.014], shoulderR: [0.04, 0, 0], mouth: [0, 1, 0],
  } },
  // Out it goes, up and away from whoever is watching him.
  { time: LOWERED + 0.12, pose: { mouth: [0, 1, 1] } },
  { time: BLOWN_OUT - 0.25, pose: { mouth: [0, 1, 0.75], headTurn: [-0.24, 0.06, 0.05], torsoTurn: [0.05, -0.05, 0] } },
  { time: BLOWN_OUT, pose: { mouth: [0, 0.2, 0] } },
  { time: BACK_TO_WORK, pose: { ...RELAXED, wristL: [0.28, 1.1, 0.31], footTurnL: RELAXED.footTurnL, footTurnR: RELAXED.footTurnR } },
  { time: 4.14, pose: { footTurnL: [-0.08, -0.05, 0.03] } },
  { time: 4.3, pose: { footTurnL: GUARD.footTurnL, footTurnR: RELAXED.footTurnR } },
], 0, {
  // Two small steps, one foot at a time: the back foot comes in under him and the front one draws back. Later they go out again.
  footR: footsteps(GUARD.footR, [{ from: 0.06, to: 0.34, at: RELAXED.footR, lift: 0.032 }, { from: 4.3, to: 4.58, at: GUARD.footR, lift: 0.026 }]),
  footL: footsteps(GUARD.footL, [{ from: 0.33, to: 0.59, at: RELAXED.footL, lift: 0.026 }, { from: BACK_TO_WORK, to: 4.29, at: GUARD.footL, lift: 0.032 }]),
});
