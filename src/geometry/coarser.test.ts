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
