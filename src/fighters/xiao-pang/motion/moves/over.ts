import { vaultOver } from '../../../../character/motion/vault';
import type { Pose } from '../../../../character/rig/pose';
import { GUARD } from '../guard';
import { OVER as TIMES } from '../timing';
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

/** A stamp into the floor, and the floor sends all that weight back. Nobody believes it until he is over them. */
export const OVER = vaultOver(GUARD, {
  ...TIMES, catches: 0.62, tucked: CURLED,
  crouches: { hipsTurn: [0.24, GUARD.hipsTurn[1], 0], torsoTurn: [0.38, GUARD.torsoTurn[1], 0], headTurn: [-0.34, GUARD.headTurn[1], 0], footTurnL: [0.1, GUARD.footTurnL[1], 0.16], footTurnR: [0.5, GUARD.footTurnR[1], -0.08], face: [0.8, 0.1, 0] },
  stretches: { hipsTurn: [0.02, GUARD.hipsTurn[1], 0], torsoTurn: [0.06, GUARD.torsoTurn[1], 0], headTurn: [-0.1, GUARD.headTurn[1], 0], upperArmR: [1.5, 0.1, 0.6], forearmR: [1.2, 0.6, 0] },
  folds: { hipsTurn: [0.36, GUARD.hipsTurn[1], 0], torsoTurn: [0.56, GUARD.torsoTurn[1], 0], neckTurn: [0.3, GUARD.neckTurn[1], 0], headTurn: [-0.34, GUARD.headTurn[1], 0], shoulderL: [-0.04, 0.2, 0], shoulderR: [-0.06, 0.1, 0], upperArmR: [0.9, -1.1, 0.3], forearmR: [0.9, 0.5, 0], openR: [0.4, 0, 0], footTurnR: [0.6, GUARD.footTurnR[1], -0.1], face: [1.1, 0.5, 0], mouth: [0, 0.5, 0] },
});
