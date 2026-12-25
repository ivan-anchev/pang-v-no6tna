import { Matrix4, Vector3, Vector4 } from 'three';
import type { BodyPart } from '../body/body-part';
import { isUnderTrousers, limbOf, pushes } from '../outfit/contact';
import { BONE_INDEX } from '../rig/skeleton';

/** Numbers of four a body part takes: its two ends with their radii, then its limb, whether trousers cover it, and whether it leaves the cloth of his legs alone. */
export const PER_PART = 3;
const LEGS = ['thighL', 'thighR'].map(limbOf);

/** The body under the clothes, laid out for the graphics card as tapered capsules: those of his trunk first, then his arms and legs. */
export class BodyShapes {
  /** How many of them are his trunk's, and how many there are. */
  readonly trunk: number;
  readonly count: number;
  private readonly body: readonly BodyPart[];
  readonly now: Vector4[];
  readonly before: Vector4[];
  private readonly end = new Vector3();

  constructor(body: readonly BodyPart[]) {
    const isTrunk = ({ bone }: BodyPart) => limbOf(bone) === 0;
    const trunk = body.filter(isTrunk);
    this.body = [...trunk, ...body.filter((part) => !isTrunk(part))];
    [this.trunk, this.count] = [trunk.length, body.length];
    this.now = blankFor(body);
    this.before = blankFor(body);
  }

  /** Moves the body to where his bones are. */
  follow(matrices: readonly Matrix4[]): void {
    this.now.forEach((value, i) => this.before[i]!.copy(value));
    this.body.forEach(({ bone, from, to, fromRadius, toRadius }, i) => {
      const matrix = matrices[BONE_INDEX[bone]]!;
      this.place(i * PER_PART, from, fromRadius, matrix);
      this.place(i * PER_PART + 1, to, toRadius, matrix);
      this.now[i * PER_PART + 2]!.set(limbOf(bone), isUnderTrousers(bone) ? 1 : 0, LEGS.some((limb) => !pushes(bone, limb)) ? 1 : 0, 0);
    });
  }

  /** Forgets where the body came from, for when he is put somewhere else in one jump. */
  settle(): void {
    this.now.forEach((value, i) => this.before[i]!.copy(value));
  }

  private place(slot: number, point: readonly [number, number, number], radius: number, matrix: Matrix4): void {
    const { x, y, z } = this.end.set(...point).applyMatrix4(matrix);
    this.now[slot]!.set(x, y, z, radius);
  }
}

const blankFor = (body: readonly BodyPart[]) => Array.from({ length: body.length * PER_PART }, () => new Vector4());
