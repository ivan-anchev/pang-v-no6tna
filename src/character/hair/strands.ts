import type { Vec3 } from '../../geometry/sdf';
import type { PartGeometry } from '../skinned-part';

/** One hair, as points from root to tip in head space (centimetres). */
export interface Strand {
  points: Vec3[];
  /** Outward direction from the skin at the root, which lights the strand as part of a mass. */
  normal: Vec3;
  width: number;
  /** 0 to 1, varies colour from hair to hair. */
  shade: number;
  /** 0 when buried in the mass, 1 on its surface. */
  exposure: number;
}

/** Ribbons that the hair material turns towards the camera; each strand is two vertices per point. */
export function ribbons(strands: readonly Strand[]): PartGeometry {
  const pointCount = strands.reduce((sum, { points }) => sum + points.length, 0);
  const positions = new Float32Array(pointCount * 6);
  const normals = new Float32Array(pointCount * 6);
  const tangents = new Float32Array(pointCount * 6);
  const strandData = new Float32Array(pointCount * 8);
  const indices = new Uint32Array((pointCount - strands.length) * 6);
  let vertex = 0;
  let index = 0;
  for (const { points, normal, width, shade, exposure } of strands) {
    points.forEach((point, i) => {
      const along = i / (points.length - 1);
      const tangent = direction(points[Math.max(i - 1, 0)]!, points[Math.min(i + 1, points.length - 1)]!);
      for (const side of [-1, 1]) {
        positions.set(point, vertex * 3);
        normals.set(normal, vertex * 3);
        tangents.set(tangent, vertex * 3);
        strandData.set([side * width, along, shade, exposure], vertex * 4);
        vertex++;
      }
      if (i === 0) return;
      const v = vertex - 4;
      indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], index);
      index += 6;
    });
  }
  return {
    positions, normals, indices,
    extras: { aTangent: { array: tangents, size: 3 }, aStrand: { array: strandData, size: 4 } },
  };
}

function direction(a: Vec3, b: Vec3): Vec3 {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(...d) || 1;
  return [d[0] / length, d[1] / length, d[2] / length];
}
