import type { Vec3 } from '../../geometry/sdf';
import { collectEdges, type Share } from '../../geometry/topology';
import type { Fabric } from './cloth-links';
import type { GarmentPattern } from './pattern';

/** How an edge turns back on itself, step by step, in metres: how far under the cloth it lies and how far back up along it. It ends almost on the cloth again, as if sewn down: where it stood off, every fold would fray it for whoever looks into a sleeve. */
const EDGE_FOLD = [
  { inward: 0.0035, back: 0.0005 },
  { inward: 0.006, back: 0.005 },
  { inward: 0.0022, back: 0.014 },
] as const;

/** Rings of vertices to look at above an edge; more than the turned-in side is long. */
const RINGS_UP = 3;

/** The turned-in side of every opening: strips of cloth added on to a surface. Its vertices come after the surface's own. */
export interface Lip {
  /** The surface's triangles and the strips'. */
  indices: Uint32Array;
  turned: TurnedVertex[];
}

/** A vertex on the turned-in side. It lies against the cloth above the edge, however that flares or curls. */
export interface TurnedVertex {
  /** Where it was on the flat garment before it was turned in: past the edge, as far as the cloth goes on from there. */
  flat: Vec3;
  /** The place on the cloth it lies behind, as a blend of the surface's vertices. */
  behind: Share[];
  /** The surface's vertex nearest to that place, which says which way the cloth faces there. */
  nearest: number;
  /** How far behind the cloth it lies, in metres. */
  inward: number;
  /** A vertex straight up the cloth, for the very rim, which faces away from it. Further in, it faces against the cloth. */
  rimBelow: number | null;
  /** From just over 0 at the rim to 1 up inside the opening. */
  depth: number;
}

/** Turns every open edge of a flat garment back into it, which gives hems and cuffs their thickness. */
export function foldOpenings({ positions: flat, indices }: Fabric, { hem, hemThickness }: Pick<GarmentPattern, 'hem' | 'hemThickness'>): Lip {
  const vertexCount = flat.length / 3;
  const edges = [...collectEdges(indices).values()];
  const open = edges.filter(({ opposite }) => opposite.length === 1);
  const rim = [...new Set(open.flatMap(({ a, b }) => [a, b]))];
  const slot = new Map(rim.map((v, i) => [v, i]));
  const ring = (level: number, v: number) => (level === 0 ? v : vertexCount + (level - 1) * rim.length + slot.get(v)!);
  const paths = pathsUpCloth(rim, neighboursOf(edges, vertexCount));

  const turned = EDGE_FOLD.flatMap(({ inward, back }, level) => rim.map((v, i): TurnedVertex => {
    const showing = hem(flat[v * 3]!, flat[v * 3 + 1]!, flat[v * 3 + 2]!);
    const { behind, nearest } = walk(paths[i]!, flat, back * showing);
    const above = straightAbove(paths[i]!, flat);
    return { flat: pastEdge(flat, v, above, lengthTo(level, showing, hemThickness)), behind, nearest, inward: inward * hemThickness, rimBelow: level === 0 ? above : null, depth: (level + 1) / EDGE_FOLD.length };
  }));
  const strip: number[] = [];
  for (const { a, b } of open)
    for (let level = 0; level < EDGE_FOLD.length; level++)
      strip.push(ring(level, b), ring(level, a), ring(level + 1, a), ring(level, b), ring(level + 1, a), ring(level + 1, b));
  return { indices: Uint32Array.from([...indices, ...strip]), turned };
}

/** How much cloth there is from the edge to one of the steps of the fold. */
function lengthTo(level: number, showing: number, thickness: number): number {
  const places = [{ inward: 0, back: 0 }, ...EDGE_FOLD];
  return EDGE_FOLD.slice(0, level + 1).reduce((sum, to, i) => sum + Math.hypot((to.inward - places[i]!.inward) * thickness, (to.back - places[i]!.back) * showing), 0);
}

/** The place on the flat garment `length` metres past its edge at `v`, straight on from the vertex `above`. */
function pastEdge(flat: Float32Array, v: number, above: number, length: number): Vec3 {
  const [edge, up] = [average(flat, [v]), average(flat, [above])];
  const share = length / Math.hypot(edge[0] - up[0], edge[1] - up[1], edge[2] - up[2]);
  return [edge[0] + (edge[0] - up[0]) * share, edge[1] + (edge[1] - up[1]) * share, edge[2] + (edge[2] - up[2]) * share];
}

/** The place `distance` up a path, measured on the flat cloth. */
function walk(path: readonly number[][], flat: Float32Array, distance: number): Pick<TurnedVertex, 'behind' | 'nearest'> {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1]!, path[i]!];
    const [start, end] = [average(flat, from), average(flat, to)];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
    if (left <= length) {
      const share = left / length;
      return { behind: [...evenly(from, 1 - share), ...evenly(to, share)], nearest: (share < 0.5 ? from : to)[0]! };
    }
    left -= length;
  }
  const last = path.at(-1)!;
  return { behind: evenly(last, 1), nearest: last[0]! };
}

/** The vertex most nearly straight up the cloth from an edge, as far up as the path goes. One right next to the edge may lie well to the side, and then every other bit of the rim would face its own way, and catch the sun or not. */
function straightAbove(path: readonly number[][], flat: Float32Array): number {
  const [x, y, z] = average(flat, path[0]!);
  const far = (v: number) => Math.hypot(flat[v * 3]! - x, flat[v * 3 + 1]! - y, flat[v * 3 + 2]! - z);
  return path.at(-1)!.reduce((nearest, v) => (far(v) < far(nearest) ? v : nearest));
}

const evenly = (vertices: readonly number[], total: number) => vertices.map((v): Share => [v, total / vertices.length]);

/** For each vertex of an edge, the vertices at every step from it straight into the cloth. */
function pathsUpCloth(rim: readonly number[], neighbours: readonly (readonly number[])[]): number[][][] {
  const height = new Map(rim.map((v) => [v, 0]));
  let row = rim;
  for (let step = 1; step <= RINGS_UP; step++) {
    row = [...new Set(row.flatMap((v) => neighbours[v]!))].filter((v) => !height.has(v));
    for (const v of row) height.set(v, step);
  }
  return rim.map((v) => {
    const path = [[v]];
    for (let step = 1; step <= RINGS_UP; step++) {
      const next = [...new Set(path[step - 1]!.flatMap((at) => neighbours[at]!))].filter((at) => height.get(at) === step);
      if (next.length === 0) break;
      path.push(next);
    }
    return path;
  });
}

function neighboursOf(edges: readonly { a: number; b: number }[], vertexCount: number): number[][] {
  const neighbours = Array.from({ length: vertexCount }, (): number[] => []);
  for (const { a, b } of edges) {
    neighbours[a]!.push(b);
    neighbours[b]!.push(a);
  }
  return neighbours;
}

function average(values: Float32Array, vertices: readonly number[]): Vec3 {
  const along = (axis: 0 | 1 | 2) => vertices.reduce((sum, v) => sum + values[v * 3 + axis]!, 0) / vertices.length;
  return [along(0), along(1), along(2)];
}
