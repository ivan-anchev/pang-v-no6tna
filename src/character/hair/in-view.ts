import { StorageBufferAttribute, type Node } from 'three/webgpu';
import { instanceIndex, storage } from 'three/tsl';
import { sideTowards } from './sides';
import type { PackedStrands } from './packed';
import type { Vec3 } from '../../geometry/sdf';

/** Which hairs to draw for whoever looks at them from one side: those that can be seen from there, still in random order. */
export class InView {
  private readonly listed: StorageBufferAttribute;
  private count = 0;
  private side = -1;

  constructor(private readonly packed: PackedStrands) {
    this.listed = new StorageBufferAttribute(new Uint32Array(packed.strandCount), 1);
  }

  /** The hair that is being drawn, in the vertex shader. */
  strand(): Node<'uint'> {
    return storage(this.listed, 'uint').toReadOnly().element(instanceIndex);
  }

  /** Call with the way to whoever looks, in head space, before drawing. */
  lookFrom(way: Vec3): void {
    const side = sideTowards(way);
    if (side === this.side) return;
    this.side = side;
    const { strandCount, inSight } = this.packed;
    const list = this.listed.array;
    this.count = 0;
    for (let strand = 0; strand < strandCount; strand++) if ((inSight[strand]! >>> side) & 1) list[this.count++] = strand;
    this.listed.needsUpdate = true;
  }

  /** How many of them are among the first `drawn` hairs of all. */
  among(drawn: number): number {
    const list = this.listed.array;
    let [low, high] = [0, this.count];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[middle]! < drawn) low = middle + 1;
      else high = middle;
    }
    return low;
  }
}
