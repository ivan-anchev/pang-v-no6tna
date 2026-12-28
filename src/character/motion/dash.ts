import { lerp, type Vec3 } from '../../geometry/sdf';
import { add, scale } from '../../geometry/vec';
import type { Channel, PartialPose, Pose } from '../rig/pose';
import type { Step } from './box-step';
import { footsteps } from './courses';
import { courseThrough, createMove, type Move } from './track';

/** How far into a dash forward he can strike out of it, in seconds. */
export const STRIKES_FROM = 0.15;

/** A foot's one stride: when it leaves the floor and when it is down again, in seconds, and how high it is carried, in metres. */
interface Stride {
  from: number;
  to: number;
  lift: number;
}

export interface Dash {
  seconds: number;
  /** How far it takes him, in metres: less than nothing for one away from the other man. */
  metres: number;
  /** How much of the way his weight has gone by a moment of it, and how far that is above where he carries it in his guard, in metres. */
  weight: readonly (readonly [at: number, share: number, up: number])[];
  feet: Record<'footL' | 'footR', Stride>;
  /** How he turns on the way, as what it adds to his guard. */
  turns: readonly (readonly [at: number, turns: PartialPose])[];
}

/** One quick burst in or away, from his guard to his guard. Each foot is off the floor once, and stands wherever it comes down. */
export const createDash = (guard: Pose, dash: Dash): Step => ({ ...dashing(guard, dash, 1), shortened: (share) => dashing(guard, dash, share) });

/** Where there is only room for a `share` of it he is through with it sooner, and does less of everything. */
function dashing(guard: Pose, { seconds, metres, weight, feet, turns }: Dash, share: number): Move {
  const [pace, less, travel] = [lerp(0.7, 1, share), lerp(0.35, 1, share), metres * share];
  const over = seconds * pace;
  const carried = (at: Vec3) => courseThrough([[0, at], ...weight.map(([time, gone, up]) => [time * pace, add(at, [0, up * less, gone * travel])] as const), [over, add(at, [0, 0, travel])]]);
  const strides = (foot: 'footL' | 'footR') => {
    const { from, to, lift } = feet[foot];
    return footsteps(guard[foot], [{ from: from * pace, to: to * pace, at: add(guard[foot], [0, 0, travel]), lift: lift * less }]);
  };
  const turned = (by: PartialPose) => Object.fromEntries((Object.entries(by) as [Channel, Vec3][]).map(([channel, turn]) => [channel, add(guard[channel], scale(turn, less))]));
  return createMove(guard, over, turns.map(([at, by]) => ({ time: at * pace, pose: turned(by) })), travel, {
    hips: carried(guard.hips),
    // The hand he guards with is carried along.
    wristL: carried(guard.wristL),
    footL: strides('footL'),
    footR: strides('footR'),
  });
}
