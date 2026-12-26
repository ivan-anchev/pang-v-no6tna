import type { Pose } from '../../../character/rig/pose';

/**
 * Heavy on wide feet and soft knees, with his back rounded, his chin behind his shoulder and both fists up by his cheekbones, elbows in front of his ribs. Left foot and left hand lead.
 */
export const GUARD: Pose = {
  hips: [0, 0.947, -0.055],
  hipsTurn: [0.03, -0.5, 0],
  torsoTurn: [0.3, -0.2, -0.08],
  neckTurn: [0.16, 0.24, 0],
  headTurn: [-0.24, 0.26, 0.02],
  shoulderL: [0.16, 0.28, 0],
  shoulderR: [0.09, 0.12, 0],
  wristL: [0.075, 1.425, 0.35],
  elbowL: [0.4, -1, -0.1],
  knucklesL: [-0.12, 0.62, 0.78],
  backL: [0.95, -0.1, 0.25],
  upperArmR: [1.85, -0.37, 0.87],
  forearmR: [1.99, 0.93, 0],
  handR: [0.03, 0.26, 0],
  openR: [0, 0, 0],
  footL: [0.12, 0, 0.27],
  footR: [-0.14, 0, -0.17],
  footTurnL: [0, -0.2, 0.05],
  footTurnR: [0.12, -0.8, 0],
  knees: [0, 0, 0],
  kick: [0, 0, 0],
  stickToLips: [0, 0, 0],
  mouth: [0, 0, 0],
  face: [-0.4, -0.15, 0],
};

/** The same with the other man right in front of him: the elbow of his guarding hand by his ribs, and the hand up in front of his shoulder, and his free fist against his cheek. */
export const DRAWN_IN: Pose = {
  ...GUARD,
  wristL: [0.13, 1.385, 0.29],
  elbowL: [0.35, -1, -0.45],
  upperArmR: [1.85, -0.4, 0.92],
  forearmR: [2.12, 1.05, 0],
};
