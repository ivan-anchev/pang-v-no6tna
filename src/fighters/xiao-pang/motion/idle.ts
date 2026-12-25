import { wave, type Sway } from '../../../character/motion/idle';

/** Breathing, a slow weight shift and restless hands. */
export const IDLE: Sway = (time) => {
  const breath = wave(time, 2);
  const shift = wave(time, 1);
  const bounce = wave(time, 4, 0.6);
  const settle = wave(time, 3, 1.1);
  return {
    hips: [0.004 * shift, -0.004 + 0.005 * bounce - 0.004 * shift * shift, 0.022 * shift],
    hipsTurn: [0.006 * bounce, 0.03 * wave(time, 1, 0.5), 0],
    torsoTurn: [0.012 * breath - 0.015 * shift, 0.025 * wave(time, 1, 1.2), 0.008 * settle],
    neckTurn: [-0.01 * breath, -0.02 * wave(time, 1, 1.0), 0],
    headTurn: [0.012 * settle, -0.025 * wave(time, 1, 0.8), 0.012 * wave(time, 2, 2)],
    shoulderL: [0.03 * breath, 0.01 * settle, 0],
    shoulderR: [0.03 * breath, -0.01 * settle, 0],
    wristL: [0.006 * settle, 0.01 * breath + 0.008 * wave(time, 2, 2.2), 0.018 * shift + 0.012 * wave(time, 2, 1)],
    upperArmR: [0.02 * bounce, 0.02 * breath + 0.015 * settle, 0],
    forearmR: [0.03 * shift + 0.02 * wave(time, 3), 0, 0],
    knucklesL: [0, 0.03 * settle, 0],
  };
};
