import type { Pose } from '../../../character/rig/pose';

/**
 * Heavy on wide feet and soft knees, with his back rounded, his chin behind his shoulder and both fists under the line of his jaw, so that his face is clear, elbows in front of his ribs. Left foot and left hand lead.
 */
export const GUARD: Pose = {
  hips: [0, 0.947, -0.055],
  hipsTurn: [0.03, -0.5, 0],
  torsoTurn: [0.3, -0.2, -0.08],
  neckTurn: [0.16, 0.24, 0],
  headTurn: [-0.24, 0.26, 0.02],
  shoulderL: [0.16, 0.28, 0],
  shoulderR: [0.062, 0.15, 0],
  wristL: [0.08, 1.37, 0.385],
  elbowL: [0.4, -1, -0.1],
  knucklesL: [-0.12, 0.62, 0.78],
  backL: [0.95, -0.1, 0.25],
  upperArmR: [1.63, -0.659, 0.627],
  forearmR: [2.148, 0.825, 0],
  handR: [-0.091, 0.4, 0],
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

/** The same with the other man right in front of him: the elbow of his guarding hand by his ribs, and the hand up in front of his shoulder, and his free fist against his jaw. */
export const DRAWN_IN: Pose = {
  ...GUARD,
  wristL: [0.135, 1.33, 0.29],
  elbowL: [0.35, -1, -0.45],
  shoulderR: [0.039, 0.136, 0],
  upperArmR: [1.592, -0.784, 0.681],
  forearmR: [2.188, 0.996, 0],
  handR: [-0.343, 0.4, 0],
};
