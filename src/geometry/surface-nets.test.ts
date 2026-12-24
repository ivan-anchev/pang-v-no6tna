import { describe, expect, it } from 'vitest';
import { smax, sphere, type Sdf } from './sdf';
import { meshSdf, type SurfaceMesh } from './surface-nets';

const BOUNDS = { min: [-1.3, -1.3, -1.3], max: [1.3, 1.3, 1.3] } as const;
const ball: Sdf = (x, y, z) => sphere(x, y, z, 0, 0, 0, 1);
/** A ball with a bite taken out, so there is an inside corner to get wrong. */
const bitten: Sdf = (x, y, z) => smax(ball(x, y, z), -sphere(x, y, z, 0.9, 0, 0, 0.6), 0.05);

/** Volume by the divergence theorem: positive only when triangles face outwards. */
function signedVolume({ positions, indices }: SurfaceMesh): number {
  const p = (i: number) => positions.subarray(indices[i]! * 3, indices[i]! * 3 + 3);
  let volume = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [p(t), p(t + 1), p(t + 2)];
    volume += a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) + a[1]! * (b[2]! * c[0]! - b[0]! * c[2]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!);
  }
  return volume / 6;
}

/** How many triangles run along each edge in each direction. */
function unmatchedEdges({ indices }: SurfaceMesh): number {
  const directed = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3)
    for (const [from, to] of [[0, 1], [1, 2], [2, 0]] as const) {
      const key = `${indices[t + from]}>${indices[t + to]}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
    }
  return [...directed].filter(([key, count]) => directed.get(key.split('>').reverse().join('>')) !== count).length;
}

describe('meshSdf', () => {
  it('meshes a ball with the right volume, facing outwards', () => {
    expect(signedVolume(meshSdf(ball, BOUNDS, 0.06))).toBeCloseTo((4 / 3) * Math.PI, 1);
  });

  it.each([['ball', ball], ['bitten ball', bitten]])('leaves no holes in a %s', (_, shape) => {
    expect(unmatchedEdges(meshSdf(shape, BOUNDS, 0.08))).toBe(0);
  });

  it('puts vertices on the surface with normals pointing out of it', () => {
    const { positions, normals } = meshSdf(ball, BOUNDS, 0.08);
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 2);
      expect(x * normals[i]! + y * normals[i + 1]! + z * normals[i + 2]!).toBeGreaterThan(0.99);
    }
  });
});
