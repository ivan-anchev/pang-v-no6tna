import type { Pose } from '../rig/pose';

/** Orthodox fighting guard: left foot and left hand lead, chest opened towards his right. */
export const GUARD: Pose = {
  hips: [0.0, 0.945, -0.015],
  hipsTurn: [0.02, -0.55, 0],
  torsoTurn: [0.13, -0.2, 0.02],
  neckTurn: [0.1, 0.25, 0],
  headTurn: [-0.03, 0.28, 0],
  shoulderL: [0.1, 0.22, 0],
  shoulderR: [0.06, 0.12, 0],
  wristL: [0.075, 1.335, 0.42],
  wristR: [-0.13, 1.37, 0.2],
  elbowL: [0.55, -1, -0.1],
  elbowR: [-0.75, -1, -0.15],
  knucklesL: [-0.12, 0.62, 0.78],
  knucklesR: [0.45, 0.8, 0.45],
  backL: [0.95, -0.1, 0.25],
  backR: [-0.75, -0.1, 0.65],
  footL: [0.12, 0, 0.27],
  footR: [-0.14, 0, -0.17],
  footTurnL: [0, -0.2, 0.05],
  footTurnR: [0.12, -0.8, 0],
};
