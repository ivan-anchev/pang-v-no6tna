import type { Vec3 } from './sdf';
import { collectEdges, vertexNormals, type Edge } from './topology';
import { add, cross, dot, length, normalize, subtract } from './vec';

/** How much a rim counts against the surface beside it: nothing holds it in place but this. */
const RIM = 4;
/** How far a triangle may face from where the surface faced at its corners before it counts as turned over, as a cosine. */
const MOST_TURNED = 0.25;
/** How much worse that is than lying as far off the surface as the triangle is large. */
const TURNED_OVER = 20;
/** Numbers in what `Errors` keeps for a vertex in one shape: a symmetric 4 by 4 matrix. */
const TERMS = 10;

/** The three vertices of one. */
type Triangle = readonly [number, number, number];

/**
 * The same surface in ever fewer triangles, on some of its own vertices: once for each of `counts`, which go down. `shapes` are ways it
 * is bent, each with a place for every vertex. Triangles stay wherever any of them has a fold or an edge, and go first where all are flat.
 * Where `outside`, some of the triangles, ends, the surface keeps an edge even if it goes on from there: a hem is turned in by so little that it would pass for flat.
 */
export function fewerTriangles(indices: Uint32Array, shapes: readonly Float32Array[], counts: readonly number[], outside?: Uint32Array): Uint32Array[] {
  const surface = new Shrinking(indices, shapes, [indices, ...(outside ? [outside] : [])].flatMap(openEdges));
  return counts.map((count) => {
    surface.shrinkTo(count);
    return surface.triangles;
  });
}

/** Vertex `gone` moves on to its neighbour `kept`, and what lay between them closes up. */
interface Merge {
  gone: number;
  kept: number;
  cost: number;
  /** What `cost` would be if no triangle turned over. Which ones do takes long to find out, so it waits until the merge would be next. */
  atLeast: number;
  /** How often either had changed when that was worked out. */
  age: number;
  /** How often anything next to `gone` had changed when it was found out which triangles turn over, if it was. */
  stirred?: number;
}

class Shrinking {
  private readonly corners: Uint32Array;
  private readonly isThere: Uint8Array;
  private readonly around: Set<number>[];
  private readonly ages: Uint32Array;
  private readonly stirs: Uint32Array;
  private readonly errors: Errors;
  /** The next vertices along the rim for each that is on one. */
  private readonly alongRim = new Map<number, Set<number>>();
  /** Which way the surface faced at each vertex, in every shape. */
  private readonly facings: Float32Array[];
  private readonly queue = new Queue();
  private left: number;

  constructor(indices: Uint32Array, private readonly shapes: readonly Float32Array[], rims: readonly Edge[]) {
    this.corners = indices.slice();
    this.left = indices.length / 3;
    this.isThere = new Uint8Array(this.left).fill(1);
    const vertices = shapes[0]!.length / 3;
    [this.ages, this.stirs] = [new Uint32Array(vertices), new Uint32Array(vertices)];
    this.around = Array.from({ length: vertices }, () => new Set<number>());
    indices.forEach((v, corner) => this.around[v]!.add(Math.floor(corner / 3)));
    this.errors = new Errors(indices, shapes, rims);
    for (const { a, b } of rims) this.linkAlongRim(a, b);
    this.facings = shapes.map((shape) => vertexNormals(shape, indices));
    for (const { a, b } of collectEdges(indices).values()) this.consider(a, b);
  }

  get triangles(): Uint32Array {
    return this.corners.filter((_, corner) => this.isThere[Math.floor(corner / 3)] === 1);
  }

  shrinkTo(count: number): void {
    while (this.left > count) {
      const merge = this.queue.take();
      if (!merge) return;
      if (merge.age !== this.ageOf(merge) || !this.staysWhole(merge)) continue;
      const stirred = this.stirs[merge.gone]!;
      if (merge.stirred === stirred) this.carryOut(merge);
      else this.queue.add({ ...merge, cost: merge.atLeast + this.turnedOver(merge), stirred });
    }
  }

