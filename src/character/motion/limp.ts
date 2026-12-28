import type { Vec3 } from '../../geometry/sdf';
import { add } from '../../geometry/vec';
import type { PartialPose, Pose } from '../rig/pose';
import type { Side } from '../rig/skeleton';
import type { Course } from './courses';
import { flungLegs, type FlungLeg } from './fall';
import { backOnChest, seenFromChest } from './on-chest';
import type { Reeling } from './reel';
import { createRecoil, stayingAt, type Key } from './track';

/** One moment of a man nothing holds up any more. The hand he guards with is where his chest has it. */
export interface LimpKey {
  time: number;
  pose: PartialPose;
  /** His legs once they are off the floor or lie on it, as his hips see them. Without them his feet are where the pose has them. */
  legs?: Record<Side, FlungLeg>;
  /** How far he points each foot. */
  points?: Record<Side, number>;
  /** How far each leg has rolled outwards, knee and toes together, once nothing holds it straight. */
  rolls?: Record<Side, number>;
}

/** How he strays from the way his keys are written, all of it well before he lies still: turned `about` the upright, in radians, and moved `aside` and `ahead`, in metres. */
export interface Swerve {
  about: number;
  aside: number;
  ahead: number;
}

export const STRAIGHT: Swerve = { about: 0, aside: 0, ahead: 0 };

interface Fall {
  keys: readonly LimpKey[];
  /** Metres further forward he is by then. */
  travel: number;
  swerve: Swerve;
  /** When he is quite still, in seconds: he stays as he is then. */
  restsAt: number;
  /** Where his shoulders hang once nothing holds them up. His arms are written as they lie from there. */
  shoulders: Pick<Pose, 'shoulderL' | 'shoulderR'>;
  /** How the blow finds him, if not in his guard. */
  found?: Pose;
  courses?: Partial<Record<'footL' | 'footR', Course>>;
}

/** A man who goes down and stays there. His arms hang from his chest, wherever that goes. */
export function goesLimp(guard: Pose, { keys, travel, swerve, restsAt, shoulders, found = guard, courses = {} }: Fall): Reeling {
  const written = keys.map((key): Key => ({
    time: key.time,
    pose: { ...(key.pose.upperArmR && shoulders), ...posedAt(key, swerve, Math.min(1, key.time / keys.at(-1)!.time * SWERVES_BY)) },
  }));
  const still: Key = { ...written.at(-1)!, time: restsAt };
  const move = createRecoil(seenFromChest(guard), restsAt + 1, [...written, still], travel, courses, seenFromChest(found));
  return { ...stayingAt({ ...move, sample: (time: number) => backOnChest(move.sample(time)) }, restsAt), liesFrom: Infinity, downUntil: Infinity };
}

/** He has strayed as far as he will by this share of the way: one half. */
const SWERVES_BY = 2;

function posedAt({ pose, legs, points, rolls }: LimpKey, { about, aside, ahead }: Swerve, share: number): PartialPose {
  const { hips, hipsTurn, footL, footR } = pose;
  const feet = { ...(footL && { footL: add(footL, [0, 0, ahead * share]) }), ...(footR && { footR: add(footR, [0, 0, ahead * share]) }) };
  if (!hips || !hipsTurn) return { ...pose, ...feet };
  const trunk = { hips: add(hips, [aside * share, 0, ahead * share]), hipsTurn: add(hipsTurn, [0, about * share, 0]) } satisfies PartialPose;
  return { ...pose, ...trunk, ...(legs ? flungLegs(trunk, legs, points, rolls) : feet) };
}

/** Both arms as they are in a key, with less to write: the free one from his shoulder out, and where the hand he guards with is. */
export const arms = (upperArmR: Vec3, forearmR: Vec3, wristL: Vec3): PartialPose => ({ upperArmR, forearmR, wristL });
