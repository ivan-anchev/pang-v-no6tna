import type { Force } from '../../fight/presence';
import type { Vec3 } from '../../geometry/sdf';
import { add } from '../../geometry/vec';
import type { Pose } from '../rig/pose';

/** How far a blow of each force shakes him, in metres, how often in a second, and how fast that dies away, in seconds. */
const SHAKES: Record<Force, number> = { light: 0.007, medium: 0.01, heavy: 0.014 };
const OFTEN = 27;
const DIES_AWAY = 0.08;
/** How far his head and his chest nod with it, in radians for each metre. */
const NODS = { head: 4, chest: 1.6 };

/** How a man shakes for as long as a blow holds both of them where it landed: towards what has hit him, so that it never leaves him, and gone as they move again. */
export class Tremor {
  /** The way it came from, as far as it shakes him. */
  private towards: Vec3 | null = null;
  private held = 0;

  /** A blow that went `way` has landed. */
  start(force: Force, [x, , z]: Vec3): void {
    this.towards = [-x * SHAKES[force], 0, -z * SHAKES[force]];
    this.held = 0;
  }

  wait(seconds: number): void {
    this.held += seconds;
  }

  stop(): void {
    this.towards = null;
  }

  apply(pose: Pose): Pose {
    if (!this.towards || this.held === 0) return pose;
    const share = ((1 - Math.cos(2 * Math.PI * OFTEN * this.held)) / 2) * Math.exp(-this.held / DIES_AWAY);
    const by: Vec3 = [this.towards[0] * share, 0, this.towards[2] * share];
    const nods = (much: number): Vec3 => [by[2] * much, 0, -by[0] * much];
    return { ...pose, hips: add(pose.hips, by), wristL: add(pose.wristL, by), torsoTurn: add(pose.torsoTurn, nods(NODS.chest)), headTurn: add(pose.headTurn, nods(NODS.head)) };
  }
}
