import { wave, type Idle, type Sway } from '../../../character/motion/idle';
import type { PartialPose } from '../../../character/rig/pose';
import { EASY } from './moves/at-ease';

const STILL: PartialPose = {
  hips: [0, -0.001, 0], hipsTurn: [0.003, 0.014, 0], torsoTurn: [0, 0.023, 0.007], neckTurn: [0, -0.017, 0], headTurn: [0.011, -0.018, 0.011],
  shoulderL: [0, 0.009, 0], shoulderR: [0, -0.009, 0], wristL: [0.005, 0.006, 0.01], upperArmR: [0.011, 0.013, 0], knucklesL: [0, 0.027, 0],
};

/** He breathes from the belly, leans his weight on one leg and then the other, and feels for his distance with the hand in front. */
const fresh: Sway = (time) => {
  const breath = wave(time, 2);
  const shift = wave(time, 1) + 0.25 * wave(time, 2, 2.1);
  const bounce = wave(time, 4, 0.6);
  const settle = wave(time, 3, 1.1);
  const feels = Math.max(0, wave(time, 2, 2.4)) ** 2;
  return {
    hips: [0.012 * wave(time, 1, 1.2), -0.008 + 0.007 * bounce - 0.01 * shift * shift, 0.032 * shift],
    hipsTurn: [0.01 * bounce, 0.045 * wave(time, 1, 0.5), 0.022 * wave(time, 1, 1.2)],
    torsoTurn: [0.024 * breath - 0.024 * shift, 0.04 * wave(time, 1, 1.2), -0.014 * wave(time, 1, 1.2) + 0.01 * settle],
    neckTurn: [-0.02 * breath, -0.03 * wave(time, 1, 1.0), 0],
    headTurn: [0.018 * settle, -0.035 * wave(time, 1, 0.8), 0.02 * wave(time, 2, 2)],
    shoulderL: [0.055 * breath, 0.015 * settle + 0.03 * feels, 0],
    shoulderR: [0.055 * breath, -0.015 * settle, 0],
    wristL: [0.012 * settle, 0.018 * breath - 0.012 * feels, 0.022 * shift + 0.035 * feels],
    upperArmR: [0.035 * bounce, 0.03 * breath + 0.025 * settle, 0],
    forearmR: [0.05 * shift + 0.03 * wave(time, 3), 0, 0],
    knucklesL: [0, 0.06 * settle, 0],
    footTurnL: [0, 0, 0.03 * wave(time, 1, 1.2)],
    footTurnR: [0.04 * shift, 0, 0.03 * wave(time, 1, 1.2)],
  };
};

/** He has sunk into his knees with his chin on his chest, his whole back heaves, and his hands have grown heavy. */
const weary: Sway = (time) => {
  const breath = wave(time, 3) + 0.2 * wave(time, 6, 0.5);
  const late = wave(time, 3, -0.7);
  const roll = wave(time, 1, 0.4);
  return {
    hips: [0.034 * roll, -0.09 + 0.014 * breath, -0.02 + 0.014 * wave(time, 1, 1.8)],
    hipsTurn: [0.03, 0.02 * roll, 0.03 * roll],
    torsoTurn: [0.19 - 0.05 * breath, 0.02 * wave(time, 1, 1.2), 0.025 * wave(time, 1, 1)],
    neckTurn: [0.06 + 0.04 * late, -0.02 * roll, 0],
    headTurn: [-0.02 + 0.03 * late, -0.02 * roll, -0.04 * roll],
    shoulderL: [0.03 + 0.11 * breath, 0.06, 0],
    shoulderR: [0.03 + 0.11 * breath, 0.05, 0],
    wristL: [0.015 + 0.01 * roll, -0.14 + 0.03 * late, 0.015],
    upperArmR: [-0.02, -0.26 + 0.06 * late, 0],
    forearmR: [-0.48 + 0.05 * late, 0, 0],
    knucklesL: [0, -0.12, 0],
    footTurnL: [0, 0, 0.06 * roll],
    footTurnR: [-0.06, 0, 0.06 * roll],
    mouth: [0, 0.34 + 0.18 * late, 0],
    face: [0.3, 0.2, 0],
  };
};

export const IDLE: Idle = { still: STILL, fresh, weary, easy: EASY };