  private ageOf({ gone, kept }: Pick<Merge, 'gone' | 'kept'>): number {
    return this.ages[gone]! + this.ages[kept]!;
  }

  private consider(a: number, b: number): void {
    for (const [gone, kept] of [[a, b], [b, a]] as const) {
      const atLeast = this.errors.of(gone, kept);
      this.queue.add({ gone, kept, cost: atLeast, atLeast, age: this.ageOf({ gone, kept }) });
    }
  }

  private cornersOf(t: number): Triangle {
    return triangleAt(this.corners, t * 3);
  }

  private neighbours(v: number): Set<number> {
    const found = new Set([...this.around[v]!].flatMap((t) => [...this.cornersOf(t)]));
    found.delete(v);
    return found;
  }

  private shared(a: number, b: number): number[] {
    return [...this.around[a]!].filter((t) => this.around[b]!.has(t));
  }

  private linkAlongRim(a: number, b: number): void {
    for (const [from, to] of [[a, b], [b, a]] as const) this.alongRim.set(from, (this.alongRim.get(from) ?? new Set()).add(to));
  }

  /** Whether no triangles end up back to back, and what is on a rim stays on it. */
  private staysWhole({ gone, kept }: Merge): boolean {
    const others = this.neighbours(kept);
    const [across, triangles] = [[...this.neighbours(gone)].filter((v) => others.has(v)), this.shared(gone, kept)];
    return across.length === triangles.length && (this.alongRim.get(gone)?.has(kept) ?? true);
  }

  /** What it costs that triangles turn over, in every shape. Cloth that is crumpled up in one of them has some that do whatever is done, so it can't be ruled out. */
  private turnedOver({ gone, kept }: Merge): number {
    const moving = [...this.around[gone]!].filter((t) => !this.around[kept]!.has(t)).map((t) => this.cornersOf(t));
    const moved = moving.map(([a, b, c]): Triangle => [a === gone ? kept : a, b === gone ? kept : b, c === gone ? kept : c]);
    return sum(this.shapes.map((shape, s) => sum(moving.map((from, i) => Math.max(0, inwards(shape, this.facings[s]!, moved[i]!) - inwards(shape, this.facings[s]!, from))))));
  }

  private carryOut({ gone, kept }: Merge): void {
    for (const t of this.shared(gone, kept)) {
      this.isThere[t] = 0;
      this.left--;
      for (const v of this.cornersOf(t)) this.around[v]!.delete(t);
    }
    for (const t of this.around[gone]!) {
      this.corners[t * 3 + this.cornersOf(t).indexOf(gone)] = kept;
      this.around[kept]!.add(t);
    }
    this.around[gone]!.clear();
    this.closeRim(gone, kept);
    this.errors.join(gone, kept);
    this.ages[gone]!++;
    this.ages[kept]!++;
    this.stirs[kept]!++;
    for (const v of this.neighbours(kept)) {
      this.stirs[v]!++;
      this.consider(v, kept);
    }
  }

  /** Has the rim go on from `kept` to whatever came after `gone`. */
  private closeRim(gone: number, kept: number): void {
    for (const next of this.alongRim.get(gone) ?? []) {
      this.alongRim.get(next)!.delete(gone);
      if (next !== kept) this.linkAlongRim(next, kept);
    }
    this.alongRim.delete(gone);
  }
}

/** How far a vertex would end up from the surface as it was, for each vertex and in every shape: the squared distances to all the planes that met there, weighed by how much surface lay in each. */
class Errors {
  private readonly planes: Float64Array[];

  constructor(indices: Uint32Array, private readonly shapes: readonly Float32Array[], rims: readonly Edge[]) {
    this.planes = shapes.map((shape) => new Float64Array((shape.length / 3) * TERMS));
    shapes.forEach((shape, s) => {
      for (let t = 0; t < indices.length; t += 3) {
        const corners = triangleAt(indices, t);
        const facing = facingOf(shape, corners);
        this.addPlane(s, corners, facing, length(facing));
      }
      for (const { a, b, opposite } of rims) {
        const along = subtract(point(shape, b), point(shape, a));
        this.addPlane(s, [a, b], cross(along, facingOf(shape, [a, b, opposite[0]!])), RIM * dot(along, along));
      }
    });
  }

