import { vaultOver } from '../../../../character/motion/vault';
import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { TUCKED } from './stances';

/** Everything he has drawn up under his belly, his arms round it. */
export const CURLED: Pose = {
  ...TUCKED,
  hipsTurn: [0.3, -0.45, 0],
  torsoTurn: [0.5, -0.14, 0],
  neckTurn: [0.06, 0.2, 0],
  headTurn: [0.02, 0.24, 0],
  wristL: [0.16, 1.58, 0.5],
  footL: [0.13, 0.9, 0.24],
  footR: [-0.15, 0.86, 0.02],
  footTurnL: [0.5, 0, 0.14],
  footTurnR: [0.75, -0.5, -0.1],
  upperArmR: [1.5, -0.5, 0.45],
  forearmR: [1.5, 0.6, 0],
  face: [0.8, 0.1, 0],
};

/** All his weight goes into the floor first, and the floor sends it back. Nobody believes it until he is over them. */
export const OVER = vaultOver(GUARD, {
  sinks: 0.2, sunk: 0.09, leaves: 0.17, touches: 0.97, rises: 1.46, caught: 1.06, catches: 0.7, over: 1.24, tucked: CURLED,
  crouches: { hipsTurn: [0.28, GUARD.hipsTurn[1], 0], torsoTurn: [0.42, GUARD.torsoTurn[1], 0], headTurn: [-0.3, GUARD.headTurn[1], 0], upperArmR: [0.4, -1.1, 0.2], forearmR: [0.9, 0.5, 0], footTurnL: [0, GUARD.footTurnL[1], 0.2], face: [0.7, 0, 0] },
  stretches: { hipsTurn: [0.02, GUARD.hipsTurn[1], 0], torsoTurn: [0.06, GUARD.torsoTurn[1], 0], headTurn: [-0.1, GUARD.headTurn[1], 0], upperArmR: [1.5, 0.1, 0.6], forearmR: [1.2, 0.6, 0] },
  folds: { hipsTurn: [0.26, GUARD.hipsTurn[1], 0], torsoTurn: [0.4, GUARD.torsoTurn[1], 0], headTurn: [-0.28, GUARD.headTurn[1], 0], upperArmR: [1.5, -0.8, 0.45], forearmR: [1.5, 0.6, 0], face: [0.9, 0.2, 0] },
});
