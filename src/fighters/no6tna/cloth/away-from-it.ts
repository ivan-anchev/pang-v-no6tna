import type { Pose } from '../../../character/rig/pose';

/**
 * How he holds himself while one of the two is away for a moment, for his clothes to be draped in. In numbers, as they have to stay the
 * same for as long as those drapes do, whatever he does in the end: he is seen in the nearest of them.
 */
export const AWAY_FROM_IT = {
  handUp: {
    hips: [-0.02, 0.965, -0.05], hipsTurn: [-0.06, -0.28, -0.05], torsoTurn: [-0.03, 0, 0.07], neckTurn: [0.02, 0.1, -0.04], headTurn: [-0.19844833, 0.1, -0.09117145],
    shoulderL: [-0.02, 0.02, 0], shoulderR: [-0.05045701, -0.1274865, 0], wristL: [0.3, 1, 0.19], elbowL: [0.6, -0.5, -1], knucklesL: [-0.08, -0.42, 0.9],
    backL: [0.95, -0.15, 0], upperArmR: [1.66990907, -0.56847663, 1.17757622], forearmR: [0.99031751, -1.5755697, 0], handR: [0.85, 0, 0], openR: [1.4, 0, 0],
    footL: [0.11, 0, 0.26], footR: [-0.13, 0, -0.21], footTurnL: [0.02, -0.1, 0.12], footTurnR: [0.06, -0.74, 0], knees: [0, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0],
    mouth: [0, 0, 0], face: [0, 0.2, 0.35],
  },
  running: {
    hips: [0, 1.09, -0.01], hipsTurn: [0.02, -0.1, 0], torsoTurn: [0.1, 0.22, 0], neckTurn: [0.06, -0.12, 0], headTurn: [-0.02, 0, 0], shoulderL: [-0.03, 0, 0],
    shoulderR: [0.00827231, 0.01032955, 0], wristL: [0.27, 1.1693636, 0.098], elbowL: [0.6, -0.5, -1], knucklesL: [-0.1, 0.35, 0.9], backL: [0.95, -0.1, 0.05],
    upperArmR: [0.7038152, -0.99757435, 0.48734587], forearmR: [1.03408884, 0.62720714, 0], handR: [0, 0, 0], openR: [0.35, 1, 0], footL: [0.07, 0, 0.31],
    footR: [-0.07, 0, -0.31], footTurnL: [0, 0.1, 0], footTurnR: [1, -0.1, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.2, 0],
  },
  runningOn: {
    hips: [0, 1.09, -0.01], hipsTurn: [0.02, 0.1, 0], torsoTurn: [0.1, -0.22, 0], neckTurn: [0.06, 0.12, 0], headTurn: [-0.02, 0, 0], shoulderL: [-0.03, 0, 0],
    shoulderR: [-0.03441414, 0.24147384, 0], wristL: [0.27, 1.1693636, 0.302], elbowL: [0.6, -0.5, -1], knucklesL: [-0.1, 0.35, 0.9], backL: [0.95, -0.1, 0.05],
    upperArmR: [-0.69239576, -0.8552862, -1.11766239], forearmR: [1.73963656, 0.49937705, 0], handR: [0, 0, 0], openR: [0.35, 1, 0], footL: [0.07, 0, -0.31],
    footR: [-0.07, 0, 0.31], footTurnL: [1, 0.1, 0], footTurnR: [0, -0.1, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0], face: [0, 0.2, 0],
  },
  bothHandsDown: {
    hips: [0, 1.06, 0.05], hipsTurn: [-0.1, 0, 0], torsoTurn: [0, 0, 0], neckTurn: [0.16, 0, 0], headTurn: [0.14, 0, 0], shoulderL: [0.02, 0.08, 0],
    shoulderR: [0.14233397, 0.03960695, 0], wristL: [0.17, 1.1, 0.34], elbowL: [0.5, -0.6, -1], knucklesL: [0, 0, 1], backL: [0.95, 0, 0.1],
    upperArmR: [1.33938042, -1.27777991, 0.94904317], forearmR: [0.67420227, 0.3030482, 0], handR: [0, 0, 0], openR: [0.4, 0, 0], footL: [0.13, 0, 0.03],
    footR: [-0.13, 0, -0.21], footTurnL: [0.02, -0.1, 0.12], footTurnR: [0.06, -0.74, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [0, 0.2, 0],
  },
  leaningBack: {
    hips: [0, 1.05, 0.1], hipsTurn: [-0.16, 0, 0], torsoTurn: [-0.08, 0, 0.03], neckTurn: [-0.24, 0, 0.04], headTurn: [-0.4548245, 0.0260277, 0.07412087],
    shoulderL: [-0.09, 0.02, 0], shoulderR: [0.07118914, 0.03263833, 0], wristL: [0.17, 1.1, 0.34], elbowL: [0.5, -0.6, -1], knucklesL: [0, 0, 1], backL: [0.95, 0, 0.1],
    upperArmR: [0.46942208, -1.40729713, 0.08237074], forearmR: [0.9626783, 0.28863447, 0], handR: [0, 0, 0], openR: [0.4, 0, 0], footL: [0.13, 0, 0.03],
    footR: [-0.13, 0, -0.21], footTurnL: [0.02, -0.1, 0.12], footTurnR: [0.06, -0.74, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0], mouth: [0, 0, 0],
    face: [0, 0.2, 0],
  },
  onHisWatch: {
    hips: [-0.06, 1.09, -0.16], hipsTurn: [-0.04, -0.5, -0.08], torsoTurn: [0.02, 0.05, 0.1], neckTurn: [0.18, 0.04, 0], headTurn: [0.25270312, -0.00448103, -0.08509432],
    shoulderL: [-0.02, 0.02, 0], shoulderR: [-0.00592376, -0.08481612, 0], wristL: [0.31, 0.99, 0.17], elbowL: [0.6, -0.5, -1], knucklesL: [-0.08, -0.42, 0.9],
    backL: [0.95, -0.15, 0], upperArmR: [1.57186894, -0.75025415, 0.20519735], forearmR: [1.35143914, -0.12224826, 0], handR: [0.15, 0, 0], openR: [0.55, 0, 0],
    footL: [0.13, 0, 0.03], footR: [-0.13, 0, -0.21], footTurnL: [0.05, -0.1, 0.14], footTurnR: [0, -0.74, 0], knees: [1, 0, 0], kick: [0, 0, 0], stickToLips: [0, 0, 0],
    mouth: [0, 0, 0], face: [0, 0.2, 0],
  },
} satisfies Record<string, Pose>;
