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

/** What there is to know of a throw for whoever follows it, in seconds from the grab. */
export interface ThrowCourse {
  /** When he who throws takes all the weight on himself, or puts all of his into it, and when the other's back is on the floor. */
  heaves: number;
  floor: number;
}

/**
 * How one man throws the other, from the moment he has him by the cloth. It is written for the two of them together: they start so
 * far `apart`, and either half only looks right with the other. Times are in seconds, places in metres.
 */
export interface Throw extends ThrowCourse {
  apart: number;
  /** When his hand lets go of the other man. */
  letsGo: number;
  /** By when that one lies still, if he won't get up again. */
  still: number;
  /** All of him as his hand closes. */
  reaches: Pose;
  /** How far back he steps clear of him once he is down, and how much nearer than he stood that one gets up again. */
  stepsBack: number;
  comesNearer: number;
  /** What he who throws does, who ends so far back. */
  throws: (back: number) => Move;
  /** What becomes of the other, who gets up so much nearer. */
  goesDown: (nearer: number) => Reeling;
}

/** How long his hand takes to let go of a man, in seconds. */
export const LETTING_GO = 0.1;

/** How far his hand still has hold of the other man, from 0 to 1, so many seconds into a throw. */
export const stillHolds = ({ letsGo }: Pick<Throw, 'letsGo'>, seconds: number): number => 1 - smoothstep(letsGo, letsGo + LETTING_GO, seconds);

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
