import type { Vec3 } from '../../geometry/sdf';
import type { PartialPose, Pose } from '../rig/pose';
import { footsteps, type Course } from './courses';
import { createCycle, type Move } from './track';

/** What a step turns, as what it adds to his guard. */
type Turning = 'footTurnL' | 'footTurnR' | 'hipsTurn' | 'torsoTurn' | 'headTurn' | 'upperArmR';
type Turns = Partial<Record<Turning, Vec3>>;

export interface BoxStep {
  seconds: number;
  /** How far a cycle carries him, in metres. */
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
  /** When in the cycle each foot steps, and how high it is carried, in metres. */
  feet: Record<'footL' | 'footR', { from: number; to: number; lift: number }>;
  /** Turns he makes at some share of the cycle. */
  turns: readonly (readonly [share: number, turns: Turns])[];
}

const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/**
 * A boxer's step-and-drag: one foot reaches out, his weight goes onto it, and the other is drawn up behind, so he
 * is back in his guard after every step and his feet never cross. A cycle is one step of each foot.
 */
export function createBoxStep(guard: Pose, how: BoxStep): Move {
  const { seconds, step, turns } = how;
  const shift = weightShift(how);
  const turnedBy = (by: Turns): PartialPose => Object.fromEntries(Object.entries(by).map(([channel, turn]) => [channel, plus(guard[channel as Turning], turn)]));
  const stepping = (foot: 'footL' | 'footR'): Course => {
    const { from, to, lift } = how.feet[foot];
    return footsteps(guard[foot], [{ from: from * seconds, to: to * seconds, at: plus(guard[foot], [0, 0, step]), lift }]);
  };
  return createCycle(guard, seconds, turns.map(([share, by]) => ({ time: share * seconds, pose: turnedBy(by) })), step, {
    hips: (time) => plus(guard.hips, shift(time)),
    // The hand he guards with is carried along.
    wristL: (time) => {
      const [sideways, height, along] = shift(time);
      return plus(guard.wristL, [sideways * 0.6, height * 0.5, along + how.lean]);
    },
    footL: stepping('footL'),
    footR: stepping('footR'),
  });
}

/** His trunk is always on its way, faster as he falls onto the leading foot and slower while the other catches up. */
function weightShift({ seconds, step, falls, surge, sink, sway }: BoxStep): Course {
  const turn = 2 * Math.PI;
  return (time) => {
    const share = time / seconds;
    const along = share + (surge / turn) * (Math.sin(turn * (share - falls)) + Math.sin(turn * falls));
    return [sway * Math.sin(turn * (share - falls)), -sink * (0.5 + 0.5 * Math.cos(turn * (share - falls - 0.12))), step * along];
  };
}
