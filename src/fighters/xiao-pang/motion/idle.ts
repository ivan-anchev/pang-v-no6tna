import { swing, type Idle, type Sway } from '../../../character/motion/idle';
import type { PartialPose } from '../../../character/rig/pose';
import { EASY } from './moves/at-ease';

const STILL: PartialPose = {
  hips: [0, -0.001, 0], hipsTurn: [0.003, 0.014, 0], torsoTurn: [0, 0.023, 0.007], neckTurn: [0, -0.017, 0], headTurn: [0.011, -0.018, 0.011],
  shoulderL: [0, 0.009, 0], shoulderR: [0, -0.009, 0], wristL: [0.005, 0.006, 0.01], upperArmR: [0.011, 0.013, 0], knucklesL: [0, 0.027, 0],
};

/** He breathes from the belly, rocks his weight from one leg to the other, gives in his knees, and feels for his distance with the hand in front. None of it keeps time with the rest. */
const fresh: Sway = (time) => {
  const [breath, bounce, late] = [swing(time, 2.9), swing(time, 0.94, 0.6) * (0.75 + 0.25 * swing(time, 5.3)), swing(time, 0.94, -0.4)];
  const shift = 0.75 * swing(time, 3.7) + 0.35 * swing(time, 6.1, 2.1);
  const [side, turn] = [swing(time, 4.6, 1.2), swing(time, 4.1, 0.5)];
  const feels = Math.max(0, swing(time, 3.3, 2.4)) ** 3;
  return {
    hips: [0.022 * side, -0.006 + 0.011 * bounce - 0.012 * shift * shift, 0.04 * shift],
    hipsTurn: [0.012 * bounce, 0.06 * turn, 0.03 * side],
    torsoTurn: [-0.04 * breath - 0.035 * shift, 0.05 * swing(time, 4.1, -0.3), -0.024 * side + 0.012 * late],
    neckTurn: [0.02 * breath, -0.05 * turn, 0],
    headTurn: [0.02 * breath + 0.022 * late, -0.05 * turn, 0.025 * swing(time, 2.6, 2)],
    shoulderL: [0.07 * breath + 0.02 * late, 0.03 * swing(time, 2.6) + 0.04 * feels, 0],
    shoulderR: [0.07 * breath + 0.02 * late, -0.03 * swing(time, 2.6), 0],
    wristL: [0.02 * swing(time, 2.6, 1.1), 0.02 * breath + 0.013 * late - 0.012 * feels, 0.026 * shift + 0.05 * feels],
    upperArmR: [0.045 * swing(time, 2.2, 0.4), 0.05 * breath + 0.03 * late, 0.05 * swing(time, 3.1)],
    forearmR: [0.06 * shift + 0.07 * swing(time, 1.9, 2), 0.06 * swing(time, 3.1), 0],
    knucklesL: [0.05 * swing(time, 2.2), 0.07 * swing(time, 1.9), 0],
    footTurnL: [0.012 - 0.02 * Math.min(0.6, shift), 0, 0.05 * side],
    footTurnR: [0.03 + 0.05 * shift, 0, 0.05 * side],
  };
};

/** He has sunk into his knees with his chin on his chest, his whole back heaves, and his hands have grown heavy. */
const weary: Sway = (time) => {
  const breath = swing(time, 1.6) + 0.2 * swing(time, 0.8, 0.5);
  const late = swing(time, 1.6, -0.7);
  const roll = 0.8 * swing(time, 4.8, 0.4) + 0.3 * swing(time, 3.1);
  return {
    hips: [0.034 * roll, -0.075 + 0.014 * breath, -0.005 + 0.02 * swing(time, 4.1, 1.8)],
    hipsTurn: [0.03, 0.03 * roll, 0.03 * roll],
    torsoTurn: [0.07 - 0.06 * breath, 0.03 * swing(time, 4.1, 1.2), 0.025 * swing(time, 4.8, 1)],
    neckTurn: [0.05 + 0.04 * late, -0.02 * roll, 0],
    headTurn: [0.02 + 0.03 * late, -0.02 * roll, -0.04 * roll],
    shoulderL: [0.11 * breath, 0.04, 0],
    shoulderR: [0.11 * breath, 0.02, 0],
    wristL: [0.04 + 0.012 * roll, -0.19 + 0.03 * late, 0.08],
    upperArmR: [-0.4, -0.26 + 0.06 * late, 0],
    forearmR: [0.3 + 0.05 * late, 0, 0],
    knucklesL: [0.2, -0.5, 0.1],
    footTurnL: [0, 0, 0.06 * roll],
    footTurnR: [-0.08, 0, 0.06 * roll],
    mouth: [0, 0.34 + 0.18 * late, 0],
    face: [0.3, 0.2, 0],
  };
};

export const IDLE: Idle = { still: STILL, fresh, weary, easy: EASY };
