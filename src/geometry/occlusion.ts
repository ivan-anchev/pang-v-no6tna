import type { Sdf } from './sdf';

/** Ambient light reaching each vertex, 0 to 1, judged by how fast the shape falls away along its normal. */
export function ambientLight(sdf: Sdf, positions: Float32Array, normals: Float32Array, reach: number): Float32Array {
  const steps = 5;
  return Float32Array.from({ length: positions.length / 3 }, (_, v) => {
    const i = v * 3;
    let blocked = 0;
    let weight = 1;
    let total = 0;
    for (let step = 1; step <= steps; step++) {
      const h = (reach * step) / steps;
      const d = sdf(positions[i]! + normals[i]! * h, positions[i + 1]! + normals[i + 1]! * h, positions[i + 2]! + normals[i + 2]! * h);
      blocked += weight * Math.min(1, Math.max(0, (h - d) / h));
      total += weight;
      weight *= 0.75;
    }
    return 1 - blocked / total;
  });
}
