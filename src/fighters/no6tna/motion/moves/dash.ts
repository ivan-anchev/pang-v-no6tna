import { createDash } from '../../../../character/motion/dash';
import { DASH } from '../timing';
import { GUARD } from '../guard';

/** A skip off the balls of both feet: for a moment he is in the air, his shoulders loose, and he lands where he can hit. */
export const DASH_FORWARD = createDash(GUARD, {
  ...DASH.forward,
  weight: [[0.035, 0.07, -0.05], [0.1, 0.38, 0.005], [0.18, 0.77, -0.03], [0.24, 0.95, -0.03]],
  feet: { footL: { from: 0.008, to: 0.17, lift: 0.1 }, footR: { from: 0.055, to: 0.245, lift: 0.09 } },
  turns: [
    [0.035, { footTurnL: [0.2, 0, 0], footTurnR: [0.35, 0, 0], torsoTurn: [0.06, 0.04, 0] }],
    [0.1, { footTurnL: [0.3, 0, 0], footTurnR: [0.7, 0, 0], hipsTurn: [0.06, -0.12, 0.05], torsoTurn: [0.07, 0.13, -0.05], headTurn: [-0.1, -0.02, 0.03], shoulderL: [0.07, 0.03, 0], upperArmR: [-0.12, 0.08, 0], forearmR: [-0.14, 0, 0] }],
    [0.18, { footTurnL: [0.03, 0, 0], footTurnR: [0.4, 0, 0], hipsTurn: [0.08, 0.06, -0.03], torsoTurn: [0.08, -0.06, 0.04], headTurn: [-0.11, 0, 0], shoulderL: [-0.03, 0, 0], shoulderR: [0.05, 0, 0] }],
    [0.25, { footTurnR: [0.08, 0, 0], upperArmR: [0.05, -0.04, 0], forearmR: [0.08, 0, 0] }],
  ],
});

/** One light hop away, both feet nearly together under him, his eyes on the other man. */
export const DASH_BACK = createDash(GUARD, {
  ...DASH.back,
  weight: [[0.035, 0.05, -0.05], [0.11, 0.42, 0.01], [0.2, 0.84, -0.03], [0.28, 0.98, -0.035]],
  feet: { footR: { from: 0.01, to: 0.185, lift: 0.09 }, footL: { from: 0.045, to: 0.25, lift: 0.1 } },
  turns: [
    [0.04, { footTurnL: [0.35, 0, 0], footTurnR: [0.2, 0, 0], torsoTurn: [-0.06, -0.03, 0] }],
    [0.11, { footTurnL: [0.65, 0, 0], footTurnR: [0.35, 0, 0], hipsTurn: [-0.05, 0.1, -0.04], torsoTurn: [-0.1, -0.1, 0.05], headTurn: [0.08, 0.02, -0.02], shoulderR: [0.06, 0.05, 0], upperArmR: [-0.14, 0.06, 0], forearmR: [-0.12, 0, 0] }],
    [0.2, { footTurnR: [0.02, 0, 0], footTurnL: [0.3, 0, 0], hipsTurn: [0.05, -0.05, 0.03], torsoTurn: [0.02, 0.07, -0.03], headTurn: [-0.05, 0, 0], shoulderL: [0.05, 0, 0] }],
    [0.28, { footTurnL: [0.04, 0, 0], forearmR: [0.07, 0, 0] }],
  ],
});
