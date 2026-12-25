import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../../geometry/sdf';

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
  ) {
    [this.start, this.next] = neighbours(corners, at.length / 3);
  }

  static of(geometry: BufferGeometry): Clay {
    const positions = geometry.getAttribute('position').array;
    const { placeOf, vertices } = firstInEachPlace(positions);
    const gather = (values: ArrayLike<number>) => Float32Array.from({ length: vertices.length * 3 }, (_, i) => values[vertices[Math.floor(i / 3)]! * 3 + (i % 3)]!);
    const moves = (geometry.morphAttributes['position'] ?? []).map(({ array }) => gather(array));
    return new Clay(gather(positions), moves, Uint32Array.from(geometry.index!.array, (vertex) => placeOf[vertex]!));
  }

  /** The triangles that `keep` a place, each cut into four. `spread` brings values along that every place of this one has. */
  finer(keep: (place: number) => boolean): { clay: Clay; spread: (values: Float32Array) => Float32Array } {
    const [known, parents]: [Map<number, number>, [number, number][]] = [new Map(), []];
    const between = (a: number, b: number) => {
      const key = Math.min(a, b) * this.count + Math.max(a, b);
      if (!known.has(key)) known.set(key, parents.push([a, b]) - 1);
      return known.get(key)!;
    };
    const corners: number[] = [];
    for (let t = 0; t < this.corners.length; t += 3) {
      const [a, b, c] = [this.corners[t]!, this.corners[t + 1]!, this.corners[t + 2]!];
      if (!keep(a) && !keep(b) && !keep(c)) continue;
      const [p, q, r, ab, bc, ca] = [between(a, a), between(b, b), between(c, c), between(a, b), between(b, c), between(c, a)];
      corners.push(p, ab, ca, ab, q, bc, ca, bc, r, ab, bc, ca);
    }
    const spread = (values: Float32Array) => {
      const size = values.length / this.count;
      return Float32Array.from({ length: parents.length * size }, (_, i) => {
        const [[a, b], axis] = [parents[Math.floor(i / size)]!, i % size];
        return (values[a * size + axis]! + values[b * size + axis]!) / 2;
      });
    };
    return { clay: new Clay(spread(this.at), this.moves.map(spread), Uint32Array.from(corners)), spread };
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
    const normals = new Float32Array(at.length);
    for (let t = 0; t < this.corners.length; t += 3) {
      const [a, b, c] = [this.corners[t]! * 3, this.corners[t + 1]! * 3, this.corners[t + 2]! * 3];
      const [ux, uy, uz] = [at[b]! - at[a]!, at[b + 1]! - at[a + 1]!, at[b + 2]! - at[a + 2]!];
      const [vx, vy, vz] = [at[c]! - at[a]!, at[c + 1]! - at[a + 1]!, at[c + 2]! - at[a + 2]!];
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const corner of [a, b, c]) {
        normals[corner]! += x;
        normals[corner + 1]! += y;
        normals[corner + 2]! += z;
      }
    }
    for (let i = 0; i < normals.length; i += 3) {
      const length = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
      for (let axis = 0; axis < 3; axis++) normals[i + axis]! /= length;
    }
    return normals;
  }
}

function firstInEachPlace(positions: ArrayLike<number>): { placeOf: Uint32Array; vertices: number[] } {
  const known = new Map<number, number>();
  const vertices: number[] = [];
  const placeOf = Uint32Array.from({ length: positions.length / 3 }, (_, vertex) => {
    const key = [0, 1, 2].reduce((sum, axis) => sum * 2 ** 17 + Math.round((positions[vertex * 3 + axis]! + 50) * 1000), 0);
    const place = known.get(key) ?? vertices.length;
    if (place === vertices.length) {
      known.set(key, place);
      vertices.push(vertex);
    }
    return place;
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
