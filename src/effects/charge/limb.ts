import { Vector3 } from 'three';
import type { Fighter } from '../../character';
import type { Thrown } from '../../character/figure';
import type { BoneName, Side } from '../../character/rig/skeleton';
import { clamp } from '../../geometry/sdf';

/** What of a man leaves smoke behind: the bones along it, and how thick he is at each with his clothes on, in metres. */
interface Shape {
  bones: readonly BoneName[];
  thick: readonly number[];
  /** How much smoke comes off it, at rest and at speed, as a share of what is usual. */
  smokes: { still: number; fast: number };
  /** What he strikes with when it is this that he throws at the other man. */
  strikesAs: readonly Thrown['with'][];
}
export const armOf = (side: Side): Shape => ({ bones: [`upperArm${side}`, `forearm${side}`, `hand${side}`, `middle2${side}`], thick: [0.075, 0.06, 0.042, 0.05], smokes: { still: 1, fast: 1 }, strikesAs: ['fist', 'shoulder'] });
export const legOf = (side: Side): Shape => ({ bones: [`shin${side}`, `foot${side}`, `toes${side}`], thick: [0.085, 0.06, 0.055], smokes: { still: 0, fast: 0.8 }, strikesAs: ['leg', 'knee'] });

/** From how fast to how fast a blow goes at the other man it leaves a trail, in metres a second. */
const FAST = { from: 3, to: 6 };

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

  /** How much of a blow his fist or his foot is, from 0 as he waits, walks or draws it back to 1 as it flies at the other man. */
  get thrown(): number {
    const { figure } = this.him;
    if (this.seconds === 0 || !figure.thrown || !this.shape.strikesAs.includes(figure.thrown.with)) return 0;
    const fast = (this.now.at(-1)!.x - this.before.at(-1)!.x) * figure.towards / this.seconds;
    return clamp((fast - FAST.from) / (FAST.to - FAST.from), 0, 1);
  }

  /** How far his fist or his foot has come in the last picture, in metres. */
  get swept(): number {
    return this.now.at(-1)!.distanceTo(this.before.at(-1)!);
  }

  /** The middle of it at a share of the way down it, from 0 to 1, as it was `ago`, from 0 for now to 1 for one picture ago, and how it `moves` there, in metres a second. Returns how thick he is there. */
  middle(share: number, ago: number, into: Vector3, moves: Vector3): number {
    const { thick } = this.shape;
    const at = share * (thick.length - 1);
    const from = Math.min(thick.length - 2, Math.floor(at));
    const on = at - from;
    into.lerpVectors(this.now[from]!, this.now[from + 1]!, on);
    moves.copy(into).sub(WAS.lerpVectors(this.before[from]!, this.before[from + 1]!, on)).divideScalar(Math.max(this.seconds, 1e-6));
    into.addScaledVector(moves, -ago * this.seconds);
    return thick[from]! + (thick[from + 1]! - thick[from]!) * on;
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
