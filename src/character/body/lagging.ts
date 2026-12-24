import { Vector3 } from 'three';

/** The longest it goes without looking where it is pulled, in seconds. */
const LONGEST_STEP = 1 / 240;

/** Something heavy that hangs on something moving: it lags behind, catches up, swings past and settles. */
export class Lagging {
  private readonly at = new Vector3();
  private readonly velocity = new Vector3();
  private readonly anchor = new Vector3();
  private readonly stiffness: number;
  private readonly drag: number;

  /** Left alone it swings `perSecond` times a second, and `damping` says how soon it stops: at 1 it never swings past. */
  constructor({ perSecond, damping }: { perSecond: number; damping: number }) {
    this.stiffness = (2 * Math.PI * perSecond) ** 2;
    this.drag = 2 * damping * Math.sqrt(this.stiffness);
  }

  /** How far it is from what it hangs on. */
  get behind(): Vector3 {
    return this.at.clone().sub(this.anchor);
  }

  settle(anchor: Vector3): void {
    this.anchor.copy(anchor);
    this.at.copy(anchor);
    this.velocity.set(0, 0, 0);
  }

  /** Moves it on while what it hangs on goes to `anchor`. */
  advance(deltaSeconds: number, anchor: Vector3): void {
    const from = this.anchor.clone();
    this.anchor.copy(anchor);
    if (deltaSeconds === 0) return;
    const steps = Math.ceil(deltaSeconds / LONGEST_STEP - 1e-6);
    const step = deltaSeconds / steps;
    const carried = anchor.clone().sub(from).divideScalar(deltaSeconds);
    for (let i = 1; i <= steps; i++) {
      const pull = from.clone().lerp(anchor, i / steps).sub(this.at).multiplyScalar(this.stiffness);
      this.velocity.addScaledVector(pull, step).addScaledVector(this.velocity.clone().sub(carried), -this.drag * step);
      this.at.addScaledVector(this.velocity, step);
    }
  }
}
