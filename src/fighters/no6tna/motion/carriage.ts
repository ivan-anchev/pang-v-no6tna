import { addPose, type PartialPose, type Pose } from '../../../character/rig/pose';

/** Lighter on his feet than Xiao Pang, whose moves he shares: hips higher, back straight, chest open, and his face to his opponent. */
const LIGHTER: PartialPose = {
  hips: [0, 0.014, 0.012],
  hipsTurn: [-0.03, 0, 0],
  torsoTurn: [-0.07, 0.03, 0],
  neckTurn: [-0.06, 0.06, 0],
  headTurn: [0.02, 0.13, -0.02],
  shoulderL: [-0.05, -0.05, 0],
  shoulderR: [-0.05, -0.04, 0],
  elbowL: [-0.12, 0, 0],
};

export function carry(pose: Pose): Pose {
  const [strain, lids, unused] = pose.face;
  // Xiao Pang eases his brows up when he rests. His own stay level.
  return { ...addPose(pose, LIGHTER), face: [Math.max(strain, 0), Math.max(lids, 0), unused] };
}
