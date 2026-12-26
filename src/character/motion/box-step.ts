import { lerp, type Vec3 } from '../../geometry/sdf';
import { add, scale } from '../../geometry/vec';
import type { PartialPose, Pose } from '../rig/pose';
import { footsteps, type Course } from './courses';
import { createCycle, type Move } from './track';

/** What a step turns, as what it adds to his guard. */
type Turning = 'footTurnL' | 'footTurnR' | 'hipsTurn' | 'torsoTurn' | 'headTurn' | 'shoulderL' | 'shoulderR' | 'upperArmR' | 'forearmR';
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

/** One step of a walk, which goes on for as long as there is room for it. */
export interface Step extends Move {
  /** The same step where there is only room for a `share` of it. */
  shortened: (share: number) => Move;
}

/**
 * A boxer's quick step: one foot goes, the other is after it before that one is down, and he is back in his guard after every step.
 * His feet never cross, and they never get far enough apart to look like a lunge. A cycle is one step of each foot.
 */
export const createBoxStep = (guard: Pose, how: BoxStep): Step => ({ ...stepping(guard, how), shortened: (share) => stepping(guard, shorter(how, share)) });

/** A shorter step is quicker, lower and turns him less, or he would stamp on the spot. */
function shorter(how: BoxStep, share: number): BoxStep {
  const less = lerp(0.35, 1, share);
  const lower = ({ from, to, lift }: BoxStep['feet']['footL']) => ({ from, to, lift: lift * less });
  return {
    ...how,
    seconds: how.seconds * lerp(0.7, 1, share),
    step: how.step * share,
    sink: how.sink * less,
    sway: how.sway * less,
    lean: how.lean * less,
    feet: { footL: lower(how.feet.footL), footR: lower(how.feet.footR) },
    turns: how.turns.map(([when, turns]) => [when, Object.fromEntries(Object.entries(turns).map(([channel, turn]) => [channel, scale(turn, less)]))]),
  };
}

function stepping(guard: Pose, how: BoxStep): Move {
  const { seconds, step, turns } = how;
  const shift = weightShift(how);
  const turnedBy = (by: Turns): PartialPose => Object.fromEntries(Object.entries(by).map(([channel, turn]) => [channel, add(guard[channel as Turning], turn)]));
  const coursing = (foot: 'footL' | 'footR'): Course => {
    const { from, to, lift } = how.feet[foot];
    return footsteps(guard[foot], [{ from: from * seconds, to: to * seconds, at: add(guard[foot], [0, 0, step]), lift }]);
  };
  return createCycle(guard, seconds, turns.map(([share, by]) => ({ time: share * seconds, pose: turnedBy(by) })), step, {
    hips: (time) => add(guard.hips, shift(time)),
    // The hand he guards with is carried along.
    wristL: (time) => {
      const [sideways, height, along] = shift(time);
      return add(guard.wristL, [sideways * 0.6, height * 0.5, along + how.lean]);
    },
    footL: coursing('footL'),
    footR: coursing('footR'),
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
