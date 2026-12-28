import { smoothstep } from '../geometry/sdf';
import type { Pose } from './rig/pose';

/** How hard he draws on what he smokes, from 0 to 1. */
export const drawsOn = ({ stickToLips: [atHisLips], mouth: [closed] }: Pose): number => smoothstep(0.8, 1, atHisLips * closed);

/** The smoke he has in him. A blow can knock the breath out of him at any time, but smoke only comes out if he has drawn some, and once. */
export class Lungs {
  /** How hard he blows out smoke, from 0 to 1, or as much more as it is thicker than usual. */
  blows = 0;
  private hasSmoke = false;

  /** Empty, as of when he has only just been put somewhere. */
  clear(): void {
    [this.hasSmoke, this.blows] = [false, 0];
  }

  /** He has got to `pose`. */
  follow(pose: Pose): void {
    if (drawsOn(pose) > 0) this.hasSmoke = true;
    const [, , breathesOut] = pose.mouth;
    if (this.blows > 0 && breathesOut === 0) this.hasSmoke = false;
    this.blows = this.hasSmoke ? breathesOut : 0;
  }
}
