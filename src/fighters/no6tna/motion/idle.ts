import { wave, type Sway } from '../../../character/motion/idle';

/** He bounces on the balls of his feet the whole time, heels up as he goes up, and his hands ride along a little late. */
export const IDLE: Sway = (time) => {
  const bounce = wave(time, 8);
  const late = wave(time, 8, -0.9);
  const breath = wave(time, 2);
  const shift = wave(time, 1);
  const settle = wave(time, 3, 1.1);
  return {
    hips: [0.006 * shift, -0.006 + 0.012 * bounce, 0.016 * shift],
    hipsTurn: [0.008 * bounce, 0.03 * wave(time, 1, 0.5), 0.008 * shift],
    torsoTurn: [-0.012 * bounce + 0.008 * breath, 0.02 * wave(time, 1, 1.2), 0.008 * settle],
    neckTurn: [-0.006 * breath, -0.02 * wave(time, 1, 1), 0],
    headTurn: [0.008 * bounce, -0.025 * wave(time, 1, 0.8), 0.01 * wave(time, 2, 2)],
    shoulderL: [0.02 * breath + 0.012 * late, 0.01 * settle, 0],
    shoulderR: [0.02 * breath + 0.012 * late, -0.01 * settle, 0],
    wristL: [0.006 * settle, 0.012 * late + 0.006 * wave(time, 2, 2.2), 0.014 * shift + 0.01 * wave(time, 2, 1)],
    upperArmR: [0.015 * settle, 0.03 * late, 0],
    forearmR: [0.04 * late, 0, 0],
    footTurnL: [0.05 + 0.05 * bounce, 0, 0],
    footTurnR: [0.06 * bounce, 0, 0],
  };
};
