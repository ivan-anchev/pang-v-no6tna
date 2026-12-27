import { Vector3 } from 'three';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { blend } from '../../geometry/vec';
import { handTowards } from '../../character/motion/on-chest';
import { courseThrough } from '../../character/motion/track';
import { guardOnChest } from '../../character/motion/thrown-leg';
import { armsAcross } from '../../character/rig/loose-arms';
import { backOnChest } from '../../character/motion/on-chest';
import type { ArmJoints } from '../../character/rig/arm';
import { combinePoses, type Pose } from '../../character/rig/pose';
import { BIND_JOINTS } from '../../character/rig/skeleton';
import { chestPlace } from '../../character/rig/trunk';

/* What both throws are made of: courses through the air, and a man who is thrown along them. */

/** One number over time, through some values, at rest at the first and the last. */
export function curve(...keys: readonly (readonly [time: number, value: number])[]): (time: number) => number {
  const course = courseThrough(keys.map(([time, value]) => [time, [value, 0, 0]]));
  return (time) => course(time)[0];
}

/** The way through the air from one place to another in so many seconds, for something that is pulled down so hard, in metres a second squared. It sets off faster than it lands by twice `slowed` of what it does on the whole. */
export function arc(from: Vec3, to: Vec3, seconds: number, gravity: number, slowed = 0): (time: number) => Vec3 {
  const up = (to[1] - from[1]) / seconds + (gravity * seconds) / 2;
  return (time) => {
    const share = time / seconds;
    const [x, , z] = blend(from, to, share + slowed * share * (1 - share));
    return [x, from[1] + up * time - (gravity * time ** 2) / 2, z];
  };
}

/** How a man who is thrown gets where he comes to rest: how far of his way he has got as he comes down, and once he has bounced, how much further than usual from where he will stand he then lies, in metres, and how short of room he is for all of it, from 0 to 1. */
export interface Sent { lands: number; bounced: number; further: number; short: number }
/** Nearly all of his way in the air: that is how he goes when there is next to no way for him. */
const STRAIGHT_DOWN = { lands: 0.9, bounced: 0.97 };

/**
 * How he is sent off when he gets up `nearer`, by a throw that `sends` him so far away where there is room for it. Near the end of the
 * stage there is less, and he would come down at the feet of the other with all his speed gone. So he slides less there, and lies up
 * to `most` metres further on than usual, from where he comes forward again as he gets up.
 */
export function sentOff(nearer: number, sends: number, { lands, bounced }: Pick<Sent, 'lands' | 'bounced'>, most: number): Sent {
  const short = clamp((nearer - sends) / -sends, 0, 1);
  return { lands: lerp(lands, STRAIGHT_DOWN.lands, short), bounced: lerp(bounced, STRAIGHT_DOWN.bounced, short), further: most * short, short };
}

/** The clock of two men who are stuck to each other from `at` on for `takes` seconds. */
export const stuck = (at: number, takes: number) => (time: number): number => (time < at ? time : Math.max(at, time - takes));

/** Where the two of them are to each other: how far apart they stand, in metres, and how tall each is. Whatever is away from the side camera for one is so for the other. */
export interface Between { apart: number; thrower: number; thrown: number }

/** A place as the poses of him who throws have it, for those of the other man, who faces him. It works either way round. */
export const across = ({ apart, thrower, thrown }: Between) => ([x, y, z]: Vec3): Vec3 => [(x * thrower) / thrown, (y * thrower) / thrown, (apart - z * thrower) / thrown];
export const back = ({ apart, thrower, thrown }: Between) => ([x, y, z]: Vec3): Vec3 => [(x * thrown) / thrower, (y * thrown) / thrower, (apart - z * thrown) / thrower];

/** An arm that is thrown about, joint by joint, with its shoulder. Both are written as for his right. */
export interface Flung extends ArmJoints { shoulderR: Vec3 }

/** `pose` with the hand he guards with let go of its guard, `share` of the way from 0 to 1, to where `flung` throws that arm. */
export function flinging(pose: Pose, guard: Pose, off: Vec3, flung: Flung, share: number): Pose {
  const guarding = guardOnChest(pose, guard, off);
  if (share === 0) return guarding;
  const { shoulderL, wristL, elbowL, knucklesL, backL } = armsAcross({ ...pose, ...flung }, 1);
  const thrown = backOnChest({ ...pose, wristL, elbowL, knucklesL, backL });
  return { ...handTowards(guarding, thrown, share), shoulderL: blend(pose.shoulderL, shoulderL, share) };
}

/** `pose` with its hips where they have what he is held by, a place on his chest as in the bind pose, at `hangs`. */
export function hangingFrom(pose: Pose, heldAt: Vec3, hangs: Vec3): Pose {
  const now = new Vector3(...heldAt).sub(new Vector3(...BIND_JOINTS.chest)).applyMatrix4(chestPlace(pose));
  const { hips: [x, y, z] } = pose;
  return { ...pose, hips: [x + hangs[0] - now.x, y + hangs[1] - now.y, z + hangs[2] - now.z] };
}

/** From one pose to another, `share` of the way from 0 to 1. */
export const mixing = (one: Pose, other: Pose, share: number): Pose => (share <= 0 ? one : share >= 1 ? other : combinePoses([one, other], (a, b) => a + (b - a) * share));

/** How far a man still has to go who comes to rest over so many metres of paving in so many seconds, that long after he came down on it. He is slowed evenly. */
export const scrapes = (metres: number, takes: number) => (time: number): number => metres * (1 - Math.min(1, Math.max(0, time / takes))) ** 2;

/** How far something has come from `from` to `to`, gently at both ends, from 0 to 1. */
export const gone = (time: number, from: number, to: number): number => smoothstep(from, to, time);
