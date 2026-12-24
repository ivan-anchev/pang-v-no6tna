import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/** Down on springy legs, both heels up, his back still fairly straight and the joint held up out of the way. */
export const CROUCHED: Pose = {
  ...GUARD,
  hips: [0, 0.6, -0.05],
  hipsTurn: [0.2, -0.48, 0],
  torsoTurn: [0.34, -0.14, 0.02],
  neckTurn: [-0.1, 0.38, 0],
  headTurn: [-0.24, 0.22, -0.02],
  shoulderL: [0.08, 0.2, 0],
  wristL: [0.11, 1.03, 0.47],
  upperArmR: [1.55, -0.74, 0.5],
  footTurnL: [0.2, -0.04, 0.26],
  footTurnR: [0.7, -0.74, -0.18],
};

/** In the air, his knees drawn up, one higher than the other. */
export const TUCKED: Pose = {
  ...GUARD,
  hips: [0, 1.29, 0],
  hipsTurn: [0.06, -0.48, 0],
  torsoTurn: [0.24, -0.16, 0.02],
  neckTurn: [-0.02, 0.4, 0],
  headTurn: [-0.1, 0.24, -0.02],
  wristL: [0.12, 1.58, 0.49],
  footL: [0.12, 0.56, 0.18],
  footR: [-0.13, 0.4, -0.24],
  footTurnL: [0.45, 0, 0.08],
  footTurnR: [0.95, -0.5, -0.04],
};
