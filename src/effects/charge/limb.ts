import { Vector3 } from 'three';
import type { Fighter } from '../../character';
import type { BoneName, Side } from '../../character/rig/skeleton';

/** What of a man smoke winds round: the bones along it, and how thick he is at each with his clothes on, in metres. */
interface Shape {
  bones: readonly BoneName[];
  thick: readonly number[];
  /** How much smoke it gives off, at rest and at speed, as a share of what is usual. */
  smokes: { still: number; fast: number };
}
export const armOf = (side: Side): Shape => ({ bones: [`upperArm${side}`, `forearm${side}`, `hand${side}`, `middle2${side}`], thick: [0.075, 0.06, 0.042, 0.05], smokes: { still: 1, fast: 1.5 } });
export const legOf = (side: Side): Shape => ({ bones: [`shin${side}`, `foot${side}`, `toes${side}`], thick: [0.085, 0.06, 0.055], smokes: { still: 0.4, fast: 0.6 } });

/** How the air is right next to a limb. */
export interface Beside {
  /** Along it, towards the fist or the foot. */
  along: Vector3;
  /** Straight away from it. */
  out: Vector3;
  /** How he moves there, in metres a second. */
  velocity: Vector3;
}

/** An arm or a leg on its way over the stage: where it is, and where it was one picture ago. */
export class Limb {
  private readonly now: Vector3[];
  private readonly before: Vector3[];
  private seconds = 0;

  constructor(private readonly him: Pick<Fighter, 'figure'>, private readonly shape: Shape) {
    this.now = shape.bones.map(() => new Vector3());
    this.before = shape.bones.map(() => new Vector3());
  }

  /** He has been put here in one jump. */
  settle(): void {
    this.find();
    this.now.forEach((joint, i) => this.before[i]!.copy(joint));
    this.seconds = 0;
  }

  /** He has moved here over so many `seconds`. */
  advance(seconds: number): void {
    if (seconds === 0) return;
    this.now.forEach((joint, i) => this.before[i]!.copy(joint));
    this.find();
    this.seconds = seconds;
  }

  get smokes(): Shape['smokes'] {
    return this.shape.smokes;
  }

  /** How fast his fist or his foot goes at the other man, in metres a second. Less than nothing as he draws it back. */
  get thrownAt(): number {
    return this.seconds === 0 ? 0 : (this.now.at(-1)!.x - this.before.at(-1)!.x) * this.him.figure.towards / this.seconds;
  }

  /** How far his fist or his foot has come in the last picture, in metres. */
  get swept(): number {
    return this.now.at(-1)!.distanceTo(this.before.at(-1)!);
  }

  /** The middle of it at a share of the way down it, from 0 to 1, as it was `ago`, from 0 for now to 1 for one picture ago, and how it is there. Returns how thick he is there. */
  middle(share: number, ago: number, into: Vector3, { along, velocity }: Beside): number {
    const { thick } = this.shape;
    const at = share * (thick.length - 1);
    const from = Math.min(thick.length - 2, Math.floor(at));
    const on = at - from;
    along.subVectors(this.now[from + 1]!, this.now[from]!).normalize();
    this.moved(from, on, velocity);
    into.lerpVectors(this.now[from]!, this.now[from + 1]!, on).addScaledVector(velocity, -ago * this.seconds);
    return thick[from]! + (thick[from + 1]! - thick[from]!) * on;
  }

  /** Tells how it is at a place that was near it one picture ago. Returns how far that is from his skin or his clothes, in metres. */
  beside(place: Vector3, { along, out, velocity }: Beside): number {
    const { thick } = this.shape;
    let [nearest, piece, share] = [Infinity, 0, 0];
    for (let i = 0; i < thick.length - 1; i++) {
      const [from, to] = [this.before[i]!, this.before[i + 1]!];
      along.subVectors(to, from);
      const on = Math.min(1, Math.max(0, out.subVectors(place, from).dot(along) / along.lengthSq()));
      const far = out.addScaledVector(along, -on).lengthSq();
      if (far < nearest) [nearest, piece, share] = [far, i, on];
    }
    const [from, to] = [this.before[piece]!, this.before[piece + 1]!];
    along.subVectors(to, from);
    out.subVectors(place, from).addScaledVector(along, -share);
    along.normalize();
    const away = out.length();
    out.divideScalar(Math.max(away, 1e-6));
    this.moved(piece, share, velocity);
    return away - (thick[piece]! + (thick[piece + 1]! - thick[piece]!) * share);
  }

  /** How fast he moves so far down one piece of it. */
  private moved(piece: number, on: number, velocity: Vector3): void {
    velocity.lerpVectors(this.now[piece]!, this.now[piece + 1]!, on).sub(WAS.lerpVectors(this.before[piece]!, this.before[piece + 1]!, on)).divideScalar(Math.max(this.seconds, 1e-6));
  }

  private find(): void {
    const { bones } = this.him.figure.rig;
    this.shape.bones.forEach((name, i) => {
      bones[name].updateWorldMatrix(true, false);
      this.now[i]!.setFromMatrixPosition(bones[name].matrixWorld);
    });
  }
}

const WAS = new Vector3();
