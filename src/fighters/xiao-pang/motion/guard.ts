import type { Pose } from '../../../character/rig/pose';

/** He boxes tall: soft knees, his back upright and his head high. Left foot and left hand lead, chest opened towards his right. */
export const GUARD: Pose = {
  hips: [0.0, 0.968, -0.01],
  hipsTurn: [-0.02, -0.55, 0],
  torsoTurn: [0.08, -0.2, 0.02],
  neckTurn: [0.1, 0.25, 0],
  headTurn: [0.0, 0.28, 0],
  shoulderL: [0.1, 0.22, 0],
  shoulderR: [0, -0.06, 0],
  wristL: [0.075, 1.375, 0.4],
  elbowL: [0.55, -1, -0.1],
  knucklesL: [-0.12, 0.62, 0.78],
  backL: [0.95, -0.1, 0.25],
  upperArmR: [1.75, -0.7, 0.52],
  forearmR: [1.92, 0.73, 0],
  handR: [0.03, 0.26, 0],
  openR: [0, 0, 0],
  footL: [0.12, 0, 0.27],
  footR: [-0.14, 0, -0.17],
  footTurnL: [0, -0.2, 0.05],
  footTurnR: [0.07, -0.8, 0],
  knees: [0, 0, 0],
  kick: [0, 0, 0],
  stickToLips: [0, 0, 0],
  mouth: [0, 0, 0],
  face: [-0.4, -0.15, 0],
};

/** The same with the other man right in front of him: the elbow of his guarding hand by his ribs, and the hand up in front of his shoulder, and his free fist against his cheek. */
export const DRAWN_IN: Pose = {
  ...GUARD,
  wristL: [0.1, 1.36, 0.27],
  elbowL: [0.35, -1, -0.45],
  upperArmR: [1.6, -0.76, 0.52],
  forearmR: [2.05, 0.73, 0],
};
