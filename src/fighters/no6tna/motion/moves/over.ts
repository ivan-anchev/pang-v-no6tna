import { vaultOver } from '../../../../character/motion/vault';
import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { TUCKED } from './stances';

/** Knees up by his chest, one higher than the other, looking down at the man he goes over. */
export const CURLED: Pose = {
  ...TUCKED,
  hipsTurn: [0.22, -0.46, 0],
  torsoTurn: [0.46, -0.1, 0],
  neckTurn: [0.14, 0.34, 0],
  headTurn: [0.16, 0.24, 0],
  wristL: [0.16, 1.62, 0.46],
  footL: [0.13, 0.98, 0.26],
  footR: [-0.13, 0.86, -0.06],
  footTurnL: [0.5, 0, 0.1],
  footTurnR: [0.95, -0.5, -0.06],
  upperArmR: [0.5, -0.2, 0.1],
  forearmR: [0.8, 0.5, 0],
  openR: [0.4, 0, 0],
  face: [0.2, 0, 0],
};

/** A hop, and he is up there with his free arm out, as if there were nobody under him. */
export const OVER = vaultOver(GUARD, {
  sinks: 0.28, sunk: 0.105, leaves: 0.19, touches: 0.93, rises: 1.5, caught: 1.025, catches: 0.66, over: 1.14, tucked: CURLED,
  crouches: { hipsTurn: [0.3, GUARD.hipsTurn[1], 0], torsoTurn: [0.42, GUARD.torsoTurn[1], 0], headTurn: [-0.42, GUARD.headTurn[1], 0], upperArmR: [-0.2, -1.1, 0.1], forearmR: [0.3, 0.3, 0], openR: [0.5, 0, 0], footTurnL: [0.3, GUARD.footTurnL[1], 0.14], footTurnR: [0.6, GUARD.footTurnR[1], -0.08] },
  stretches: { hipsTurn: [-0.02, GUARD.hipsTurn[1], 0], torsoTurn: [0.02, GUARD.torsoTurn[1], 0], headTurn: [0, GUARD.headTurn[1], 0], upperArmR: [0.9, 0.25, 0.3], forearmR: [0.7, 0.5, 0] },
  folds: { hipsTurn: [0.28, GUARD.hipsTurn[1], 0], torsoTurn: [0.44, GUARD.torsoTurn[1], 0], headTurn: [-0.36, GUARD.headTurn[1], 0], shoulderL: [-0.02, 0.16, 0], shoulderR: [-0.04, 0.06, 0], upperArmR: [0.5, -0.9, 0.2], forearmR: [0.6, 0.4, 0], openR: [0.6, 0, 0], footTurnR: [0.6, GUARD.footTurnR[1], -0.08], face: [0.6, 0.2, 0] },
});
