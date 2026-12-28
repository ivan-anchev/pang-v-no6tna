import { FLYING_KICK } from '../timing';
import { FLYING_TRUNK, kickWith, type KickStyle } from './kick';

/*
 * His kicks with a drag of smoke behind them. The foot takes the same way to the other man at the same moments, so that they land when and where
 * the others do. He turns further away before that, his free arm swings against it, and the leg goes on round past him.
 */

const HIGH: KickStyle = {
  coils: { hipsTurn: [0, -0.6, -0.04], torsoTurn: [0.04, -0.32, 0.02], neckTurn: [0.06, 0.46, 0], headTurn: [-0.1, 0.38, 0], face: [0.8, 0, 0] },
  thrown: { torsoTurn: [-0.06, 0.24, -0.54], neckTurn: [0.02, -0.6, 0.26], shoulderR: [-0.02, -0.2, 0], upperArmR: [-1, -1.35, 0.1], forearmR: [0.12, 0.2, 0] },
  home: [
    { time: 0.44, share: 1, ankle: [0.13, 0.6, 0.55], turn: [1.1, 1.25, 0] },
    { time: 0.5, share: 1, ankle: [0.28, 0.34, 0.42], turn: [1, 1.3, 0] },
    { time: 0.58, share: 1, ankle: [0, -0.1, 0.3], turn: [0.8, 0.7, 0] },
    { time: 0.655, share: 0.8, ankle: [-0.1, -0.55, -0.05], turn: [0.5, -0.2, 0] },
    { time: 0.73, share: 0, ankle: [-0.06, -0.8, -0.3], turn: [0.4, -0.7, 0] },
  ],
  through: (hipsAt) => [
    { time: 0.44, pose: { hips: hipsAt(1, 0.012, 0.315), hipsTurn: [-0.1, 1.2, -0.42], torsoTurn: [-0.04, 0.34, -0.48], footTurnL: [0.42, 1.4, 0] } },
    { time: 0.5, pose: { hips: hipsAt(1, 0, 0.28), hipsTurn: [-0.04, 1.25, -0.3], torsoTurn: [0.08, 0.4, -0.3], footTurnL: [0.4, 1.45, 0], upperArmR: [-0.8, -1.3, 0.1], forearmR: [0.3, 0.2, 0] } },
    { time: 0.61, pose: { hips: hipsAt(1, -0.025, 0.12), hipsTurn: [0.02, 0.42, -0.12], torsoTurn: [0.16, 0.06, -0.1], neckTurn: [0.04, 0, 0.04], headTurn: [-0.04, -0.12, 0.02] } },
  ],
};

const LOW: KickStyle = {
  coils: { hipsTurn: [0.12, -0.76, -0.04], face: [0.8, 0, 0] },
  thrown: { torsoTurn: [0.36, 0, -0.26], neckTurn: [-0.08, -0.4, 0.14], shoulderR: [-0.02, -0.2, 0], upperArmR: [-0.9, -1.2, 0.1], forearmR: [0.15, 0.2, 0] },
  home: [
    { time: 0.47, share: 1, ankle: [0.27, -0.31, 0.69], turn: [0.45, 1, 0] },
    { time: 0.54, share: 1, ankle: [0.36, -0.31, 0.5], turn: [0.45, 1.05, 0] },
    { time: 0.64, share: 1, ankle: [-0.06, -0.31, 0.16], turn: [0.35, 0.1, 0] },
    { time: 0.73, share: 0, ankle: [-0.14, -0.34, -0.16], turn: [0.6, -0.7, 0] },
  ],
  through: (hipsAt) => [
    { time: 0.47, pose: { hips: hipsAt(1, -0.12, 0.107), hipsTurn: [-0.02, 0.93, -0.18], torsoTurn: [0.34, -0.02, -0.2], footTurnL: [0.75, 1.2, 0] } },
    { time: 0.54, pose: { hips: hipsAt(1, -0.115, 0.1), hipsTurn: [0, 0.93, -0.14], torsoTurn: [0.31, -0.05, -0.12], footTurnL: [0.75, 1.2, 0] } },
    { time: 0.64, pose: { hipsTurn: [0.1, 0.16, -0.06], torsoTurn: [0.3, -0.1, -0.04], upperArmR: [0.5, -0.5, 0.2], forearmR: [1.4, 0.5, 0] } },
  ],
};

const { lands, leaves } = FLYING_KICK;
/** Both arms and his trunk swing against the leg. */
const FLYING = FLYING_TRUNK.map(({ time, pose }) => {
  if (time < lands) return { time, pose: { ...pose, hipsTurn: [0, -0.1, -0.12] as const, torsoTurn: [0.11, -0.13, -0.1] as const } };
  if (time <= leaves) return { time, pose: { ...pose, torsoTurn: [0.02, 0.12, -0.38] as const } };
  return { time, pose };
});

export const CHARGED_KICK = kickWith(HIGH, LOW, FLYING);
