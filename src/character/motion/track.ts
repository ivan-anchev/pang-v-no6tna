import type { Vec3 } from '../../geometry/sdf';
import { mapPose, type Channel, type PartialPose, type Pose } from '../rig/pose';
import { movedForward, partMovedForward } from '../rig/pose-space';
import type { Course } from './courses';

/** One moment of a move. Channels left out are not pinned here: they glide between the keys that set them. */
export interface Key {
  time: number;
  pose: PartialPose;
  /** How fast channels pass through this key, per second. By default they flow through it without overshooting. */
  speed?: PartialPose;
}

/** Something he does, sampled where he stood when it began. */
export interface Move {
  duration: number;
  /** Metres further forward he stands when it is over. */
  travel: number;
  /** `isCramped` is how it looks with the other man too near for it, if there is such a look to it. */
  sample: (time: number, isCramped?: boolean) => Pose;
}

interface ChannelKey {
  time: number;
  value: Vec3;
  slope: Vec3;
}

/** Channels that follow a course instead of keys. */
type Courses = Partial<Record<Channel, Course>>;

type TimedValue = { time: number; value: Vec3; speed: Vec3 | undefined };

/** The links a punch passes through, from the ground up. */
const PUNCH_CHAIN: readonly (readonly Channel[])[] = [
  ['hips', 'hipsTurn'], ['torsoTurn'], ['shoulderR', 'upperArmR'], ['forearmR'], ['handR'],
];

/** Keys for a pose his hips arrive in at `time` and every further link of the punch `lag` seconds after the one before. */
export function throughTheChain(time: number, lag: number, pose: PartialPose): Key[] {
  const chained = PUNCH_CHAIN.map((link, i) => ({ time: time + i * lag, pose: only(pose, (channel) => link.includes(channel)) }));
  const rest = only(pose, (channel) => !PUNCH_CHAIN.flat().includes(channel));
  return [...chained, { time, pose: rest }];
}

function only(pose: PartialPose, wanted: (channel: Channel) => boolean): PartialPose {
  return Object.fromEntries(Object.entries(pose).filter(([channel]) => wanted(channel as Channel)));
}

/** A move that starts and ends at rest in the same pose, `travel` metres further on. */
export function createMove(base: Pose, duration: number, keys: readonly Key[], travel = 0, courses: Courses = {}, found = base): Move {
  const framed: Key[] = [{ time: 0, pose: found }, ...keys, { time: duration, pose: movedForward(base, travel) }];
  return playing(base, duration, travel, (channel) => courses[channel] ?? throughKeys(valuesOf(channel, framed)));
}

/** How far each channel would get by its first key at the speed a blow gives it: more than all the way, so it slows down from the start. */
const KNOCKED = 2.2;

/** A move a blow starts: he doesn't ease into it, everything sets off at full speed. It ends like any other, `travel` metres further on. The blow finds him in `found`. */
export function createRecoil(base: Pose, duration: number, keys: readonly Key[], travel = 0, courses: Courses = {}, found = base): Move {
  const speed = mapPose(found, (value, channel) => {
    const first = keys.find(({ pose }) => pose[channel]);
    const aim = first?.pose[channel];
    return first && aim ? perSecond(value, aim, first.time / KNOCKED) : [0, 0, 0];
  });
  const framed: Key[] = [{ time: 0, pose: found, speed }, ...keys, { time: duration, pose: movedForward(base, travel) }];
  return playing(base, duration, travel, (channel) => courses[channel] ?? throughKeys(valuesOf(channel, framed)));
}

/** `move` from a moment of it on. */
export const startingAt = (move: Move, moment: number): Move => ({ ...move, duration: move.duration - moment, sample: (time) => move.sample(time + moment) });

/** `move` up to a moment of it, and him as he is by then ever after. */
export const stayingAt = <Kind extends Move>(move: Kind, moment: number): Kind => ({ ...move, duration: Infinity, sample: (time) => move.sample(Math.min(time, moment)) });

