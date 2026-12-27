import { lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { Acting, Actor } from '../../character';
import { comingTo, printOf, standingAt, strolling, treadingFrom, treadingTo, walkingOff, type Course, type Prints, type Spot, type Treading } from '../../character/motion/stroll';
import type { Move } from '../../character/motion/track';
import { combinePoses, mapPose, type Pose } from '../../character/rig/pose';

/** What a man does, by how many seconds into a take it is. */
export type Act = (time: number) => Acting;

/** How long a man takes to be out of how he stood in the fight, and to be back in it, in seconds. */
const LETS_GO = { out: 0.35, back: 0.4 };

/** What there is of the fight in how he stands, from 0 to 1. */
type StillFights = (time: number) => number;
const leaving: StillFights = (time) => 1 - smoothstep(0, LETS_GO.out, time);
const comingBack = (by: number): StillFights => (time) => smoothstep(by - LETS_GO.back, by, time);

/** Does something where he stands. */
const inPlace = (actor: Actor, move: Move, fights: StillFights): Act => (time) => ({ pose: outOfTheFight(actor, move, fights)(time), easily: 1 - fights(time), at: actor.at });

/** `move` starts or ends in his guard, and he in however he stood in the fight, which is never quite that. His feet stay where they were. */
function outOfTheFight({ pose, guard }: Actor, move: Move, fights: StillFights): (time: number) => Pose {
  const off = combinePoses([pose, guard], (is, wanted) => is - wanted);
  return (time) => {
    const share = fights(time);
    return mapPose(move.sample(time), (value, channel) => plus(value, off[channel], channel === 'footL' || channel === 'footR' ? 1 : share));
  };
}

const plus = (a: Vec3, b: Vec3, share: number): Vec3 => [a[0] + share * b[0], a[1] + share * b[1], a[2] + share * b[2]];

/** The other man looks after him, passes the time, and sees him come back by `by`. */
export const looksAfter = (actor: Actor): Act => inPlace(actor, actor.moves.looksAfter, leaving);
export const waits = (actor: Actor): Act => inPlace(actor, actor.moves.waits, () => 0);
export const seesHimBack = (actor: Actor, by: number): Act => inPlace(actor, actor.moves.seesHimBack, comingBack(by));

/** When he sets off after he has asked, how long he then turns for, how long he stands before he takes a step and how long he takes to be up to his pace, in seconds. */
const SETS_OFF = { at: 1.15, turns: { takes: 1.05, waits: 0.25, getsGoing: 0.8 } };

/** Asks the other man for a moment, turns and walks off towards `to`. */
export function walksOff(actor: Actor, to: Spot, lasts: number): Act {
  const { at, moves: { asks, gait }, build } = actor;
  const goes = walkingOff(at, { heading: wayTo(at, to), ...SETS_OFF.turns }, gait.speed, lasts);
  const course: Course = (time) => goes(time - SETS_OFF.at);
  // The pillar is on the left of his poses, whichever way he faces, so that is the foot to turn away with.
  const treading = treadingFrom(standing(actor), course, gait.tread, build, { leads: 'L', after: SETS_OFF.at + 0.1, lasts });
  const asking = outOfTheFight(actor, asks, leaving);
  return walking(actor, course, treading, asking, (time) => smoothstep(SETS_OFF.at, SETS_OFF.at + 0.75, time), leaving);
}

/** How he slows down where he is going, in seconds: how long he turns for, and how long before that he is at his full pace. */
const ARRIVES = { takes: 0.9, waits: 0.12, getsGoing: 0.8 };

/** Walks the last of the way to `to` from where he stood in the fight, and stands there from `by` on. */
export function arrives(actor: Actor, to: Spot, by: number): Act {
  const { at, moves: { gait }, build } = actor;
  const course = comingTo(to, { heading: wayTo(at, to), ...ARRIVES }, gait.speed, by);
  const treading = treadingTo(standingAt(to, gait.tread, build), course, gait.tread, build, { last: 'R', by });
  return walking(actor, course, treading, () => gait.carriage, () => 1, () => 0);
}

/** How long he takes to be in his guard again, from when he starts to nod, in seconds, and how long before that he stops walking. */
const NODS = { runsOut: 0.55 };

/** Walks the last of the way back to his place from `from`, nods, and has his guard up by `by`. */
export function comesBack(actor: Actor, from: Spot, by: number): Act {
  const { at, moves: { isBack, gait }, build } = actor;
  const stops = by - isBack.duration;
  const course = comingTo(at, { heading: wayBack(at, from), ...ARRIVES }, gait.speed, stops);
  const treading = treadingTo(standing(actor), course, gait.tread, build, { last: 'L', by: stops + 0.1 });
  const fights = comingBack(by);
  const nods = outOfTheFight(actor, isBack, (time) => fights(time + stops));
  return walking(actor, course, treading, (time) => nods(Math.max(0, time - stops)), (time) => 1 - smoothstep(stops - NODS.runsOut, stops + 0.25, time), fights);
}

/** Goes along on his feet, `share` of him as he walks and the rest of him as he `stands`. */
function walking({ moves: { gait }, build }: Actor, course: Course, treading: Treading, stands: (time: number) => Pose, share: (time: number) => number, fights: StillFights): Act {
  return (time) => {
    const [at, feet, still] = [course(time), treading(time), stands(time)];
    const walked = strolling(gait, feet, at, build);
    const mixed = combinePoses([still, walked], (one, other) => lerp(one, other, share(time)));
    // Where his feet are is up to his steps alone, but for the heel he keeps up in his guard.
    const heels = fights(time);
    const { footL, footR, footTurnL, footTurnR } = walked;
    return {
      at, easily: 1 - fights(time),
      pose: { ...mixed, footL, footR, footTurnL: onHisToes(footTurnL, still.footTurnL, heels), footTurnR: onHisToes(footTurnR, still.footTurnR, heels) },
    };
  };
}

const onHisToes = ([heel, turn]: Vec3, still: Vec3, share: number): Vec3 => [heel + share * still[0], turn, share * still[2]];

/** Where his feet are in the fight. */
const standing = ({ pose, at, build }: Actor): Prints => ({ L: printOf(pose.footL, pose.footTurnL[1], at, build), R: printOf(pose.footR, pose.footTurnR[1], at, build) });

/** Which way it is from one spot to another, for a man who turns there with his back to the camera. */
function wayTo(from: Spot, to: Spot): number {
  const way = Math.atan2(to.along - from.along, to.near - from.near);
  const turnsLeft = from.heading < 0;
  if (turnsLeft && way > 0) return way - 2 * Math.PI;
  return !turnsLeft && way < 0 ? way + 2 * Math.PI : way;
}

/** Which way he walks as he comes back from there, his face to the camera. */
const wayBack = (at: Spot, from: Spot): number => Math.atan2(at.along - from.along, at.near - from.near);
