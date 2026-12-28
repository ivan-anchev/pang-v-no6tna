import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';

/** Down behind his guard: hips below the knees' height and back, trunk pitched to keep his weight over his feet, rear heel up. */
export const CROUCHED: Pose = {
  ...GUARD,
  hips: [0, 0.605, -0.075],
  hipsTurn: [0.26, -0.5, 0],
  torsoTurn: [0.46, -0.12, -0.12],
  neckTurn: [-0.06, 0.22, 0],
  headTurn: [-0.36, 0.24, 0.02],
  wristL: [0.115, 1.045, 0.46],
  upperArmR: [1.5, -0.25, 0.65],
  forearmR: [2.24, 1, 0],
  footTurnL: [0, -0.02, 0.3],
  footTurnR: [0.62, -0.78, -0.2],
};

/** Off the floor with his feet drawn up under him. */
export const TUCKED: Pose = {
  ...GUARD,
  hips: [0, 1.28, 0],
  hipsTurn: [0.12, -0.5, 0],
  torsoTurn: [0.34, -0.18, 0.02],
  neckTurn: [-0.05, 0.22, 0],
  headTurn: [-0.12, 0.28, 0],
  wristL: [0.12, 1.56, 0.54],
  footL: [0.12, 0.5, 0.2],
  footR: [-0.14, 0.44, -0.2],
  footTurnL: [0.35, 0, 0.1],
  footTurnR: [0.8, -0.55, -0.05],
};
