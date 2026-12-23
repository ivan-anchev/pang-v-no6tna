import { GUARD } from '../guard';
import { createMove } from '../track';
import { DRAWING, RELAXED } from './stances';

const AT_EASE = 0.62;
const AT_HIS_LIPS = 1.35;
const DRAWN = 2.4;
const LOWERED = 2.95;
const BLOWN_OUT = 3.85;

/** Steps out of his guard, takes a slow draw on the IQOS, lets it out with his chin up, and squares up again. */
export const SMOKE = createMove(GUARD, 4.7, [
  // The back foot comes in under him and the front one draws back a little: two small steps, one at a time.
  { time: 0.08, pose: { footR: GUARD.footR, footTurnR: [0.3, -0.75, 0] } },
  { time: 0.2, pose: { footR: [-0.14, 0.03, -0.115], footTurnR: [0.3, -0.68, 0] } },
  { time: 0.33, pose: { footR: RELAXED.footR, footTurnR: RELAXED.footTurnR, footL: GUARD.footL, footTurnL: [-0.05, -0.15, 0.04] } },
  { time: 0.44, pose: { footL: [0.12, 0.025, 0.235], footTurnL: [0.12, -0.02, 0.03] } },
  { time: 0.56, pose: { footL: RELAXED.footL, footTurnL: RELAXED.footTurnL } },
  { time: AT_EASE, pose: { ...RELAXED, wristL: [0.26, 1.13, 0.32] } },

  // The hand comes up in front of his chest and turns the stick towards him; his chin meets it.
  { time: 0.8, pose: { ...RELAXED, wristL: [0.265, 1.14, 0.315] } },
  { time: 1.12, pose: { wristL: [0.2, 1.38, 0.36], knucklesL: [-0.42, 0.72, 0.55], backL: [0.9, 0.4, 0.16], stickToLips: [0.25, 0, 0], mouth: [0.15, 0, 0] } },
  { time: AT_HIS_LIPS, pose: { ...DRAWING, torsoTurn: RELAXED.torsoTurn, shoulderR: RELAXED.shoulderR } },
  // A second's draw: his chest fills.
  { time: DRAWN - 0.08, pose: { ...DRAWING, torsoTurn: [-0.035, -0.08, 0], shoulderL: [0.05, 0.14, 0], shoulderR: [0.05, 0, 0], hips: [0.004, 0.988, -0.012] } },

  { time: DRAWN + 0.2, pose: { wristL: [0.21, 1.36, 0.37], stickToLips: [0.15, 0, 0], mouth: [0.1, 0, 0], knucklesL: [-0.42, 0.68, 0.58], backL: [0.9, 0.38, 0.2] } },
  { time: LOWERED, pose: {
    ...RELAXED, wristL: [0.29, 1.1, 0.31], torsoTurn: [-0.04, -0.03, 0], headTurn: [-0.2, 0.05, 0.04], neckTurn: [0.0, 0.1, 0],
    hips: [-0.012, 0.986, -0.014], shoulderR: [0.04, 0, 0], mouth: [0, 1, 0],
  } },
  // Out it goes, up and away from whoever is watching him.
  { time: LOWERED + 0.12, pose: { mouth: [0, 1, 1] } },
  { time: BLOWN_OUT - 0.25, pose: { mouth: [0, 1, 0.75], headTurn: [-0.24, 0.06, 0.05], torsoTurn: [0.05, -0.05, 0] } },
  { time: BLOWN_OUT, pose: { ...RELAXED, wristL: [0.28, 1.1, 0.31], headTurn: [-0.1, 0.12, 0.03], mouth: [0, 0.2, 0] } },

  // Back to work: the front foot goes out again, then the back one.
  { time: 4.0, pose: { ...RELAXED, wristL: [0.25, 1.13, 0.33] } },
  { time: 4.13, pose: { footL: [0.12, 0.03, 0.235], footTurnL: [-0.08, -0.05, 0.03], footR: RELAXED.footR, footTurnR: [0.08, -0.65, 0] } },
  { time: 4.26, pose: { footL: GUARD.footL, footTurnL: GUARD.footTurnL, footR: RELAXED.footR } },
  { time: 4.4, pose: { footR: [-0.14, 0.022, -0.115], footTurnR: [0.32, -0.74, 0] } },
  { time: 4.54, pose: { footR: GUARD.footR } },
]);
