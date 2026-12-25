import type { Force, Zone } from '../../fight/presence';
import type { Vec3 } from '../../geometry/sdf';
import type { Channel, PartialPose, Pose } from '../rig/pose';
import type { Stance } from './act';
import { footsteps, type Course } from './courses';
import { guardOnChest } from './thrown-leg';
import type { Move } from './track';

/** The ways he can reel from a blow. */
export const REELS = ['head-light', 'head-heavy', 'body-light', 'body-heavy'] as const;
export type ReelName = (typeof REELS)[number];

/** A blow as he feels it. */
export interface Blow {
  zone: Zone;
  force: Force;
  /** The way it was going, one metre long, as his poses see it: to his left, up, and the way he faces. */
  way: Vec3;
}

/** One that comes level from right in front of him. */
export const STRAIGHT_AT_HIM: Vec3 = [0, 0, -1];

export interface Reel {
  /** How far it throws him back, in metres. */
  push: number;
  /** All of him, from the blow until he is back as he was, `travel` metres further on. `way` is the way the blow was going. */
  create: (travel: number, way: Vec3) => Move;
}

/** On his feet, and down. */
export type Reels = Record<ReelName, Record<Exclude<Stance, 'airborne'>, Reel>>;

export function reelFrom(reels: Reels, { zone, force }: Blow, stance: Stance): Reel {
  const name = `${zone === 'head' ? 'head' : 'body'}-${force}` as const;
  return reels[name][stance === 'low' ? 'low' : 'standing'];
}

/** What a blow of full strength adds to how he stands: one straight at him, one going to his left, and one from above. One the other way does the opposite. */
export interface Knock {
  straight: PartialPose;
  across?: PartialPose;
  down?: PartialPose;
}

/** `base` as a blow that goes `way` leaves it. Only what the knock names is in it. */
export function knocked(base: Pose, { straight, across = {}, down = {} }: Knock, [toLeft, up, ahead]: Vec3): PartialPose {
  const parts = [[straight, -ahead], [across, toLeft], [down, -up]] as const;
  const named = new Set(parts.flatMap(([part]) => Object.keys(part) as Channel[]));
  return Object.fromEntries([...named].map((channel) => {
    const along = (axis: 0 | 1 | 2) => parts.reduce((sum, [part, share]) => sum + share * (part[channel]?.[axis] ?? 0), base[channel][axis]);
    return [channel, [along(0), along(1), along(2)]];
  }));
}

/** One step back on the way: which foot, when, how much of the way it has gone by then, and how high it is carried, in metres. */
export interface Stagger {
  foot: 'footL' | 'footR';
  from: number;
  to: number;
  share: number;
  lift: number;
}

/** His feet as they catch him, `travel` metres in all. */
export function staggering(base: Pose, travel: number, steps: readonly Stagger[]): Record<'footL' | 'footR', Course> {
  const stepsOf = (foot: 'footL' | 'footR') => footsteps(base[foot], steps.filter((step) => step.foot === foot).map(({ from, to, share, lift }) => {
    const [x, y, z] = base[foot];
    return { from, to, lift, at: [x, y, z + share * travel] };
  }));
  return { footL: stepsOf('footL'), footR: stepsOf('footR') };
}

/** `move` with the hand he guards with going wherever his chest does, moved by `off` as his chest sees it. */
export function withHandOnChest(base: Pose, move: Move, off: Course): Move {
  return { ...move, sample: (time) => guardOnChest(move.sample(time), base, off(time)) };
}
