import type { Vec3 } from '../../geometry/sdf';
import type { SurfaceMesh } from '../../geometry/surface-nets';

export interface Root {
  point: Vec3;
  normal: Vec3;
  density: number;
}

/** Scatters hair roots evenly over a mesh, thinned to match `density`. */
export function scatterRoots(
  mesh: SurfaceMesh, density: (x: number, y: number, z: number) => number, count: number, random: () => number,
): Root[] {
  const { triangles, cumulative } = growingTriangles(mesh, density);
  const total = cumulative.at(-1)!;
  return Array.from({ length: count }, () => {
    const t = triangles[lowerBound(cumulative, random() * total)]!;
    return pickPoint(mesh, t, density, random);
  });
}

function growingTriangles({ positions, indices }: SurfaceMesh, density: (x: number, y: number, z: number) => number) {
  const triangles: number[] = [];
  const cumulative: number[] = [];
  let total = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [corner(positions, indices[t]!), corner(positions, indices[t + 1]!), corner(positions, indices[t + 2]!)];
    const weight = density((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3) * area(a, b, c);
    if (weight <= 0) continue;
    total += weight;
    triangles.push(t);
    cumulative.push(total);
  }
  return { triangles, cumulative };
}

function pickPoint(
  { positions, normals, indices }: SurfaceMesh, t: number, density: (x: number, y: number, z: number) => number, random: () => number,
): Root {
  const r = Math.sqrt(random());
  const s = random();
  const weights = [1 - r, r * (1 - s), r * s] as const;
  const mix = (source: Float32Array): Vec3 => {
    const out: [number, number, number] = [0, 0, 0];
    weights.forEach((weight, k) => {
      const at = corner(source, indices[t + k]!);
      for (let axis = 0; axis < 3; axis++) out[axis]! += weight * at[axis]!;
    });
    return out;
  };
  const point = mix(positions);
  return { point, normal: mix(normals), density: density(...point) };
}

function corner(source: Float32Array, v: number): Vec3 {
  return [source[v * 3]!, source[v * 3 + 1]!, source[v * 3 + 2]!];
}

function area(a: Vec3, b: Vec3, c: Vec3): number {
  const u: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
}

function lowerBound(sorted: number[], value: number): number {
  let low = 0;
  let high = sorted.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle]! < value) low = middle + 1;
    else high = middle;
  }
  return low;
}
