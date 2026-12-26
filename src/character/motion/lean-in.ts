import { add } from '../../geometry/vec';
import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';

/** How soon he is most of the way into it, and out of it again, in seconds. */
const [GOES_IN, LETS_GO] = [0.02, 0.1];

/** How he who struck stays on the other man while his blow holds them both. */
export interface StaysOn {
  /** How far his weight goes on forward, in metres, or back when it is less than nothing. */
  leans: number;
  /** Whether it was his rear foot that got there, which goes with him. */
  kicks: boolean;
}

/** What he who struck does while his blow holds them both: he goes on into the other man with his weight, from where his feet stand, so that what he struck with stays on him. */
export class LeanIn {
  private stays: StaysOn = { leans: 0, kicks: false };
  /** How much further into the blow he gets meanwhile, in seconds. */
  private runsOn = 0;
  /** How much of it he has done, from 0 to 1. */
  private share = 0;

  start(stays: StaysOn, runsOn: number): void {
    [this.stays, this.runsOn, this.share] = [stays, runsOn, 0];
  }

  settle(): void {
    this.share = 0;
  }

  /** The blow holds them for so many seconds more. Returns how much further into it he gets meanwhile, in seconds. */
  hold(seconds: number): number {
    const more = (1 - this.share) * (1 - Math.exp(-seconds / GOES_IN));
    this.share += more;
    return more * this.runsOn;
  }

  advance(seconds: number): void {
    this.share *= Math.exp(-seconds / LETS_GO);
  }

  apply(pose: Pose): Pose {
    const metres = this.share * this.stays.leans;
    if (Math.abs(metres) < 1e-4) return pose;
    const on: Vec3 = [0, 0, metres];
    return { ...pose, hips: add(pose.hips, on), wristL: add(pose.wristL, on), ...(this.stays.kicks && { footR: add(pose.footR, on) }) };
  }
}
