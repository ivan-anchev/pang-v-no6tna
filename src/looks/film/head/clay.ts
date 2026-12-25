import { BufferAttribute, BufferGeometry } from 'three';
import type { Vec3 } from '../../../geometry/sdf';
import { vertexNormals } from '../../../geometry/topology';

/** A surface as something to be modelled: every place on it once, however many vertices share it, and which places are next to it. */
export class Clay {
  private readonly start: Uint32Array;
  private readonly next: Uint32Array;

  constructor(
    /** Where each place is. */
    readonly at: Float32Array,
    /** How far each way his face can move carries it. */
    readonly moves: readonly Float32Array[],
    /** Its triangles, as places. */
    readonly corners: Uint32Array,
    /** Which place each vertex of the model it was made of is. */
    readonly placeOf: Uint32Array,
  ) {
    [this.start, this.next] = neighbours(corners, at.length / 3);
  }

  static of(geometry: BufferGeometry): Clay {
    const positions = geometry.getAttribute('position').array;
    const { placeOf, vertices } = firstInEachPlace(positions);
    const gather = (values: ArrayLike<number>) => {
      const gathered = new Float32Array(vertices.length * 3);
      vertices.forEach((vertex, place) => {
        for (let axis = 0; axis < 3; axis++) gathered[place * 3 + axis] = values[vertex * 3 + axis]!;
      });
      return gathered;
    };
    const moves = (geometry.morphAttributes['position'] ?? []).map(({ array }) => gather(array));
    return new Clay(gather(positions), moves, Uint32Array.from(geometry.index!.array, (vertex) => placeOf[vertex]!), placeOf);
  }

  get count(): number {
    return this.at.length / 3;
  }

  place(i: number): Vec3 {
    return [this.at[i * 3]!, this.at[i * 3 + 1]!, this.at[i * 3 + 2]!];
  }

  /** Draws every value towards the middle of its neighbours', `strokes` times over. `share` says how far each time, place by place. */
  smooth(values: Float32Array, strokes: number, share: (place: number) => number): Float32Array {
    const size = values.length / this.count;
    const shares = Float32Array.from({ length: this.count }, (_, i) => share(i));
    let [now, next] = [Float32Array.from(values), new Float32Array(values.length)];
    for (let stroke = 0; stroke < strokes; stroke++) {
      for (let i = 0; i < this.count; i++) {
        const [from, to] = [this.start[i]!, this.start[i + 1]!];
        for (let axis = 0; axis < size; axis++) {
          let sum = 0;
          for (let n = from; n < to; n++) sum += now[this.next[n]! * size + axis]!;
          const here = now[i * size + axis]!;
          next[i * size + axis] = here + (sum / (to - from) - here) * shares[i]!;
        }
      }
      [now, next] = [next, now];
    }
    return now;
  }

  /** The way every place faces when they are `at`. */
  normals(at: Float32Array): Float32Array {
    return vertexNormals(at, this.corners);
  }
}

function firstInEachPlace(positions: ArrayLike<number>): { placeOf: Uint32Array; vertices: number[] } {
  const places = new Map<number, number>();
  const vertices: number[] = [];
  const thousandths = (i: number) => Math.round((positions[i]! + 50) * 1000);
  const placeOf = Uint32Array.from({ length: positions.length / 3 }, (_, vertex) => {
    const key = (thousandths(vertex * 3) * 2 ** 17 + thousandths(vertex * 3 + 1)) * 2 ** 17 + thousandths(vertex * 3 + 2);
    const known = places.get(key);
    if (known !== undefined) return known;
    places.set(key, vertices.length);
    return vertices.push(vertex) - 1;
  });
  return { placeOf, vertices };
}

/** Going round every triangle one way, each place meets each of its neighbours once. */
function neighbours(corners: Uint32Array, count: number): [start: Uint32Array, next: Uint32Array] {
  const start = new Uint32Array(count + 1);
  for (const corner of corners) start[corner + 1]!++;
  for (let i = 0; i < count; i++) start[i + 1]! += start[i]!;
  const [filled, next] = [Uint32Array.from(start), new Uint32Array(corners.length)];
  for (let t = 0; t < corners.length; t += 3)
    for (let c = 0; c < 3; c++) next[filled[corners[t + c]!]!++] = corners[t + ((c + 1) % 3)]!;
  return [start, next];
}

/** `clay` as a geometry with the ways his face can move, and with `extras` for each place. */
export function toGeometry(clay: Clay, extras: Record<string, readonly [Float32Array, number]>): BufferGeometry {
  const attribute = (values: Float32Array, size: number) => new BufferAttribute(Float32Array.from(values), size);
  const normals = clay.normals(clay.at);
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(clay.corners, 1));
  geometry.setAttribute('position', attribute(clay.at, 3));
  geometry.setAttribute('normal', attribute(normals, 3));
  for (const [name, [values, size]] of Object.entries(extras)) geometry.setAttribute(name, attribute(values, size));
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes['position'] = clay.moves.map((move) => attribute(move, 3));
  geometry.morphAttributes['normal'] = clay.moves.map((move) => {
    const moved = clay.normals(clay.at.map((value, i) => value + move[i]!));
    return attribute(moved.map((value, i) => value - normals[i]!), 3);
  });
  return geometry;
}