const perSecond = (from: Vec3, to: Vec3, seconds: number): Vec3 => [(to[0] - from[0]) / seconds, (to[1] - from[1]) / seconds, (to[2] - from[2]) / seconds];

/** A move made to be repeated: it runs into its own beginning, `travel` metres further on, without slowing down. */
export function createCycle(base: Pose, duration: number, keys: readonly Key[], travel: number, courses: Courses): Move {
  const laps = [-1, 0, 1, 2].flatMap((lap) =>
    keys.map(({ time, pose, speed }): Key => ({
      time: time + lap * duration,
      pose: partMovedForward(pose, lap * travel),
      ...(speed && { speed }),
    })));
  return playing(base, duration, travel, (channel) => {
    const course = courses[channel];
    if (course) return lapping(course, duration, travel);
    const values = valuesOf(channel, laps);
    return values.length > 0 ? throughKeys(values) : () => base[channel];
  });
}

function playing(base: Pose, duration: number, travel: number, courseOf: (channel: Channel) => Course): Move {
  const courses = Object.fromEntries(Object.keys(base).map((channel) => [channel, courseOf(channel as Channel)])) as Record<Channel, Course>;
  return { duration, travel, sample: (time) => mapPose(base, (_, channel) => courses[channel](time)) };
}

/** Repeats a course that covers one lap, each lap `travel` metres further forward. */
function lapping(course: Course, duration: number, travel: number): Course {
  return (time) => {
    const lap = Math.floor(time / duration);
    const [x, y, z] = course(time - lap * duration);
    return [x, y, z + lap * travel];
  };
}

function throughKeys(values: readonly TimedValue[]): Course {
  const keys = withSlopes(values);
  return (time) => sampleChannel(keys, time);
}

/** A course through some values, at rest at the first and the last of them. */
export const courseThrough = (keys: readonly (readonly [time: number, value: Vec3])[]): Course => throughKeys(keys.map(([time, value]) => ({ time, value, speed: undefined })));

function valuesOf(channel: Channel, keys: readonly Key[]): TimedValue[] {
  return keys.flatMap(({ time, pose, speed }) => (pose[channel] ? [{ time, value: pose[channel], speed: speed?.[channel] }] : []));
}

/** Monotone slopes: motion flows through keys but never overshoots them, so planted things stay planted. */
function withSlopes(keys: readonly TimedValue[]): ChannelKey[] {
  return keys.map(({ time, value, speed }, i) => {
    const before = keys[i - 1];
    const after = keys[i + 1];
    const through = (axis: 0 | 1 | 2) => {
      if (!before || !after) return 0;
      const incoming = (value[axis] - before.value[axis]) / (time - before.time);
      const outgoing = (after.value[axis] - value[axis]) / (after.time - time);
      return incoming * outgoing <= 0 ? 0 : (2 * incoming * outgoing) / (incoming + outgoing);
    };
    return { time, value, slope: speed ?? [through(0), through(1), through(2)] };
  });
}

function sampleChannel(keys: readonly ChannelKey[], time: number): Vec3 {
  const next = keys.findIndex((key) => key.time >= time);
  if (next === -1) return keys.at(-1)!.value;
  if (next === 0) return keys[0]!.value;
  const a = keys[next - 1]!;
  const b = keys[next]!;
  const span = b.time - a.time;
  const t = (time - a.time) / span;
  // Quintic, with no acceleration at the keys: joints ease into and out of every key instead of being jolted.
  const t3 = t ** 3, t4 = t ** 4, t5 = t ** 5;
  const arrived = 10 * t3 - 15 * t4 + 6 * t5;
  const leaving = (t - 6 * t3 + 8 * t4 - 3 * t5) * span;
  const arriving = (-4 * t3 + 7 * t4 - 3 * t5) * span;
  const blend = (axis: 0 | 1 | 2) =>
    a.value[axis] + (b.value[axis] - a.value[axis]) * arrived + a.slope[axis] * leaving + b.slope[axis] * arriving;
  return [blend(0), blend(1), blend(2)];
}
