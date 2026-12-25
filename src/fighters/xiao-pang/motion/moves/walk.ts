import { createBoxStep } from '../../../../character/motion/box-step';
import { GUARD } from '../guard';

/** He drives off the back foot, falls onto the lead one, and the back foot snaps up behind it on its toes. */
export const WALK_FORWARD = createBoxStep(GUARD, {
  seconds: 0.3, step: 0.48, falls: 0.42, surge: 0.45, sink: 0.03, sway: 0.012, lean: 0.045,
  feet: { footL: { from: 0, to: 0.5, lift: 0.055 }, footR: { from: 0.38, to: 0.97, lift: 0.03 } },
  turns: [
    [0, { footTurnL: [0, 0, 0], footTurnR: [0.12, 0, 0] }],
    [0.22, { footTurnL: [-0.22, 0.03, 0], hipsTurn: [0.05, -0.06, 0.02], torsoTurn: [0.05, 0.05, -0.012], headTurn: [-0.05, 0, 0] }],
    [0.42, { footTurnR: [0.62, 0.02, 0] }],
    [0.5, { footTurnL: [0, 0, 0], upperArmR: [0.04, -0.04, 0] }],
    [0.74, { hipsTurn: [0.07, 0.06, -0.016], torsoTurn: [0.03, -0.04, 0.014], headTurn: [-0.05, 0, 0] }],
    [0.98, { footTurnR: [0.12, 0, 0], upperArmR: [0, 0, 0] }],
  ],
});

/** He pushes off the lead foot, the back one reaches behind him with its toe, and the lead heel is pulled in low. More upright than on the way in. */
export const WALK_BACK = createBoxStep(GUARD, {
  seconds: 0.31, step: -0.4, falls: 0.44, surge: 0.4, sink: 0.03, sway: -0.014, lean: -0.03,
  feet: { footR: { from: 0, to: 0.5, lift: 0.045 }, footL: { from: 0.38, to: 0.97, lift: 0.026 } },
  turns: [
    [0, { footTurnR: [0, 0, 0], upperArmR: [0, 0, 0], footTurnL: [0, 0, 0] }],
    [0.24, { footTurnR: [0.45, 0, 0], hipsTurn: [-0.04, -0.07, -0.018], torsoTurn: [-0.07, 0.06, 0.016], headTurn: [0.06, 0, 0] }],
    [0.42, { footTurnL: [0.25, 0, 0] }],
    [0.52, { upperArmR: [-0.04, 0.04, 0] }],
    [0.58, { footTurnR: [0, 0, 0] }],
    [0.74, { footTurnL: [-0.16, 0.03, 0], hipsTurn: [-0.01, 0.04, 0.012], torsoTurn: [-0.05, -0.03, -0.01], headTurn: [0.06, 0, 0] }],
    [0.97, { footTurnL: [0, 0, 0] }],
  ],
});
