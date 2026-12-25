import { BufferAttribute, Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { exp, uniform, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Vec3 } from '../../geometry/sdf';
import type { Carry } from '../materials/hair';
import { CENTIMETRE, type HeadSpace } from './head-space';

/** How far from the middle of an eye its surroundings still grow along with it, in centimetres. */
const REACH = 1.9;

/** Makes his eyes bigger where they are, with the lids, brows and lashes round them. */
export class WideEyes {
  private readonly growth = uniform(0);
  private readonly middles: readonly Vector3[];
  private readonly skin: { attribute: BufferAttribute; asIs: Float32Array; moves: boolean }[];

  /** `skin` is in the bind pose. */
  constructor(skin: BufferGeometry, private readonly eyes: readonly Mesh[], private readonly space: HeadSpace) {
    this.middles = eyes.map(({ position }: Object3D) => position.clone());
    const keep = (moves: boolean) => (attribute: BufferAttribute) => ({ attribute, asIs: Float32Array.from(attribute.array), moves });
    this.skin = [
      keep(false)(skin.getAttribute('position') as BufferAttribute),
      ...(skin.morphAttributes['position'] as BufferAttribute[]).map(keep(true)),
    ];
  }

  /** Takes the hair round them along. */
  readonly carry: Carry = (at) => this.middles.reduce<Node<'vec3'>>((moved, middle) => {
    const from = at.sub(vec3(...middle.toArray()));
    return moved.add(from.mul(exp(from.dot(from).div(-REACH * REACH))).mul(this.growth));
  }, at);

  resize(size: number): void {
    if (size - 1 === this.growth.value) return;
    this.growth.value = size - 1;
    for (const eye of this.eyes) eye.scale.setScalar(size);
    const shares = this.shares();
    for (const { attribute, asIs, moves } of this.skin) {
      const array = attribute.array as Float32Array;
      shares.forEach(({ from, share }, v) => {
        // What moves the skin round an eye has that much further to go.
        for (let axis = 0; axis < 3; axis++) array[v * 3 + axis] = moves ? asIs[v * 3 + axis]! * (1 + share) : asIs[v * 3 + axis]! + from[axis]! * share * CENTIMETRE;
      });
      attribute.needsUpdate = true;
    }
  }

  /** For each vertex of the skin, how far it is from the nearer eye, in centimetres, and how much of that it moves out. */
  private shares(): { from: Vec3; share: number }[] {
    const [{ asIs }] = this.skin as [WideEyes['skin'][number]];
    return Array.from({ length: asIs.length / 3 }, (_, v) => {
      const at = [0, 1, 2].map((axis) => (asIs[v * 3 + axis]! - this.space.origin[axis]!) / CENTIMETRE);
      const { x, y, z } = this.middles[at[0]! * this.middles[0]!.x > 0 ? 0 : 1]!;
      const from: Vec3 = [at[0]! - x, at[1]! - y, at[2]! - z];
      return { from, share: this.growth.value * Math.exp(-(from[0] ** 2 + from[1] ** 2 + from[2] ** 2) / REACH ** 2) };
    });
  }
}
