import { lerp, type Vec3 } from '../../geometry/sdf';
import { collectEdges } from '../../geometry/topology';
import type { GarmentPattern } from './patterns';

/** How an edge turns back on itself, step by step, in metres: how far under the cloth it lies and how far back up along it. */
const EDGE_FOLD = [
  { inward: 0.0035, back: 0.0005 },
  { inward: 0.006, back: 0.005 },
  { inward: 0.009, back: 0.014 },
] as const;

/** Rings of vertices to look at above an edge; more than the turned-in side is long. */
const RINGS_UP = 3;

interface Lip {
  indices: Uint32Array;
  /** The outer vertex each vertex was copied from. */
  source: number[];
  /** 0 on the outside, rising to 1 up inside the opening. */
  depth: number[];
  extend: (
    positions: Float32Array, normals: Float32Array, flat: Float32Array, pattern: GarmentPattern,
  ) => { positions: Float32Array; normals: Float32Array };
}

/** Turns every open edge back into the garment, which gives hems and cuffs their thickness. */
export function foldOpenings(indices: Uint32Array, vertexCount: number): Lip {
  const edges = [...collectEdges(indices).values()];
  const open = edges.filter(({ opposite }) => opposite.length === 1);
  const rim = [...new Set(open.flatMap(({ a, b }) => [a, b]))];
  const slot = new Map(rim.map((v, i) => [v, i]));
  const ring = (level: number, v: number) => (level === 0 ? v : vertexCount + (level - 1) * rim.length + slot.get(v)!);
  const paths = pathsUpCloth(rim, neighboursOf(edges, vertexCount));
  const source = Array.from({ length: vertexCount }, (_, v) => v);
  const depth = source.map(() => 0);
  EDGE_FOLD.forEach((_, level) => rim.forEach((v) => {
    source.push(v);
    depth.push((level + 1) / EDGE_FOLD.length);
  }));
  const strip: number[] = [];
  for (const { a, b } of open)
    for (let level = 0; level < EDGE_FOLD.length; level++)
      strip.push(ring(level, b), ring(level, a), ring(level + 1, a), ring(level, b), ring(level + 1, a), ring(level + 1, b));

  return {
    indices: Uint32Array.from([...indices, ...strip]),
    source,
    depth,
    extend: (positions, normals, flat, pattern) => {
      const outPositions = new Float32Array(source.length * 3);
      const outNormals = new Float32Array(source.length * 3);
      outPositions.set(positions);
      outNormals.set(normals);
      rim.forEach((v, i) => {
        const upCloth = paths[i]!.map((vertices): ClothPoint => ({ at: average(positions, vertices), facing: unit(average(normals, vertices)) }));
        const showing = pattern.hem(flat[v * 3]!, flat[v * 3 + 1]!, flat[v * 3 + 2]!);
        EDGE_FOLD.forEach(({ inward, back }, level) => {
          // The turned-in side lies against the cloth above the edge, however that flares or curls.
          const { at, facing } = walk(upCloth, back * showing);
          const to = ring(level + 1, v) * 3;
          outPositions.set(at.map((value, axis) => value - facing[axis]! * inward), to);
          outNormals.set((level === 0 ? directionBetween(upCloth[1]!.at, upCloth[0]!.at) : facing.map((value) => -value)), to);
        });
      });
      return { positions: outPositions, normals: outNormals };
    },
  };
}

interface ClothPoint {
  at: Vec3;
  facing: Vec3;
}

/** The point of the cloth `distance` along a path. */
function walk(path: readonly ClothPoint[], distance: number): ClothPoint {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1]!, path[i]!];
    const length = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1], to.at[2] - from.at[2]);
    if (left <= length) return { at: between(from.at, to.at, left / length), facing: unit(between(from.facing, to.facing, left / length)) };
    left -= length;
  }
  return path.at(-1)!;
}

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

function between(a: Vec3, b: Vec3, share: number): Vec3 {
  return [lerp(a[0], b[0], share), lerp(a[1], b[1], share), lerp(a[2], b[2], share)];
}

function directionBetween(from: Vec3, to: Vec3): Vec3 {
  return unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
}

function unit([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
