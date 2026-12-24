import type { Vec3 } from '../../../../geometry/sdf';
import type { PartialPose } from '../../../../character/rig/pose';
import { footsteps, type Course } from '../../../../character/motion/courses';
import { GUARD } from '../guard';
import { createCycle } from '../../../../character/motion/track';

/**
 * A boxer's step-and-drag: one foot reaches out, his weight goes onto it, and the other is drawn up behind, so he
 * is back in his guard after every step and his feet never cross. A cycle is one step of each foot.
 */
const FORWARD = { seconds: 0.3, step: 0.48 };
const BACK = { seconds: 0.31, step: -0.4 };

type Turning = 'footTurnL' | 'footTurnR' | 'hipsTurn' | 'torsoTurn' | 'headTurn' | 'upperArmR';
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
  /** How far ahead of his hips his guard is carried because he leans that way, in metres. */
  lean: number;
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
      return plus(GUARD.wristL, [sideways * 0.6, height * 0.5, along + weight.lean]);
    },
  };
}

/** Turns he makes at some share of a cycle. */
type Turns = readonly (readonly [share: number, turns: Partial<Record<Turning, Vec3>>])[];

const cycleOf = (weight: Weight, turns: Turns, feet: { footL: Course; footR: Course }) =>
  createCycle(GUARD, weight.seconds, turns.map(([share, by]) => ({ time: share * weight.seconds, pose: offGuard(by) })), weight.step, { ...carried(weight), ...feet });

/** One foot's step in a cycle: from and to are shares of it. */
const stepping = ({ seconds, step }: Pick<Weight, 'seconds' | 'step'>, foot: Vec3, from: number, to: number, lift: number): Course =>
  footsteps(foot, [{ from: from * seconds, to: to * seconds, at: onwards(foot, step), lift }]);

/** He drives off the back foot, falls onto the lead one, and the back foot snaps up behind it on its toes. */
export const WALK_FORWARD = cycleOf({ ...FORWARD, falls: 0.42, surge: 0.45, sink: 0.03, sway: 0.012, lean: 0.045 }, [
  [0, { footTurnL: [0, 0, 0], footTurnR: [0.12, 0, 0] }],
  [0.22, { footTurnL: [-0.22, 0.03, 0], hipsTurn: [0.05, -0.06, 0.02], torsoTurn: [0.05, 0.05, -0.012], headTurn: [-0.05, 0, 0] }],
  [0.42, { footTurnR: [0.62, 0.02, 0] }],
  [0.5, { footTurnL: [0, 0, 0], upperArmR: [0.04, -0.04, 0] }],
  [0.74, { hipsTurn: [0.07, 0.06, -0.016], torsoTurn: [0.03, -0.04, 0.014], headTurn: [-0.05, 0, 0] }],
  [0.98, { footTurnR: [0.12, 0, 0], upperArmR: [0, 0, 0] }],
], { footL: stepping(FORWARD, GUARD.footL, 0.0, 0.5, 0.055), footR: stepping(FORWARD, GUARD.footR, 0.38, 0.97, 0.03) });

/** He pushes off the lead foot, the back one reaches behind him with its toe, and the lead heel is pulled in low. More upright than on the way in. */
export const WALK_BACK = cycleOf({ ...BACK, falls: 0.44, surge: 0.4, sink: 0.03, sway: -0.014, lean: -0.03 }, [
  [0, { footTurnR: [0, 0, 0], upperArmR: [0, 0, 0], footTurnL: [0, 0, 0] }],
  [0.24, { footTurnR: [0.45, 0, 0], hipsTurn: [-0.04, -0.07, -0.018], torsoTurn: [-0.07, 0.06, 0.016], headTurn: [0.06, 0, 0] }],
  [0.42, { footTurnL: [0.25, 0, 0] }],
  [0.52, { upperArmR: [-0.04, 0.04, 0] }],
  [0.58, { footTurnR: [0, 0, 0] }],
  [0.74, { footTurnL: [-0.16, 0.03, 0], hipsTurn: [-0.01, 0.04, 0.012], torsoTurn: [-0.05, -0.03, -0.01], headTurn: [0.06, 0, 0] }],
  [0.97, { footTurnL: [0, 0, 0] }],
], { footR: stepping(BACK, GUARD.footR, 0.0, 0.5, 0.045), footL: stepping(BACK, GUARD.footL, 0.38, 0.97, 0.026) });
