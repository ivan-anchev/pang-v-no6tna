import type { Pose } from '../../../character/rig/pose';

/**
 * On soft knees, his front foot flat and the heel behind him just off the floor, with his back straight and his chest open. Written, like every pose, for a man who guards
 * with his left: his right hand holds the joint up in front of him, and his free left one waits by his cheek.
 */
export const GUARD: Pose = {
  hips: [0, 0.966, -0.004],
  hipsTurn: [-0.02, -0.52, 0],
  torsoTurn: [0.05, -0.18, 0.02],
  neckTurn: [0.04, 0.46, 0],
  headTurn: [0, 0.24, -0.02],
  shoulderL: [0.04, 0.16, 0],
  shoulderR: [-0.04, -0.08, 0],
  wristL: [0.08, 1.33, 0.415],
  elbowL: [0.43, -1, -0.1],
  knucklesL: [-0.24, 0.46, 0.84],
  backL: [0.85, -0.22, 0.33],
  upperArmR: [1.62, -0.78, 0.5],
  forearmR: [1.98, 0.72, 0],
  handR: [0.03, 0.2, 0],
  openR: [0, 0, 0],
  footL: [0.11, 0, 0.26],
  footR: [-0.13, 0, -0.21],
  footTurnL: [0, -0.16, 0.05],
  footTurnR: [0.11, -0.74, 0],
  knees: [0, 0, 0],
  kick: [0, 0, 0],
  stickToLips: [0, 0, 0],
  mouth: [0, 0, 0],
  face: [0, 0, 0],
};

/** The same with the other man right in front of him: the elbow of his guarding hand by his ribs, and the hand up in front of his shoulder, and his free fist back by his ear. */
export const DRAWN_IN: Pose = {
  ...GUARD,
  wristL: [0.1, 1.38, 0.27],
  elbowL: [0.35, -1, -0.45],
  upperArmR: [1.42, -0.86, 0.5],
  forearmR: [2.16, 0.72, 0],
};
