import type { Vec3 } from '../../geometry/sdf';
import { collectEdges } from '../../geometry/topology';
import type { GarmentPattern } from './patterns';

/** How an edge turns back on itself, step by step, in metres. */
const EDGE_FOLD = [
  { inward: 0.0035, back: 0.0005 },
  { inward: 0.006, back: 0.005 },
  { inward: 0.009, back: 0.014 },
] as const;

interface Lip {
  indices: Uint32Array;
  /** The outer vertex each vertex was copied from. */
  source: number[];
  /** 0 on the outside, rising to 1 up inside the opening. */
  depth: number[];
  extend: (
    positions: Float32Array, normals: Float32Array, bind: Float32Array, pattern: GarmentPattern,
  ) => { positions: Float32Array; normals: Float32Array };
}

/** Turns every open edge back into the garment, which gives hems and cuffs their thickness. */
export function foldOpenings(indices: Uint32Array, vertexCount: number): Lip {
  const open = [...collectEdges(indices).values()].filter(({ opposite }) => opposite.length === 1);
  const rim = [...new Set(open.flatMap(({ a, b }) => [a, b]))];
  const slot = new Map(rim.map((v, i) => [v, i]));
  const ring = (level: number, v: number) => (level === 0 ? v : vertexCount + (level - 1) * rim.length + slot.get(v)!);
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
    extend: (positions, normals, bind, pattern) => {
      const outPositions = new Float32Array(source.length * 3);
      const outNormals = new Float32Array(source.length * 3);
      outPositions.set(positions);
      outNormals.set(normals);
      EDGE_FOLD.forEach(({ inward, back }, level) => rim.forEach((v) => {
        const i = v * 3;
        const to = ring(level + 1, v) * 3;
        const at: Vec3 = [bind[i]!, bind[i + 1]!, bind[i + 2]!];
        const into = intoGarment(pattern, ...at);
        const turned = back * pattern.hem(...at);
        for (let axis = 0; axis < 3; axis++) {
          const n = normals[i + axis]!;
          outPositions[to + axis] = positions[i + axis]! - n * inward + into[axis]! * turned;
          outNormals[to + axis] = level === 0 ? -into[axis]! : -n;
        }
      }));
      return { positions: outPositions, normals: outNormals };
    },
  };
}

/** Unit direction from an opening back into the garment. */
function intoGarment({ cut }: GarmentPattern, x: number, y: number, z: number): Vec3 {
  const e = 1e-3;
  const g: Vec3 = [cut(x - e, y, z) - cut(x + e, y, z), cut(x, y - e, z) - cut(x, y + e, z), cut(x, y, z - e) - cut(x, y, z + e)];
  const length = Math.hypot(...g) || 1;
  return [g[0] / length, g[1] / length, g[2] / length];
}
