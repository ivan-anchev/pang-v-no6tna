import { Vector4, type Matrix4, type Vector3 } from 'three';
import { endsOf, type FleshPart } from '../body/body-part';
import { isUnderTrousers, limbOf, pushes } from '../outfit/contact';

/** Numbers of four a body part takes: its two ends with their radii, then its limb, whether trousers cover it, whether it leaves the cloth of his legs alone, and the limb its other end is on. */
export const PER_PART = 3;
const LEGS = ['thighL', 'thighR'].map(limbOf);

/** The body under the clothes, laid out for the graphics card as tapered capsules: those of his trunk first, then his arms and legs. */
export class BodyShapes {
  /** How many of them are his trunk's, and how many there are. */
  readonly trunk: number;
  readonly count: number;
  private readonly body: readonly FleshPart[];
  readonly now: Vector4[];
  readonly before: Vector4[];

  constructor(body: readonly FleshPart[]) {
    const isTrunk = ({ bone }: FleshPart) => limbOf(bone) === 0;
    const trunk = body.filter(isTrunk);
    this.body = [...trunk, ...body.filter((part) => !isTrunk(part))];
    [this.trunk, this.count] = [trunk.length, body.length];
    this.now = blankFor(body);
    this.before = blankFor(body);
  }

  /** Moves the body to where his bones are. */
  follow(matrices: readonly Matrix4[]): void {
    this.now.forEach((value, i) => this.before[i]!.copy(value));
    this.body.forEach((part, i) => {
      const { bone, toBone = bone, fromRadius, toRadius } = part;
      const [from, to] = endsOf(part, matrices);
      this.place(i * PER_PART, from, fromRadius);
      this.place(i * PER_PART + 1, to, toRadius);
      this.now[i * PER_PART + 2]!.set(limbOf(bone), isUnderTrousers(bone) ? 1 : 0, LEGS.some((limb) => !pushes(bone, limb)) ? 1 : 0, limbOf(toBone));
    });
  }

  /** Forgets where the body came from, for when he is put somewhere else in one jump. */
  settle(): void {
    this.now.forEach((value, i) => this.before[i]!.copy(value));
  }

  private place(slot: number, { x, y, z }: Vector3, radius: number): void {
    this.now[slot]!.set(x, y, z, radius);
  }
}

const blankFor = (body: readonly FleshPart[]) => Array.from({ length: body.length * PER_PART }, () => new Vector4());
