import { expect, it } from 'vitest';
import { coarserTriangles } from './coarser';
import { meshSdf } from './surface-nets';

const RADIUS = 1;
const ball = meshSdf((x, y, z) => Math.hypot(x, y, z) - RADIUS, { min: [-1.2, -1.2, -1.2], max: [1.2, 1.2, 1.2] }, 0.05);

it('keeps a closed surface closed and about as big, in a fraction of the triangles', () => {
  const coarse = coarserTriangles(ball, 0.15);
  expect(coarse.length).toBeLessThan(ball.indices.length / 4);
  expect(volumeOf(coarse)).toBeGreaterThan(0.93 * volumeOf(ball.indices));
});

it('keeps the two sides of a seam apart, so that no triangle reaches across the picture', () => {
  // Two triangles that meet along an edge, which has its own two vertices on each side of the seam.
  const seam = {
    positions: Float32Array.from([0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0]),
    normals: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
    uvs: Float32Array.from([1, 0, 1, 1, 0.9, 0, 0, 0, 0, 1, 0.1, 0]),
    indices: Uint32Array.from([0, 1, 2, 3, 5, 4]),
  };
  expect([...coarserTriangles(seam, 0.1)]).toEqual([0, 1, 2, 3, 5, 4]);
});

it('stays closed along a seam, where every place has a vertex on each side', () => {
  const cut = cutInHalf(ball);
  expect(openEdges(cut.positions, cut.indices)).toBe(0);
  const coarse = coarserTriangles(cut, 0.15);
  expect(coarse.length).toBeLessThan(cut.indices.length / 4);
  expect(openEdges(cut.positions, coarse)).toBe(0);
});

/** The two halves each on a side of the picture of its own, with their own vertices where they meet. */
function cutInHalf({ positions, normals, indices }: typeof ball) {
  const [vertices, sides, corners] = [[] as number[], [] as number[], [] as number[]];
  const known = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    const triangle = [...indices.subarray(t, t + 3)];
    const side = triangle.reduce((sum, v) => sum + positions[v * 3]!, 0) > 0 ? 1 : 0;
    for (const v of triangle) {
      const key = `${v} ${side}`;
      if (!known.has(key)) {
        known.set(key, vertices.push(v) - 1);
        sides.push(side, side);
      }
      corners.push(known.get(key)!);
    }
  }
  const taken = (from: Float32Array) => Float32Array.from(vertices.flatMap((v) => [...from.subarray(v * 3, v * 3 + 3)]));
  return { positions: taken(positions), normals: taken(normals), uvs: Float32Array.from(sides), indices: Uint32Array.from(corners) };
}

/** How many edges have a triangle on one side only, whichever of the vertices in a place it hangs on. */
function openEdges(positions: Float32Array, indices: Uint32Array): number {
  const sides = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    const places = [...indices.subarray(t, t + 3)].map((v) => positions.subarray(v * 3, v * 3 + 3).join());
    places.forEach((place, i) => {
      const edge = [place, places[(i + 1) % 3]!].sort().join(' ');
      sides.set(edge, (sides.get(edge) ?? 0) + 1);
    });
  }
  return [...sides.values()].filter((count) => count === 1).length;
}

/** Only right for a closed surface: any hole leaves out the cone behind it. */
function volumeOf(indices: Uint32Array): number {
  let volume = 0;
  const at = (i: number) => [0, 1, 2].map((axis) => ball.positions[indices[i]! * 3 + axis]!) as [number, number, number];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [at(t), at(t + 1), at(t + 2)];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(volume);
}
