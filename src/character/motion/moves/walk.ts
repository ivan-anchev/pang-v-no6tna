import type { Vec3 } from '../../../geometry/sdf';
import type { PartialPose } from '../../rig/pose';
import { GUARD } from '../guard';
import { createCycle } from '../track';

/**
 * A boxer's step-and-drag: one foot reaches out, his weight goes onto it, and the other is drawn up behind, so he
 * is back in his guard after every step and his feet never cross. A cycle is one step of each foot.
 */
const FORWARD_STEP = 0.24;
const BACK_STEP = -0.2;

const offGuard = (channel: 'hips' | 'wristL' | 'footL' | 'footR' | 'footTurnL' | 'footTurnR' | 'hipsTurn' | 'torsoTurn' | 'upperArmR', by: Vec3): PartialPose => {
  const at = GUARD[channel];
  return { [channel]: [at[0] + by[0], at[1] + by[1], at[2] + by[2]] };
};

/** His trunk moves over his feet, with the guarding hand carried along. */
const weightAt = (sideways: number, height: number, along: number): PartialPose => ({
  ...offGuard('hips', [sideways, height, along]),
  ...offGuard('wristL', [sideways * 0.6, height * 0.5, along]),
});

/** The lead foot reaches, he falls onto it, and the back foot is dragged up on its toes. */
export const WALK_FORWARD = createCycle(GUARD, 0.54, [
  { time: 0.0, pose: { ...weightAt(-0.012, -0.004, 0.012), ...offGuard('footL', [0, 0, 0]), ...offGuard('footTurnL', [0, 0, 0]) } },
  { time: 0.015, pose: { ...offGuard('footL', [0, 0, 0]) } },
  { time: 0.07, pose: { ...offGuard('footL', [0.001, 0.02, FORWARD_STEP * 0.12]) } },
  { time: 0.12, pose: { ...offGuard('footL', [0.004, 0.042, FORWARD_STEP * 0.55]), ...offGuard('footTurnL', [-0.16, 0.03, 0]), ...offGuard('hipsTurn', [0.02, -0.05, 0.015]), ...offGuard('torsoTurn', [0.02, 0.04, -0.01]) } },
  { time: 0.15, pose: weightAt(-0.004, 0.006, FORWARD_STEP * 0.36) },
  { time: 0.18, pose: { ...offGuard('footL', [0, 0.012, FORWARD_STEP * 0.95]) } },
  { time: 0.21, pose: { ...offGuard('footL', [0, 0, FORWARD_STEP]), ...offGuard('footTurnL', [-0.05, 0, 0]), ...offGuard('footR', [0, 0, 0]), ...offGuard('footTurnR', [0.3, 0, 0]) } },
  { time: 0.25, pose: { ...offGuard('footTurnL', [0, 0, 0]) } },
  { time: 0.27, pose: { ...weightAt(0.016, -0.02, FORWARD_STEP * 0.72), ...offGuard('footR', [0, 0, 0]), ...offGuard('upperArmR', [0.03, -0.03, 0]) } },
  { time: 0.33, pose: { ...offGuard('footR', [0.001, 0.012, FORWARD_STEP * 0.16]) } },
  { time: 0.38, pose: { ...offGuard('footR', [0.006, 0.016, FORWARD_STEP * 0.6]), ...offGuard('footTurnR', [0.36, 0.04, 0]), ...offGuard('hipsTurn', [0.03, 0.05, -0.012]), ...offGuard('torsoTurn', [0.01, -0.03, 0.012]) } },
  { time: 0.43, pose: weightAt(0.008, -0.012, FORWARD_STEP * 0.93) },
  { time: 0.445, pose: { ...offGuard('footR', [0.001, 0.009, FORWARD_STEP * 0.94]) } },
  { time: 0.48, pose: { ...offGuard('footL', [0, 0, FORWARD_STEP]), ...offGuard('footR', [0, 0, FORWARD_STEP]), ...offGuard('footTurnR', [0.02, 0, 0]), ...offGuard('upperArmR', [0, 0, 0]) } },
], FORWARD_STEP);

/** The back foot feels behind him with its toe, he sits back onto it, and the lead heel is pulled in low. Slower, and more upright. */
export const WALK_BACK = createCycle(GUARD, 0.6, [
  { time: 0.0, pose: { ...weightAt(0.014, -0.004, -0.006), ...offGuard('footR', [0, 0, 0]), ...offGuard('footTurnR', [0, 0, 0]) } },
  { time: 0.04, pose: { ...offGuard('footR', [0, 0, 0]), ...offGuard('torsoTurn', [-0.03, 0, 0]) } },
  { time: 0.075, pose: { ...offGuard('footR', [-0.001, 0.016, BACK_STEP * 0.08]) } },
  { time: 0.15, pose: { ...offGuard('footR', [-0.004, 0.034, BACK_STEP * 0.58]), ...offGuard('footTurnR', [0.42, 0, 0]), ...offGuard('hipsTurn', [-0.03, -0.06, -0.015]), ...offGuard('torsoTurn', [-0.05, 0.05, 0.015]) } },
  { time: 0.17, pose: weightAt(0.006, 0.004, BACK_STEP * 0.26) },
  { time: 0.225, pose: { ...offGuard('footR', [0, 0.01, BACK_STEP * 0.98]) } },
  { time: 0.25, pose: { ...offGuard('footR', [0, 0, BACK_STEP]), ...offGuard('footTurnR', [0.3, 0, 0]), ...offGuard('footL', [0, 0, 0]), ...offGuard('footTurnL', [0, 0, 0]) } },
  { time: 0.33, pose: { ...weightAt(-0.02, -0.024, BACK_STEP * 0.66), ...offGuard('footL', [0, 0, 0]), ...offGuard('footTurnL', [-0.2, 0, 0]), ...offGuard('footTurnR', [0.02, 0, 0]), ...offGuard('upperArmR', [-0.03, 0.03, 0]) } },
  { time: 0.38, pose: { ...offGuard('footL', [0, 0.012, BACK_STEP * 0.15]) } },
  { time: 0.43, pose: { ...offGuard('footL', [0, 0.018, BACK_STEP * 0.6]), ...offGuard('footTurnL', [-0.18, 0.03, 0]), ...offGuard('hipsTurn', [0, 0.03, 0.01]), ...offGuard('torsoTurn', [-0.04, -0.02, -0.008]) } },
  { time: 0.48, pose: weightAt(-0.008, -0.012, BACK_STEP * 0.95) },
  { time: 0.505, pose: { ...offGuard('footL', [0, 0.009, BACK_STEP * 0.95]) } },
  { time: 0.54, pose: { ...offGuard('footL', [0, 0, BACK_STEP]), ...offGuard('footR', [0, 0, BACK_STEP]), ...offGuard('footTurnL', [-0.03, 0, 0]), ...offGuard('upperArmR', [0, 0, 0]) } },
], BACK_STEP);
