import { smoothstep, type Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';

/** How long it takes him, in seconds: he is out of the way before a heavy gets there. */
const TAKES = 0.15;
/** How long his feet take to get back under him if he stops on the way, in seconds. */
const STOPS = 0.06;

/** When either foot goes after the rest of him, as a share of that: the back one makes room and the front one follows. */
const STEPS = { footR: { from: 0, to: 0.66 }, footL: { from: 0.36, to: 1 } } as const;

/** How high a foot is carried for every metre it goes, and at the most, in metres. */
const LIFTS = { perMetre: 0.3, most: 0.035 };

/** This high up from the floor a foot no longer stands on it, in metres, and goes wherever he does. */
const OFF_THE_FLOOR = 0.05;

const eased = (share: number): number => share ** 3 * (10 - 15 * share + 6 * share ** 2);
const shareOf = (time: number, { from, to }: { from: number; to: number }): number => Math.min(1, Math.max(0, (time / TAKES - from) / (to - from)));

/**
 * The other man needs room for a blow and moves him back, whatever he is doing: all of him goes, and each foot that stands on the floor
 * stays there until it steps after him.
 */
export class MakingRoom {
  private metres = 0;
  private time = TAKES;
  /** How far each foot was off to where he is as he stopped, in metres, and how long ago that is, in seconds. */
  private stopped = { footL: 0, footR: 0, ago: STOPS };

  /** Has him go `metres` back from now on, unless he is on his way already. */
  start(metres: number): void {
    if (this.time < TAKES) return;
    [this.metres, this.time] = [metres, 0];
  }

  settle(): void {
    [this.time, this.stopped.ago] = [TAKES, STOPS];
  }

  /** Has him go no further back than he has got to. */
  stop(): void {
    if (this.time >= TAKES) return;
    this.stopped = { footL: this.lagsBehind('footL', this.time), footR: this.lagsBehind('footR', this.time), ago: 0 };
    this.time = TAKES;
  }

  /** So many seconds go by, or are undone. Returns how far back that takes him, in metres. */
  pass(seconds: number): number {
    const gone = this.goneAt(this.time);
    this.time += seconds;
    this.stopped.ago += seconds;
    return this.goneAt(this.time) - gone;
  }

  /** `pose` as it is `ahead` seconds from now, with his feet where they stand. */
  apply(pose: Pose, ahead: number): Pose {
    const time = this.time + ahead;
    const stoppedFor = this.stopped.ago + ahead;
    if (time >= TAKES && stoppedFor >= STOPS) return pose;
    const standing = (foot: 'footL' | 'footR'): Vec3 => {
      const [x, y, z] = pose[foot];
      const holds = 1 - smoothstep(0, OFF_THE_FLOOR, y);
      if (time >= TAKES) return [x, y, z + holds * this.stopped[foot] * (1 - smoothstep(0, STOPS, stoppedFor))];
      const share = shareOf(time, STEPS[foot]);
      const lift = Math.min(LIFTS.most, LIFTS.perMetre * this.metres) * 16 * (share * (1 - share)) ** 2;
      return [x, y + holds * lift, z + holds * this.lagsBehind(foot, time)];
    };
    return { ...pose, footL: standing('footL'), footR: standing('footR') };
  }

  /** How far that foot is from where he is by now, in metres. */
  private lagsBehind(foot: 'footL' | 'footR', time: number): number {
    return this.goneAt(time) - this.metres * eased(shareOf(time, STEPS[foot]));
  }

  private goneAt(time: number): number {
    return this.metres * eased(shareOf(time, { from: 0, to: 1 }));
  }
}
