import { smoothstep, type Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';
import { partMovedForward } from '../rig/pose-space';
import type { Reeling } from './reel';
import { createMove, type Move } from './track';

/** How any man goes for a hold: when his hand can close on the other man and until when, when he is through with it if it closes on nothing, in seconds, and how far he steps in for it at the most, in metres. */
export const GRAB = { from: 0.083, until: 0.133, over: 0.5, steps: 0.22 };

/** Where on a man's clothes the other gets hold of him, in the bind pose of his chest, and which way is straight out of the cloth there, one metre long. */
export interface Grip {
  at: Vec3;
  out: Vec3;
}

/** What of a man the other can have hold of: his clothes, or the ankle on the side of the free hand. */
export type GripName = 'chest' | 'ankle';

/** From when until when a hand has hold of what, in seconds from the grab. */
export interface Gripping {
  by: GripName;
  from: number;
  until: number;
}

/**
 * Something in a throw that can be heard: he sweeps the other's legs away, takes hold of him again, swings him round once more, lets go
 * of him, sees him come back down from above, stops him with his belly, or tugs his own clothes straight.
 */
export type Beat = { is: 'sweeps' | 'takes-hold' | 'lets-go' | 'comes-back' | 'bumps' | 'tugs' } | { is: 'swings-round'; takes: number };

/** What there is to know of a throw for whoever follows it, in seconds from the grab. */
export interface ThrowCourse {
  /** When he who throws takes all the weight on himself, or puts all of his into it, and when the other's back is on the floor. */
  heaves: number;
  floor: number;
  /** From when until when he swings that one round and round him, and how far from him it reaches, in metres, if he does. */
  swings: { from: number; until: number; reaches: number } | null;
  /** What can be heard of it on the way, and when. */
  beats: readonly (Beat & { at: number })[];
}

/**
 * How one man throws the other, from the moment he has him by the cloth. It is written for the two of them together: they start so
 * far `apart`, and either half only looks right with the other. Times are in seconds, places in metres.
 */
export interface Throw extends ThrowCourse {
  apart: number;
  /** What his free hand has hold of on the way, one after the other. The first is the cloth he has grabbed. */
  grips: readonly Gripping[];
  /** All of him as his hand closes. */
  reaches: Pose;
  /** How far back he steps clear of him once he is down, and how much nearer than he stood that one gets up again: less than nothing if it sends him away. */
  stepsBack: number;
  comesNearer: number;
  /** What he who throws does, who ends so far back. */
  throws: (back: number) => Move;
  /** What becomes of the other, who gets up so much nearer. One who is `beaten` slides as far, and stays there on his back. */
  goesDown: (nearer: number, beaten?: boolean) => Reeling;
}

/** How long his hand takes to close on something further on in a throw, and to let go of it, in seconds. */
const CLOSES = 0.1;
export const LETTING_GO = 0.1;

/** What his free hand has hold of so many seconds into a throw, or is on its way to or from, and how far it is there, from 0 to 1. */
export function gripIn({ grips }: Pick<Throw, 'grips'>, seconds: number): { by: GripName; share: number } | null {
  const grip = grips.find(({ until }) => seconds < until + LETTING_GO);
  if (!grip) return null;
  const { by, from, until } = grip;
  const share = (from === 0 ? 1 : smoothstep(from - CLOSES, from, seconds)) * (1 - smoothstep(until, until + LETTING_GO, seconds));
  return share > 0 ? { by, share } : null;
}

/** Goes for a hold, `metres` forward, where he stays. If he gets one, the throw takes over from there. */
export function reaching(guard: Pose, { reaches }: Pick<Throw, 'reaches'>, metres: number): Move {
  const there = partMovedForward(reaches, metres);
  const { footR: [x, , z], footL, footTurnR } = guard;
  const behind: Vec3 = [x, 0, z + metres];
  // His back foot stays until his hand is there.
  const { footR: _, ...lunges } = there;
  return createMove(guard, GRAB.over, [
    { time: 0.04, pose: { footL: [footL[0], 0.03, footL[2] + metres * 0.4], footR: guard.footR } },
    { time: GRAB.from, pose: lunges },
    { time: GRAB.until, pose: { ...lunges, footR: guard.footR } },
    { time: 0.22, pose: { footR: [x, metres > 0 ? 0.03 : 0, z + metres * 0.6], footTurnR: [footTurnR[0] + 0.3, footTurnR[1], footTurnR[2]] } },
    { time: 0.32, pose: { footR: behind, footL: [footL[0], 0, footL[2] + metres] } },
  ], metres);
}
