import { createBoxStep } from '../../../../character/motion/box-step';
import { GUARD } from '../guard';

/** Short heavy steps that shake him to the shoulders: they roll against his hips, and his fists are jogged a little late. */
export const WALK_FORWARD = createBoxStep(GUARD, {
  seconds: 0.26, step: 0.572, falls: 0.46, surge: 0.03, sink: 0.028, sway: 0.02, lean: 0.03,
  feet: { footL: { from: 0, to: 0.52, lift: 0.05 }, footR: { from: 0.28, to: 0.86, lift: 0.04 } },
  turns: [
    [0, { footTurnL: [0, 0, 0], footTurnR: [0.1, 0, 0], shoulderL: [0, 0, 0], shoulderR: [0.03, 0, 0], forearmR: [0, 0, 0] }],
    [0.2, { footTurnL: [-0.13, 0.03, 0], hipsTurn: [0.03, -0.09, 0.035], torsoTurn: [0.03, 0.11, -0.05], headTurn: [-0.03, -0.02, 0.02] }],
    [0.3, { footTurnR: [0.45, 0.02, 0], upperArmR: [-0.05, 0.03, 0], shoulderL: [0.05, 0.03, 0] }],
    [0.52, { footTurnL: [0, 0, 0], shoulderR: [-0.03, 0.02, 0], forearmR: [-0.11, 0, 0] }],
    [0.66, { hipsTurn: [0.05, 0.07, -0.03], torsoTurn: [0.06, -0.08, 0.045], headTurn: [-0.07, 0.02, -0.02], upperArmR: [0.06, -0.05, 0], shoulderL: [-0.03, -0.02, 0] }],
    [0.86, { footTurnR: [0.02, 0, 0], shoulderR: [0.05, 0, 0], forearmR: [0.07, 0, 0] }],
  ],
});

/** The same away from him, more upright, his eyes on the other man over his fists. */
export const WALK_BACK = createBoxStep(GUARD, {
  seconds: 0.27, step: -0.405, falls: 0.46, surge: 0.03, sink: 0.026, sway: -0.02, lean: -0.02,
  feet: { footR: { from: 0, to: 0.48, lift: 0.042 }, footL: { from: 0.36, to: 0.86, lift: 0.038 } },
  turns: [
    [0, { footTurnR: [0, 0, 0], footTurnL: [0.02, 0, 0], shoulderR: [0, 0, 0], forearmR: [0, 0, 0] }],
    [0.2, { footTurnR: [0.4, 0, 0], hipsTurn: [-0.03, 0.08, -0.03], torsoTurn: [-0.06, -0.09, 0.045], headTurn: [0.05, 0.02, -0.02] }],
    [0.32, { footTurnL: [0.22, 0, 0], upperArmR: [-0.05, 0.04, 0], shoulderL: [0.05, 0, 0] }],
    [0.52, { footTurnR: [0, 0, 0], shoulderR: [0.05, 0, 0], forearmR: [0.08, 0, 0] }],
    [0.66, { footTurnL: [-0.05, 0.03, 0], hipsTurn: [-0.01, -0.07, 0.03], torsoTurn: [-0.03, 0.08, -0.04], headTurn: [0.04, -0.02, 0.02], upperArmR: [0.04, -0.03, 0], shoulderL: [-0.02, 0, 0] }],
    [0.88, { footTurnL: [0, 0, 0], shoulderR: [-0.02, 0, 0], forearmR: [-0.08, 0, 0] }],
  ],
});
