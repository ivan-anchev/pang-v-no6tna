import { StorageBufferAttribute, type Node } from 'three/webgpu';
import { float, normalize, select, storage, uint, vec2, vec3, type uniform } from 'three/tsl';
import { MOST_EXPOSED, MOVE_BITS, POSITION_BITS, SHADE_BITS, WIDEST, type PackedStrands } from './packed';

type Uniform<T extends 'vec2' | 'vec3'> = ReturnType<typeof uniform<T>>;

/** A hair's looks, the same all along it. */
export interface StrandLook {
  colour: Node<'vec3'>;
  /** In centimetres. */
  width: Node<'float'>;
  shade: Node<'float'>;
  exposure: Node<'float'>;
}

/** Reads packed hairs in the vertex shader. It undoes what `packStrands` did, so the two change together. */
export class Polylines {
  private readonly points;
  private readonly strands;
  private readonly moves;

  constructor(private readonly packed: PackedStrands) {
    this.points = storage(new StorageBufferAttribute(packed.points, 2), 'uvec2').toReadOnly();
    this.strands = storage(new StorageBufferAttribute(packed.strands, 2), 'uvec2').toReadOnly();
    this.moves = packed.morphs.map((moves) => storage(new StorageBufferAttribute(moves, 1), 'uint').toReadOnly());
  }

  look(strand: Node<'uint'>): StrandLook {
    const words = this.strands.element(strand).toVar();
    const root = vec3(bits(words.x, 0, 10), bits(words.x, 10, 10), bits(words.x, 20, 10));
    return {
      colour: root.mul(root),
      width: bits(words.y, 0, 16).mul(WIDEST),
      shade: bits(words.y, 16, 8),
      exposure: bits(words.y, 24, 8).mul(MOST_EXPOSED),
    };
  }

  /** Where a point is, moved by however much of each morph `mouth` asks for. */
  position(point: Node<'uint'>, mouth: Uniform<'vec2'>): Node<'vec3'> {
    const words = this.points.element(point).toVar();
    const most = 2 ** POSITION_BITS - 1;
    const z = words.x.shiftRight(uint(28)).bitOr(words.y.bitAnd(uint(0x3ff)).shiftLeft(uint(4)));
    const share = vec3(bits(words.x, 0, POSITION_BITS), bits(words.x, 14, POSITION_BITS), float(z).div(most));
    const resting = share.mul(vec3(...this.packed.size)).add(vec3(...this.packed.corner));
    return this.moves.reduce<Node<'vec3'>>((at, moves, m) => at.add(this.move(moves.element(point)).mul(m === 0 ? mouth.x : mouth.y)), resting);
  }

  normal(point: Node<'uint'>): Node<'vec3'> {
    const word = this.points.element(point).y;
    const flat = vec2(bits(word, 10, 8), bits(word, 18, 8)).mul(2).sub(1).toVar();
    const height = flat.x.abs().add(flat.y.abs()).oneMinus().toVar();
    const under = height.negate().max(0);
    return normalize(vec3(
      flat.x.add(select(flat.x.lessThan(0), under, under.negate())),
      flat.y.add(select(flat.y.lessThan(0), under, under.negate())),
      height,
    ));
  }

  /** How bright the hair is here, against its brightest point. */
  brightness(point: Node<'uint'>): Node<'float'> {
    return bits(this.points.element(point).y, 26, SHADE_BITS);
  }

  private move(word: Node<'uint'>): Node<'vec3'> {
    const packed = word.toVar();
    return vec3(bits(packed, 0, MOVE_BITS), bits(packed, 10, MOVE_BITS), bits(packed, 20, MOVE_BITS)).mul(2).sub(1).mul(this.packed.reach);
  }
}

/** Reads `count` bits of a word, as a share of the most they can hold. */
function bits(word: Node<'uint'>, from: number, count: number): Node<'float'> {
  const most = 2 ** count - 1;
  return float(word.shiftRight(uint(from)).bitAnd(uint(most))).div(most);
}
