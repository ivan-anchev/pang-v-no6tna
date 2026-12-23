import type { Pose } from '../../rig/pose';
import { GUARD } from '../guard';

/** Off guard: weight on his heels, belly out, right arm hanging, the IQOS held loosely at his waist. */
export const RELAXED: Pose = {
  ...GUARD,
  hips: [0.01, 0.985, 0.0],
  hipsTurn: [-0.05, -0.32, 0.01],
  torsoTurn: [0.06, -0.06, 0],
  neckTurn: [0.06, 0.14, 0],
  headTurn: [0.0, 0.16, 0.02],
  shoulderL: [-0.02, 0.05, 0],
  shoulderR: [0.0, 0.0, 0],
  wristL: [0.27, 1.09, 0.3],
  elbowL: [0.7, -1, -0.5],
  knucklesL: [-0.45, 0.12, 0.88],
  backL: [0.88, 0.1, 0.45],
  upperArmR: [0.45, -1.3, 0.1],
  forearmR: [0.42, -0.15, 0],
  handR: [0, 0.05, 0],
  openR: [1, 0, 0],
  footL: [0.12, 0, 0.2],
  footR: [-0.14, 0, -0.06],
  footTurnL: [0, 0.1, 0.02],
  footTurnR: [0, -0.62, 0],
};

/** The IQOS up in front of his mouth, elbow hanging below it, chin a little raised to meet it. */
export const DRAWING: Pose = {
  ...RELAXED,
  torsoTurn: [0.02, -0.08, 0],
  headTurn: [-0.04, 0.1, 0.03],
  shoulderL: [0.02, 0.14, 0],
  wristL: [0.14, 1.52, 0.26],
  elbowL: [0.5, -1, -0.25],
  knucklesL: [-0.42, 0.85, 0.32],
  backL: [0.9, 0.43, 0.03],
  stickToLips: [1, 0, 0],
  mouth: [1, 0, 0],
};

/** Down behind his guard: hips below the knees' height and back, trunk pitched to keep his weight over his feet, rear heel up. */
export const CROUCHED: Pose = {
  ...GUARD,
  hips: [0.0, 0.605, -0.055],
  hipsTurn: [0.3, -0.5, 0],
  torsoTurn: [0.42, -0.12, 0.02],
  neckTurn: [-0.12, 0.22, 0],
  headTurn: [-0.3, 0.24, 0],
  shoulderL: [0.14, 0.26, 0],
  wristL: [0.1, 1.02, 0.52],
  upperArmR: [1.6, -0.72, 0.5],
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
  wristL: [0.12, 1.62, 0.44],
  footL: [0.12, 0.5, 0.2],
  footR: [-0.14, 0.44, -0.2],
  footTurnL: [0.35, 0, 0.1],
  footTurnR: [0.8, -0.55, -0.05],
};
