import { combinePoses, mapPose, type Channel, type Pose } from '../rig/pose';
import type { Vec3 } from '../../geometry/sdf';

/** A pose with how fast every number in it changes, per second. */
export interface Motion {
  pose: Pose;
  speed: Pose;
}

/** How high a foot is lifted to get where it should be, and how far off it may be without needing that. */
const STEP_HEIGHT = 0.035;
const STEP_WORTH_TAKING = 0.004;

/** The hand with the IQOS may have to come all the way from his mouth, so it never gets back quicker than this. */
const GUARDING_HAND_TAKES = 0.22;
const GUARDING_HAND: ReadonlySet<Channel> = new Set(['shoulderL', 'wristL', 'elbowL', 'knucklesL', 'backL', 'stickToLips']);

/**
 * Carries whatever he was doing into something new. The difference between the two, with the speed he had, dies away
 * over `duration`, so any move can start from any moment of any other. Feet that end up elsewhere step there.
 */
export class Blend {
  private readonly offset: Motion;

  constructor(from: Motion, to: Motion, private readonly duration: number) {
    const difference = (a: Pose, b: Pose) => combinePoses([a, b], (x, y) => x - y);
    const pose = difference(from.pose, to.pose);
    this.offset = { pose, speed: mapPose(difference(from.speed, to.speed), (speed, channel) =>
      channel === 'footL' || channel === 'footR' ? [speed[0], landingSpeed(pose[channel][1], speed[1], duration), speed[2]] : speed) };
  }

  /** Adds what is left of the difference to the new move's pose. */
  apply(target: Pose, time: number): Pose {
    if (time >= Math.max(this.duration, GUARDING_HAND_TAKES)) return target;
    return mapPose(target, (value, channel) => {
      const duration = GUARDING_HAND.has(channel) ? Math.max(this.duration, GUARDING_HAND_TAKES) : this.duration;
      if (time >= duration) return value;
      const left = (axis: 0 | 1 | 2) => settle(this.offset.pose[channel][axis], this.offset.speed[channel][axis], time, duration);
      const lift = channel === 'footL' || channel === 'footR' ? this.stepUp(this.offset.pose[channel], time) : 0;
      return [value[0] + left(0), value[1] + left(1) + lift, value[2] + left(2)];
    });
  }

  private stepUp([x, , z]: Vec3, time: number): number {
    const distance = Math.hypot(x, z);
    if (distance < STEP_WORTH_TAKING) return 0;
    const share = time / this.duration;
    return Math.min(STEP_HEIGHT, distance * 0.6) * 64 * (share * (1 - share)) ** 3;
  }
}

/** The fastest a foot `height` above where it belongs can come down without going through the floor as it settles. */
function landingSpeed(height: number, speed: number, duration: number): number {
  return height > 0 ? Math.max(speed, (-2.5 * height) / duration) : speed;
}

/** Runs from `offset`, moving at `speed`, to rest at 0: the one quintic that does so without a jolt at either end. */
function settle(offset: number, speed: number, time: number, duration: number): number {
  const t = time / duration;
  const travel = speed * duration;
  const t3 = t ** 3, t4 = t ** 4, t5 = t ** 5;
  return offset * (1 - 10 * t3 + 15 * t4 - 6 * t5) + travel * (t - 6 * t3 + 8 * t4 - 3 * t5);
}
