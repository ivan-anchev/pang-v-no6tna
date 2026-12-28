import { smoothstep } from '../../geometry/sdf';
import type { Force } from '../../fight/presence';
import type { Vec3 } from '../../geometry/sdf';
import { addPose, type PartialPose, type Pose } from '../rig/pose';
import { backOnChest, seenFromChest } from './on-chest';

/** How soon it has gone all the way through him, and how long he takes to be rid of it, in seconds. */
const [GOES_THROUGH, GONE_IN] = [0.04, 0.3];
/** How much of him each blow moves. */
const MOVES: Record<Force, number> = { light: 0.75, medium: 0.9, heavy: 1.15 };

/** A blow that doesn't stop him: it goes through his chest and his head, knocks a grunt out of him, and he comes on. */
export class Jolt {
  private much = 0;
  private way: Vec3 = [0, 0, -1];
  private time = Infinity;

  take(force: Force, way: Vec3): void {
    [this.much, this.way, this.time] = [MOVES[force], way, 0];
  }

  settle(): void {
    this.time = Infinity;
  }

  advance(seconds: number): void {
    this.time += seconds;
  }

  apply(pose: Pose): Pose {
    if (this.time >= GOES_THROUGH + GONE_IN) return pose;
    const share = this.much * smoothstep(0, GOES_THROUGH, this.time) * (1 - smoothstep(GOES_THROUGH, GOES_THROUGH + GONE_IN, this.time));
    // The hand he keeps back goes along with his chest.
    return backOnChest(addPose(seenFromChest(pose), knock(share, this.way)));
  }
}

const knock = (share: number, [toLeft, , ahead]: Vec3): PartialPose => ({
  hips: [0, -0.025 * share, 0.055 * share * ahead],
  torsoTurn: [0.3 * share * ahead, 0.16 * share * toLeft, 0.1 * share * toLeft],
  neckTurn: [0.38 * share * ahead, 0.22 * share * toLeft, 0],
  headTurn: [0.4 * share * ahead, 0.22 * share * toLeft, 0.16 * share],
  shoulderR: [0.1 * share, 0, 0],
  face: [0.8 * share, 0.6 * share, 0],
  mouth: [0, 0.9 * share, 0.2 * share],
});
