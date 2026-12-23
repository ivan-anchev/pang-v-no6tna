import type { Vec3 } from '../../geometry/sdf';
import { mapPose, type Channel, type PartialPose, type Pose } from '../rig/pose';

/** One moment of a move. Channels left out are not pinned here: they glide between the keys that set them. */
export interface Key {
  time: number;
  pose: PartialPose;
}

/** A move that starts and ends in the same base pose. */
export interface Move {
  duration: number;
  sample: (time: number) => Pose;
}

interface ChannelKey {
  time: number;
  value: Vec3;
  slope: Vec3;
}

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

export function createMove(base: Pose, duration: number, keys: readonly Key[]): Move {
  const framed: Key[] = [{ time: 0, pose: base }, ...keys, { time: duration, pose: base }];
  const channels = mapToChannels(base, framed);
  return {
    duration,
    sample: (time) => mapPose(base, (_, channel) => sampleChannel(channels[channel], time)),
  };
}

function mapToChannels(base: Pose, keys: readonly Key[]): Record<Channel, ChannelKey[]> {
  const build = (channel: Channel) =>
    withSlopes(keys.flatMap(({ time, pose }) => (pose[channel] ? [{ time, value: pose[channel] }] : [])));
  return Object.fromEntries((Object.keys(base) as Channel[]).map((c) => [c, build(c)])) as Record<Channel, ChannelKey[]>;
}

/** Monotone slopes: motion flows through keys but never overshoots them, so planted things stay planted. */
function withSlopes(keys: { time: number; value: Vec3 }[]): ChannelKey[] {
  return keys.map((key, i) => {
    const before = keys[i - 1];
    const after = keys[i + 1];
    const slope = ([0, 1, 2] as const).map((axis) => {
      if (!before || !after) return 0;
      const incoming = (key.value[axis] - before.value[axis]) / (key.time - before.time);
      const outgoing = (after.value[axis] - key.value[axis]) / (after.time - key.time);
      return incoming * outgoing <= 0 ? 0 : (2 * incoming * outgoing) / (incoming + outgoing);
    });
    return { ...key, slope: slope as unknown as Vec3 };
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
  const t2 = t * t, t3 = t2 * t;
  const blend = (axis: 0 | 1 | 2) =>
    (2 * t3 - 3 * t2 + 1) * a.value[axis] + (t3 - 2 * t2 + t) * span * a.slope[axis] +
    (3 * t2 - 2 * t3) * b.value[axis] + (t3 - t2) * span * b.slope[axis];
  return [blend(0), blend(1), blend(2)];
}
