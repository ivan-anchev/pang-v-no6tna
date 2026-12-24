import { createBoxStep } from '../../../../character/motion/box-step';
import { GUARD } from '../guard';

/** He skips in on his toes: a long light step, and the back foot is there again before he has come down. */
export const WALK_FORWARD = createBoxStep(GUARD, {
  seconds: 0.28, step: 0.5, falls: 0.46, surge: 0.38, sink: 0.042, sway: 0.016, lean: 0.04,
  feet: { footL: { from: 0, to: 0.48, lift: 0.05 }, footR: { from: 0.4, to: 0.95, lift: 0.045 } },
  turns: [
    [0, { footTurnL: [0.06, 0, 0], footTurnR: [0.16, 0, 0], torsoTurn: [0.02, 0, 0] }],
    [0.24, { footTurnL: [-0.08, 0.04, 0], hipsTurn: [0.03, -0.09, 0.03], torsoTurn: [0.02, 0.09, -0.02], headTurn: [-0.02, 0, 0] }],
    [0.36, { footTurnR: [0.5, 0.03, 0] }],
    [0.5, { footTurnL: [0.02, 0, 0], upperArmR: [0.05, -0.08, 0] }],
    [0.72, { hipsTurn: [0.05, 0.08, -0.03], torsoTurn: [0.03, -0.07, 0.02], headTurn: [-0.04, 0, 0] }],
    [0.95, { footTurnR: [0.18, 0, 0], upperArmR: [0, 0.03, 0] }],
  ],
});

/** Away on his toes, chest open and eyes on the other man. */
export const WALK_BACK = createBoxStep(GUARD, {
  seconds: 0.28, step: -0.5, falls: 0.46, surge: 0.36, sink: 0.04, sway: -0.016, lean: -0.03,
  feet: { footR: { from: 0, to: 0.48, lift: 0.05 }, footL: { from: 0.4, to: 0.95, lift: 0.045 } },
  turns: [
    [0, { footTurnR: [0.1, 0, 0], upperArmR: [0, 0.02, 0], footTurnL: [0.06, 0, 0] }],
    [0.24, { footTurnR: [0.36, 0, 0], hipsTurn: [-0.03, -0.08, -0.03], torsoTurn: [-0.04, 0.07, 0.02], headTurn: [0.03, 0, 0] }],
    [0.4, { footTurnL: [0.3, 0, 0] }],
    [0.52, { upperArmR: [-0.04, -0.05, 0] }],
    [0.58, { footTurnR: [0.04, 0, 0] }],
    [0.74, { footTurnL: [0, 0.03, 0], hipsTurn: [-0.01, 0.06, 0.02], torsoTurn: [-0.03, -0.05, -0.015], headTurn: [0.03, 0, 0] }],
    [0.95, { footTurnL: [0.05, 0, 0] }],
  ],
});
