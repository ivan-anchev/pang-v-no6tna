import { add, scale } from '../../geometry/vec';
import type { Vec3 } from '../../geometry/sdf';
import type { Pose } from '../rig/pose';

/** How soon he is most of the way into it, and out of it again, in seconds. */
const [GOES_IN, LETS_GO] = [0.02, 0.1];

/** How far what he struck with can be held back at the most, in metres. */
const MOST_BACK = 0.16;

/** How he who struck stays on the other man while his blow holds them both. */
export interface StaysOn {
  /** How far his weight goes on forward, in metres. */
  leans: number;
  /** Whether it was his rear foot that got there, which goes with him. */
  kicks: boolean;
  /** How far to his left all of him gets meanwhile, in metres, and how he turns his neck there, so that his head goes past the other man and not into him. */
  past?: { aside: number; neck: Vec3 };
}

/** What he who struck does while his blow holds them both: he goes on into the other man with his weight, from where his feet stand, so that what he struck with stays on him. */
export class LeanIn {
  private stays: StaysOn = { leans: 0, kicks: false };
  /** How much further into the blow he gets meanwhile, in seconds. */
  private runsOn = 0;
  /** How much of it he has done, from 0 to 1. */
  private share = 0;
  /** How far what he struck with is held back, so that it stays out of the other man, in metres. */
  private back = 0;

  start(stays: StaysOn, runsOn: number): void {
    [this.stays, this.runsOn, this.share] = [stays, runsOn, 0];
  }

  settle(): void {
    [this.share, this.back] = [0, 0];
  }

  /** What he struck with has so many metres left to go to the other man. */
  further(metres: number): void {
    this.stays = { ...this.stays, leans: this.stays.leans + metres };
  }

  /** Holds it back so many metres further. */
  holdBack(metres: number): void {
    this.back = Math.min(MOST_BACK, this.back + metres);
  }

  /** The blow holds them for so many seconds more. Returns how much further into it he gets meanwhile, in seconds. */
  hold(seconds: number): number {
    const more = (1 - this.share) * (1 - Math.exp(-seconds / GOES_IN));
    this.share += more;
    return more * this.runsOn;
  }

  advance(seconds: number): void {
    this.share *= Math.exp(-seconds / LETS_GO);
    this.back *= Math.exp(-seconds / LETS_GO);
  }

  apply(pose: Pose): Pose {
    const { kicks, leans, past } = this.stays;
    if (Math.max(this.share, this.back) < 1e-4) return pose;
    // A leg bends at the knee for that. Behind a fist it is his weight that goes back.
    const [weight, foot]: [Vec3, Vec3] = [[this.share * (past?.aside ?? 0), 0, this.share * leans - (kicks ? 0 : this.back)], [0, 0, this.share * leans - this.back]];
    return { ...pose, hips: add(pose.hips, weight), wristL: add(pose.wristL, weight), ...(past && { neckTurn: add(pose.neckTurn, scale(past.neck, this.share)) }), ...(kicks && { footR: add(pose.footR, foot) }) };
  }
}
