import { POSITION_BITS, type PackedStrands } from './packed';
import type { Vec3 } from '../../geometry/sdf';

/** Packed hairs, read one point at a time. It undoes what `packStrands` did, as `Polylines` does on the graphics card. */
export class Strands {
  constructor(private readonly packed: PackedStrands) {}

  /** They lie in random order: any number of them from the start is an even sample. */
  get count(): number {
    return this.packed.strandCount;
  }

  /** How many points each has, from its root to its tip. */
  get steps(): number {
    return this.packed.pointsPerStrand;
  }

  /** In head space, in centimetres. */
  at(strand: number, step: number): Vec3 {
    const { corner, size } = this.packed;
    const [low, high] = this.words(strand, step);
    const shares = [bits(low, 0, POSITION_BITS), bits(low, 14, POSITION_BITS), ((low >>> 28) | ((high & 0x3ff) << 4)) / (2 ** POSITION_BITS - 1)];
    return [corner[0] + shares[0]! * size[0], corner[1] + shares[1]! * size[1], corner[2] + shares[2]! * size[2]];
  }

  /** Which way is out of his skin there. */
  outwards(strand: number, step: number): Vec3 {
    const [, high] = this.words(strand, step);
    const [u, v] = [bits(high, 10, 8) * 2 - 1, bits(high, 18, 8) * 2 - 1];
    const z = 1 - Math.abs(u) - Math.abs(v);
    const under = Math.max(0, -z);
    const [x, y] = [u - Math.sign(u) * under, v - Math.sign(v) * under];
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  }

  /** Linear, where it is brightest. */
  colour(strand: number): Vec3 {
    const word = this.packed.strands[strand * 2]!;
    return [bits(word, 0, 10) ** 2, bits(word, 10, 10) ** 2, bits(word, 20, 10) ** 2];
  }

  private words(strand: number, step: number): [number, number] {
    const point = (strand * this.packed.pointsPerStrand + step) * 2;
    return [this.packed.points[point]!, this.packed.points[point + 1]!];
  }
}

const bits = (word: number, from: number, count: number) => ((word >>> from) & (2 ** count - 1)) / (2 ** count - 1);
