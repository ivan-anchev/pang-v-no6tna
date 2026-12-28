import type { Pose } from '../../../character/rig/pose';

/**
 * Light on the balls of his feet, a little hunched, his chin down and his hands loose at the height of his jaw. Written, like every pose, for a man who guards
 * with his left: his right hand holds the joint up in front of him, and his free left one waits under his jaw, clear of his face.
 */
export const GUARD: Pose = {
  hips: [0, 0.949, -0.035],
  hipsTurn: [0.02, -0.5, 0],
  torsoTurn: [0.24, -0.18, -0.06],
  neckTurn: [0.12, 0.42, 0],
  headTurn: [-0.2, 0.24, 0],
  shoulderL: [0.1, 0.22, 0],
  shoulderR: [0.008, 0.106, 0],
  wristL: [0.08, 1.385, 0.385],
  elbowL: [0.36, -1, -0.1],
  knucklesL: [-0.24, 0.46, 0.84],
  backL: [0.85, -0.22, 0.33],
  upperArmR: [1.63, -0.815, 0.792],
  forearmR: [2.122, 0.742, 0],
  handR: [-0.069, 0.314, 0],
  openR: [0, 0, 0],
  footL: [0.11, 0, 0.26],
  footR: [-0.13, 0, -0.21],
  footTurnL: [0.04, -0.16, 0.05],
  footTurnR: [0.17, -0.74, 0],
  knees: [0, 0, 0],
  kick: [0, 0, 0],
  stickToLips: [0, 0, 0],
  mouth: [0, 0, 0],
  face: [0, 0, 0],
};

/** The same with the other man right in front of him: the elbow of his guarding hand by his ribs, and the hand up in front of his shoulder, and his free fist back by the corner of his jaw. */
export const DRAWN_IN: Pose = {
  ...GUARD,
  wristL: [0.13, 1.385, 0.29],
  elbowL: [0.35, -1, -0.45],
  shoulderR: [-0.015, 0.099, 0],
  upperArmR: [1.607, -0.892, 0.807],
  forearmR: [2.179, 0.999, 0],
  handR: [-0.312, 0.393, 0],
};
