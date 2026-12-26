import { swing, type Idle, type Sway } from '../../../character/motion/idle';
import type { PartialPose } from '../../../character/rig/pose';
import { EASY } from './moves/at-ease';

const STILL: PartialPose = {
  hips: [0, -0.006, 0], hipsTurn: [0, 0.014, 0], torsoTurn: [0, 0.019, 0.007], neckTurn: [0, -0.017, 0], headTurn: [0, -0.018, 0.009],
  shoulderL: [-0.009, 0.009, 0], shoulderR: [-0.009, -0.009, 0], wristL: [0.005, -0.005, 0.008], upperArmR: [0.013, -0.024, 0], forearmR: [-0.031, 0, 0],
};

/** He bounces on the balls of his feet, now more and now less, rocks from one to the other, bobs his head out of the way of nothing, and his hands ride along a little late. None of it keeps time with the rest. */
const fresh: Sway = (time) => {
  const lively = 0.72 + 0.28 * swing(time, 5.3, 0.7);
  const [bounce, late] = [lively * swing(time, 0.54), lively * swing(time, 0.54, -0.9)];
  const breath = swing(time, 2.3);
  const shift = 0.7 * swing(time, 3.1) + 0.4 * swing(time, 1.9, 0.8);
  const weave = swing(time, 2.7, 0.9) * (0.65 + 0.35 * swing(time, 4.3, 2));
  const turn = swing(time, 3.7, 0.5);
  return {
    hips: [0.024 * weave, -0.01 + 0.019 * bounce, 0.038 * shift],
    hipsTurn: [0.015 * bounce, 0.07 * turn, 0.028 * weave],
    torsoTurn: [-0.024 * bounce - 0.025 * breath - 0.02 * shift, 0.06 * swing(time, 3.7, -0.4), 0.045 * weave],
    neckTurn: [0.012 * breath, -0.06 * turn, -0.03 * weave],
    headTurn: [0.022 * late + 0.012 * breath, -0.06 * turn, -0.045 * weave],
    shoulderL: [0.045 * breath + 0.035 * late, 0.04 * swing(time, 2.9, 1.1), 0],
    shoulderR: [0.045 * breath + 0.035 * late, -0.04 * swing(time, 2.9, 1.1), 0],
    wristL: [0.022 * swing(time, 1.7, 1.1) + 0.014 * weave, 0.024 * late + 0.018 * swing(time, 2.1, 2.2), 0.024 * shift + 0.022 * swing(time, 2.9, 1)],
    upperArmR: [0.06 * swing(time, 1.7), 0.06 * late + 0.03 * breath, 0.06 * swing(time, 2.1)],
    forearmR: [0.08 * late + 0.06 * swing(time, 2.9), 0.08 * swing(time, 2.1), 0],
    knucklesL: [0.06 * swing(time, 2.1), 0.08 * swing(time, 1.7), 0],
    footTurnL: [0.012 + 0.024 * bounce - 0.012 * shift, 0, 0.04 * weave],
    footTurnR: [0.03 + 0.05 * bounce + 0.04 * shift, 0, 0.04 * weave],
  };
};

/** The bounce has gone out of him. He stands flat on his feet, bent over his own breath, and rolls from side to side. */
const weary: Sway = (time) => {
  const breath = swing(time, 1.2) + 0.2 * swing(time, 0.6, 0.6);
  const late = swing(time, 1.2, -0.8);
  const roll = 0.8 * swing(time, 4.3) + 0.4 * swing(time, 2.7, 1.4);
  return {
    hips: [0.034 * roll, -0.055 + 0.01 * breath, 0.02 * swing(time, 3.7, 1.3)],
    hipsTurn: [0.05, 0.04 * roll, 0.035 * roll],
    torsoTurn: [0.1 - 0.07 * breath, 0.04 * swing(time, 3.7, 1.2), 0.03 * swing(time, 4.3, 0.6)],
    neckTurn: [0.04 + 0.03 * late, -0.03 * roll, -0.02 * roll],
    headTurn: [0.02 + 0.03 * late, 0, -0.05 * roll],
    shoulderL: [0.02 + 0.09 * breath, 0.02, 0],
    shoulderR: [0.02 + 0.09 * breath, 0.02, 0],
    wristL: [0.02 + 0.012 * roll, -0.2 + 0.026 * late, 0.06],
    knucklesL: [0.2, -0.5, 0.1],
    upperArmR: [-0.45, -0.2 + 0.05 * late, 0],
    forearmR: [0.42 + 0.05 * late, 0, 0],
    footTurnL: [-0.04, 0, 0.05 * roll],
    footTurnR: [-0.14, 0, 0.05 * roll],
    mouth: [0, 0.3 + 0.16 * late, 0],
    face: [0.25, 0.22, 0],
  };
};

export const IDLE: Idle = { still: STILL, fresh, weary, easy: EASY };
