import { createBoxStep } from '../../../../character/motion/box-step';
import { GUARD } from '../guard';

/** He skips in on the balls of his feet: for a moment neither is down, and his shoulders and hands swing along with it. */
export const WALK_FORWARD = createBoxStep(GUARD, {
  seconds: 0.25, step: 0.446, falls: 0.44, surge: 0.24, sink: 0.036, sway: 0.022, lean: 0.03,
  feet: { footL: { from: 0, to: 0.46, lift: 0.05 }, footR: { from: 0.4, to: 0.88, lift: 0.046 } },
  turns: [
    [0, { footTurnL: [0.06, 0, 0], footTurnR: [0.1, 0, 0], torsoTurn: [0.02, 0, 0], shoulderL: [0, 0, 0], shoulderR: [0.03, 0, 0], forearmR: [0, 0, 0] }],
    [0.2, { footTurnL: [-0.02, 0.04, 0], hipsTurn: [0.02, -0.11, 0.045], torsoTurn: [0.01, 0.14, -0.06], headTurn: [-0.01, -0.03, 0.03] }],
    [0.28, { footTurnR: [0.42, 0.03, 0], upperArmR: [-0.06, 0.06, 0], shoulderL: [0.06, 0.03, 0] }],
    [0.48, { footTurnL: [0.1, 0, 0], shoulderR: [-0.03, 0.03, 0], forearmR: [-0.14, 0, 0] }],
    [0.64, { hipsTurn: [0.04, 0.09, -0.04], torsoTurn: [0.05, -0.11, 0.055], headTurn: [-0.05, 0.03, -0.03], upperArmR: [0.07, -0.08, 0], shoulderL: [-0.03, -0.02, 0] }],
    [0.8, { footTurnR: [0.06, 0, 0], shoulderR: [0.05, 0, 0], forearmR: [0.09, 0, 0] }],
  ],
});

/** Away the same way, his chest a little more open and his eyes on the other man. */
export const WALK_BACK = createBoxStep(GUARD, {
  seconds: 0.25, step: -0.446, falls: 0.44, surge: 0.24, sink: 0.034, sway: -0.022, lean: -0.02,
  feet: { footR: { from: 0, to: 0.46, lift: 0.048 }, footL: { from: 0.4, to: 0.88, lift: 0.046 } },
  turns: [
    [0, { footTurnR: [0, 0, 0], footTurnL: [0.05, 0, 0], shoulderR: [0, 0, 0], forearmR: [0, 0, 0] }],
    [0.2, { footTurnR: [0.36, 0, 0], hipsTurn: [-0.03, 0.09, -0.04], torsoTurn: [-0.05, -0.12, 0.055], headTurn: [0.04, 0.03, -0.03] }],
    [0.3, { footTurnL: [0.26, 0, 0], upperArmR: [-0.06, 0.06, 0], shoulderL: [0.06, 0, 0] }],
    [0.48, { footTurnR: [0.08, 0, 0], shoulderR: [0.05, 0, 0], forearmR: [0.1, 0, 0] }],
    [0.64, { footTurnL: [0.02, 0.03, 0], hipsTurn: [-0.01, -0.09, 0.04], torsoTurn: [-0.02, 0.11, -0.05], headTurn: [0.03, -0.03, 0.03], upperArmR: [0.05, -0.05, 0], shoulderL: [-0.02, 0, 0] }],
    [0.84, { footTurnL: [0.03, 0, 0], shoulderR: [-0.02, 0, 0], forearmR: [-0.09, 0, 0] }],
  ],
});
