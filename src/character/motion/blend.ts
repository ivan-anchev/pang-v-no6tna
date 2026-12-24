import { combinePoses, mapPose, type Channel, type Pose } from '../rig/pose';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';

/** A pose with how fast every number in it changes, per second. */
export interface Motion {
  pose: Pose;
  speed: Pose;
}

/** The motion of something that can be asked where it will be `ahead` seconds from now. Never looks back: what lies there may be the move before. */
export function motionOf(poseIn: (ahead: number) => Pose): Motion {
  const step = 1e-3;
  const now = poseIn(0);
  return { pose: now, speed: combinePoses([now, poseIn(step)], (a, b) => (b - a) / step) };
}

/** How high a foot is lifted to get where it should be, and how far off it may be without needing that. */
const STEP_HEIGHT = 0.035;
const STEP_WORTH_TAKING = 0.004;
/** A step takes this long, and longer the further it goes: seconds, and seconds per metre. */
const STEP_TAKES = { least: 0.07, perMetre: 0.16 };

/** The hand with the IQOS may have to come all the way from his mouth, so it never gets back quicker than this. */
const HAND_FROM_HIS_LIPS_TAKES = 0.17;
const GUARDING_HAND: ReadonlySet<Channel> = new Set(['shoulderL', 'wristL', 'elbowL', 'knucklesL', 'backL', 'stickToLips']);

const isFoot = (channel: Channel) => channel === 'footL' || channel === 'footR';

/**
 * Carries whatever he was doing into something new. The difference between the two, with the speed he had, dies away
 * over `duration`, so any move can start from any moment of any other. Feet that end up elsewhere step there.
 */
export class Blend {
  private readonly offset: Motion;
  private readonly takes: Record<Channel, number>;

  constructor(from: Motion, to: Motion, duration: number) {
    const difference = (a: Pose, b: Pose) => combinePoses([a, b], (x, y) => x - y);
    const pose = difference(from.pose, to.pose);
    const fromHisLips = Math.abs(pose.stickToLips[0]) > 0.01;
    const channels = Object.keys(pose) as Channel[];
    this.takes = Object.fromEntries(channels.map((channel) => {
      if (isFoot(channel)) return [channel, Math.max(duration, STEP_TAKES.least + STEP_TAKES.perMetre * strideOf(pose[channel]))];
      return [channel, fromHisLips && GUARDING_HAND.has(channel) ? Math.max(duration, HAND_FROM_HIS_LIPS_TAKES) : duration];
    })) as Record<Channel, number>;
    this.offset = { pose, speed: mapPose(difference(from.speed, to.speed), (speed, channel) =>
      isFoot(channel) ? footSpeed(pose[channel], speed, this.takes[channel]) : speed) };
  }

  /** Adds what is left of the difference to the new move's pose. */
  apply(target: Pose, time: number): Pose {
    return mapPose(target, (value, channel) => {
      const duration = this.takes[channel];
      if (time >= duration) return value;
      const left = (axis: 0 | 1 | 2) => settle(this.offset.pose[channel][axis], this.offset.speed[channel][axis], time, duration);
      const lift = isFoot(channel) ? stepUp(strideOf(this.offset.pose[channel]), time / duration) : 0;
      return [value[0] + left(0), value[1] + left(1) + lift, value[2] + left(2)];
    });
  }
}

/** The blend a layer is in the middle of, if any, and how far it has got. */
export class Transition {
  private blend: Blend | null = null;
  private since = 0;

  start(from: Motion, to: Motion, duration: number): void {
    this.blend = new Blend(from, to, duration);
    this.since = 0;
  }

  advance(deltaSeconds: number): void {
    this.since += deltaSeconds;
  }

  clear(): void {
    this.blend = null;
  }

  apply(target: Pose, ahead: number): Pose {
    return this.blend ? this.blend.apply(target, this.since + ahead) : target;
  }
}

const strideOf = ([x, , z]: Vec3) => Math.hypot(x, z);

function stepUp(stride: number, share: number): number {
  return stride < STEP_WORTH_TAKING ? 0 : Math.min(STEP_HEIGHT, stride * 0.6) * 64 * (share * (1 - share)) ** 3;
}

/** Between these heights over where it belongs a foot goes from gripping the floor to swinging freely, in metres. */
const GRIP = { full: 0.004, none: 0.014 };

/** The speed a foot keeps of its own: never so much downwards that it goes through the floor, nor so much along it that it skids past its place. */
function footSpeed([x, height, z]: Vec3, [sideways, up, along]: Vec3, duration: number): Vec3 {
  const free = smoothstep(GRIP.full, GRIP.none, height);
  const gripped = (offset: number, speed: number) => lerp(withoutPassing(offset, speed, duration), speed, free);
  return [gripped(x, sideways), height > 0 ? Math.max(up, (-MOST_SPEED * height) / duration) : up, gripped(z, along)];
}

/** Settling from an offset passes 0 when it starts out towards it faster than this many offsets per duration. */
const MOST_SPEED = 2.5;

function withoutPassing(offset: number, speed: number, duration: number): number {
  const most = (MOST_SPEED * Math.abs(offset)) / duration;
  return offset > 0 ? clamp(speed, -most, 0) : clamp(speed, 0, most);
}

/** Runs from `offset`, moving at `speed`, to rest at 0: the one quintic that does so without a jolt at either end. */
function settle(offset: number, speed: number, time: number, duration: number): number {
  const t = time / duration;
  const travel = speed * duration;
  const t3 = t ** 3, t4 = t ** 4, t5 = t ** 5;
  return offset * (1 - 10 * t3 + 15 * t4 - 6 * t5) + travel * (t - 6 * t3 + 8 * t4 - 3 * t5);
}