  /** Adds the plane through `corners` that faces `facing` to each of them. */
  private addPlane(s: number, corners: readonly number[], facing: Vec3, weight: number): void {
    const out = normalize(facing);
    const [x, y, z] = out;
    const off = -dot(out, point(this.shapes[s]!, corners[0]!));
    const terms = [x * x, x * y, x * z, x * off, y * y, y * z, y * off, z * z, z * off, off * off];
    for (const v of corners) for (let i = 0; i < TERMS; i++) this.planes[s]![v * TERMS + i]! += weight * terms[i]!;
  }

  /** What it costs to do without `gone` and have `kept` in its place. */
  of(gone: number, kept: number): number {
    let total = 0;
    this.planes.forEach((planes, s) => {
      const [x, y, z] = point(this.shapes[s]!, kept);
      const term = (i: number) => planes[gone * TERMS + i]! + planes[kept * TERMS + i]!;
      total += Math.max(0, x * x * term(0) + 2 * x * y * term(1) + 2 * x * z * term(2) + 2 * x * term(3) + y * y * term(4) + 2 * y * z * term(5) + 2 * y * term(6) + z * z * term(7) + 2 * z * term(8) + term(9));
    });
    return total;
  }

  join(gone: number, kept: number): void {
    for (const planes of this.planes) for (let i = 0; i < TERMS; i++) planes[kept * TERMS + i]! += planes[gone * TERMS + i]!;
  }
}

/** Hands out whatever costs least. */
class Queue {
  private readonly heap: Merge[] = [];

  add(merge: Merge): void {
    let at = this.heap.push(merge) - 1;
    while (at > 0) {
      const above = (at - 1) >> 1;
      if (this.heap[above]!.cost <= merge.cost) break;
      this.heap[at] = this.heap[above]!;
      at = above;
    }
    this.heap[at] = merge;
  }

  take(): Merge | undefined {
    const [first, last] = [this.heap[0], this.heap.pop()];
    if (this.heap.length > 0) this.sink(last!);
    return first;
  }

  private sink(merge: Merge): void {
    let at = 0;
    for (;;) {
      let below = 2 * at + 1;
      if (below + 1 < this.heap.length && this.heap[below + 1]!.cost < this.heap[below]!.cost) below++;
      if (below >= this.heap.length || this.heap[below]!.cost >= merge.cost) break;
      this.heap[at] = this.heap[below]!;
      at = below;
    }
    this.heap[at] = merge;
  }
}

const openEdges = (indices: Uint32Array) => [...collectEdges(indices).values()].filter(({ opposite }) => opposite.length === 1);
const triangleAt = (indices: Uint32Array, first: number): Triangle => [indices[first]!, indices[first + 1]!, indices[first + 2]!];
const point = (shape: Float32Array, v: number): Vec3 => [shape[v * 3]!, shape[v * 3 + 1]!, shape[v * 3 + 2]!];
const sum = (numbers: readonly number[]) => numbers.reduce((total, each) => total + each, 0);
/** Which way a triangle faces, twice as long as it is large. */
function facingOf(shape: Float32Array, [a, b, c]: Triangle): Vec3 {
  const from = point(shape, a);
  return cross(subtract(point(shape, b), from), subtract(point(shape, c), from));
}

/** What it costs that a triangle faces against the surface it stands for: nothing if it doesn't. */
function inwards(shape: Float32Array, facings: Float32Array, triangle: Triangle): number {
  const facing = facingOf(shape, triangle);
  const [a, b, c] = triangle;
  const meant = normalize(add(add(point(facings, a), point(facings, b)), point(facings, c)));
  return dot(facing, meant) < MOST_TURNED * length(facing) ? TURNED_OVER * dot(facing, facing) : 0;
}
