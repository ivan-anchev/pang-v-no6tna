import { createDash } from '../../../../character/motion/dash';
import { DASH } from '../timing';
import { GUARD } from '../guard';

/** All of his weight goes over his front knee and his back foot drives it in: one long, low stride that he lands with his whole body. */
export const DASH_FORWARD = createDash(GUARD, {
  ...DASH.forward,
  weight: [[0.05, 0.07, -0.05], [0.12, 0.34, -0.075], [0.21, 0.76, -0.07], [0.29, 0.96, -0.045]],
  feet: { footL: { from: 0.015, to: 0.2, lift: 0.07 }, footR: { from: 0.115, to: 0.33, lift: 0.055 } },
  turns: [
    [0.07, { hipsTurn: [0.1, -0.06, 0], torsoTurn: [0.14, 0.05, 0], headTurn: [-0.16, 0, 0], footTurnR: [0.3, 0, 0], shoulderL: [0.06, 0.04, 0], face: [0.5, 0.2, 0] }],
    [0.12, { footTurnR: [0.75, 0.04, 0], footTurnL: [-0.16, 0, 0] }],
    [0.2, { hipsTurn: [0.12, 0.06, -0.03], torsoTurn: [0.12, -0.04, 0.03], headTurn: [-0.17, 0, 0], footTurnL: [-0.05, 0, 0], footTurnR: [0.5, 0, 0], upperArmR: [-0.1, -0.05, 0], forearmR: [-0.1, 0, 0] }],
    [0.27, { footTurnL: [0, 0, 0], footTurnR: [0.12, 0, 0], torsoTurn: [0.1, -0.02, 0.02], shoulderR: [0.05, 0.03, 0], face: [0.4, 0.1, 0] }],
  ],
});

/** He shoves himself off his front foot, sits back over the other one and gathers his feet under him again. */
export const DASH_BACK = createDash(GUARD, {
  ...DASH.back,
  weight: [[0.05, 0.08, -0.045], [0.13, 0.42, -0.06], [0.23, 0.82, -0.075], [0.33, 0.98, -0.035]],
  feet: { footR: { from: 0.015, to: 0.21, lift: 0.055 }, footL: { from: 0.13, to: 0.36, lift: 0.05 } },
  turns: [
    [0.08, { hipsTurn: [-0.05, 0.05, 0], torsoTurn: [-0.1, -0.04, 0], headTurn: [0.08, 0, 0], footTurnL: [0.35, 0, 0], shoulderR: [0.05, 0.05, 0] }],
    [0.14, { footTurnL: [0.6, 0, 0], footTurnR: [0.3, 0, 0], upperArmR: [-0.08, 0.02, 0] }],
    [0.23, { hipsTurn: [0.06, -0.04, 0.02], torsoTurn: [0.05, 0.05, -0.02], headTurn: [-0.06, 0, 0], footTurnR: [0, 0, 0], footTurnL: [0.2, 0, 0], forearmR: [-0.1, 0, 0] }],
    [0.34, { footTurnL: [0, 0, 0], shoulderL: [0.04, 0, 0] }],
  ],
});
