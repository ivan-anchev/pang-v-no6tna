import { wave, type Idle, type Sway } from '../../../character/motion/idle';
import type { PartialPose } from '../../../character/rig/pose';
import { EASY } from './moves/at-ease';

const STILL: PartialPose = {
  hips: [0, -0.006, 0], hipsTurn: [0, 0.014, 0], torsoTurn: [0, 0.019, 0.007], neckTurn: [0, -0.017, 0], headTurn: [0, -0.018, 0.009],
  shoulderL: [-0.009, 0.009, 0], shoulderR: [-0.009, -0.009, 0], wristL: [0.005, -0.005, 0.008], upperArmR: [0.013, -0.024, 0], forearmR: [-0.031, 0, 0],
};

/** He bounces in his knees the whole time, rocks from one foot to the other so that the heel behind him comes up and goes down again, bobs his head out of the way of nothing, and his hands ride along a little late. */
const fresh: Sway = (time) => {
  const bounce = wave(time, 8);
  const late = wave(time, 8, -0.9);
  const breath = wave(time, 2);
  const shift = wave(time, 1) + 0.4 * wave(time, 3, 0.8);
  const weave = wave(time, 2, 0.9) * (0.6 + 0.4 * wave(time, 1, 2));
  const settle = wave(time, 3, 1.1);
  return {
    hips: [0.014 * weave, -0.008 + 0.017 * bounce, 0.031 * shift],
    hipsTurn: [0.012 * bounce, 0.045 * wave(time, 1, 0.5), 0.02 * weave],
    torsoTurn: [-0.02 * bounce + 0.014 * breath, 0.035 * wave(time, 1, 1.2), 0.03 * weave],
    neckTurn: [-0.01 * breath, -0.035 * wave(time, 1, 1), -0.02 * weave],
    headTurn: [0.016 * late, -0.03 * wave(time, 1, 0.8), -0.03 * weave],
    shoulderL: [0.03 * breath + 0.024 * late, 0.02 * settle, 0],
    shoulderR: [0.03 * breath + 0.024 * late, -0.02 * settle, 0],
    wristL: [0.012 * settle + 0.012 * weave, 0.02 * late + 0.01 * wave(time, 2, 2.2), 0.018 * shift + 0.014 * wave(time, 2, 1)],
    upperArmR: [0.03 * settle, 0.05 * late, 0],
    forearmR: [0.07 * late, 0, 0],
    footTurnL: [0, 0, 0.02 * weave],
    footTurnR: [0.035 * shift, 0, 0.02 * weave],
  };
};

/** The bounce has gone out of him. He stands flat on his feet, bent over his own breath, and rolls from side to side. */
const weary: Sway = (time) => {
  const breath = wave(time, 4) + 0.2 * wave(time, 8, 0.6);
  const late = wave(time, 4, -0.8);
  const roll = wave(time, 1) + 0.35 * wave(time, 2, 1.4);
  return {
    hips: [0.034 * roll, -0.065 + 0.01 * breath, -0.012 + 0.012 * wave(time, 1, 1.3)],
    hipsTurn: [0.06, 0.03 * roll, 0.035 * roll],
    torsoTurn: [0.24 - 0.065 * breath, 0.03 * wave(time, 1, 1.2), 0.03 * wave(time, 1, 0.6)],
    neckTurn: [0.05 + 0.03 * late, -0.03 * roll, -0.02 * roll],
    headTurn: [-0.05 + 0.03 * late, 0, -0.05 * roll],
    shoulderL: [0.05 + 0.09 * breath, 0.02, 0],
    shoulderR: [0.05 + 0.09 * breath, 0.02, 0],
    wristL: [0.01 * roll, -0.16 + 0.026 * late, -0.02],
    upperArmR: [0.02, 0.04 + 0.05 * late, 0],
    forearmR: [0.05 + 0.05 * late, 0, 0],
    footTurnL: [0, 0, 0.05 * roll],
    footTurnR: [-0.1, 0, 0.05 * roll],
    mouth: [0, 0.3 + 0.16 * late, 0],
    face: [0.25, 0.22, 0],
  };
};

export const IDLE: Idle = { still: STILL, fresh, weary, easy: EASY };
