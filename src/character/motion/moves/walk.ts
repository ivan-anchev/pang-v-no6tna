import type { Vec3 } from '../../../geometry/sdf';
import type { PartialPose } from '../../rig/pose';
import { footsteps, type Course } from '../courses';
import { GUARD } from '../guard';
import { createCycle } from '../track';

/**
 * A boxer's step-and-drag: one foot reaches out, his weight goes onto it, and the other is drawn up behind, so he
 * is back in his guard after every step and his feet never cross. A cycle is one step of each foot.
 */
const FORWARD = { seconds: 0.54, step: 0.24 };
const BACK = { seconds: 0.6, step: -0.2 };

type Turning = 'footTurnL' | 'footTurnR' | 'hipsTurn' | 'torsoTurn' | 'upperArmR';
const offGuard = (turns: Partial<Record<Turning, Vec3>>): PartialPose =>
  Object.fromEntries(Object.entries(turns).map(([channel, by]) => [channel, plus(GUARD[channel as Turning], by)]));

const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const onwards = (foot: Vec3, distance: number): Vec3 => plus(foot, [0, 0, distance]);

interface Weight {
  seconds: number;
  step: number;
  /** When in the cycle he falls onto the foot that led, from 0 to 1. */
  falls: number;
  /** How unevenly he travels: 0 glides, 1 comes to a stop between steps. */
  surge: number;
  /** How far he sinks as he lands, and sways towards the foot he stands on, in metres. */
  sink: number;
  sway: number;
}

/** His trunk is always on its way, faster as he falls onto the leading foot and slower while the other catches up. */
function weightShift({ seconds, step, falls, surge, sink, sway }: Weight): Course {
  const turn = 2 * Math.PI;
  return (time) => {
    const share = time / seconds;
    const along = share + (surge / turn) * (Math.sin(turn * (share - falls)) + Math.sin(turn * falls));
    return [sway * Math.sin(turn * (share - falls)), -sink * (0.5 + 0.5 * Math.cos(turn * (share - falls - 0.12))), step * along];
  };
}

/** The weight shift as his hips make it, and the hand he guards with, which is carried along. */
function carried(weight: Weight): { hips: Course; wristL: Course } {
  const shift = weightShift(weight);
  return {
    hips: (time) => plus(GUARD.hips, shift(time)),
    wristL: (time) => {
      const [sideways, height, along] = shift(time);
      return plus(GUARD.wristL, [sideways * 0.6, height * 0.5, along]);
    },
  };
}

/** The lead foot reaches, he falls onto it, and the back foot is dragged up on its toes. */
export const WALK_FORWARD = createCycle(GUARD, FORWARD.seconds, [
  { time: 0, pose: offGuard({ footTurnL: [0, 0, 0] }) },
  { time: 0.12, pose: offGuard({ footTurnL: [-0.16, 0.03, 0], hipsTurn: [0.02, -0.05, 0.015], torsoTurn: [0.02, 0.04, -0.01] }) },
  { time: 0.25, pose: offGuard({ footTurnL: [0, 0, 0] }) },
  { time: 0.28, pose: offGuard({ footTurnR: [0.34, 0.02, 0], upperArmR: [0.03, -0.03, 0] }) },
  { time: 0.39, pose: offGuard({ hipsTurn: [0.03, 0.05, -0.012], torsoTurn: [0.01, -0.03, 0.012] }) },
  { time: 0.52, pose: offGuard({ footTurnR: [0, 0, 0], upperArmR: [0, 0, 0] }) },
], FORWARD.step, {
  ...carried({ ...FORWARD, falls: 0.42, surge: 0.7, sink: 0.022, sway: 0.014 }),
  footL: footsteps(GUARD.footL, [{ from: 0.01, to: 0.225, at: onwards(GUARD.footL, FORWARD.step), lift: 0.042 }]),
  footR: footsteps(GUARD.footR, [{ from: 0.265, to: 0.505, at: onwards(GUARD.footR, FORWARD.step), lift: 0.018 }]),
});

/** The back foot feels behind him with its toe, he sits back onto it, and the lead heel is pulled in low. Slower, and more upright. */
export const WALK_BACK = createCycle(GUARD, BACK.seconds, [
  { time: 0, pose: offGuard({ footTurnR: [0, 0, 0], upperArmR: [0, 0, 0] }) },
  { time: 0.15, pose: offGuard({ footTurnR: [0.4, 0, 0], hipsTurn: [-0.03, -0.06, -0.015], torsoTurn: [-0.05, 0.05, 0.015] }) },
  { time: 0.3, pose: offGuard({ footTurnL: [0, 0, 0], upperArmR: [-0.03, 0.03, 0] }) },
  { time: 0.36, pose: offGuard({ footTurnR: [0, 0, 0] }) },
  { time: 0.43, pose: offGuard({ footTurnL: [-0.18, 0.03, 0], hipsTurn: [0, 0.03, 0.01], torsoTurn: [-0.03, -0.02, -0.008] }) },
  { time: 0.57, pose: offGuard({ footTurnL: [0, 0, 0] }) },
], BACK.step, {
  ...carried({ ...BACK, falls: 0.46, surge: 0.6, sink: 0.024, sway: -0.016 }),
  footR: footsteps(GUARD.footR, [{ from: 0.01, to: 0.26, at: onwards(GUARD.footR, BACK.step), lift: 0.034 }]),
  footL: footsteps(GUARD.footL, [{ from: 0.31, to: 0.555, at: onwards(GUARD.footL, BACK.step), lift: 0.02 }]),
});
