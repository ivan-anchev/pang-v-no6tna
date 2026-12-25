import { Matrix4, Quaternion, Vector3 } from 'three';
import type { SkinWeights } from './skinning';

/**
 * Turns and shifts kept as pairs of quaternions. Blending those keeps a limb's thickness where blending matrices makes
 * an elbow cave in and a twisted shoulder close up like the paper of a sweet.
 */
export const PER_BONE = 8;

const [turn, shift, size] = [new Quaternion(), new Vector3(), new Vector3()];

/** Writes what `matrix` does, which must be a turn and a shift only, at place `bone` of `out`. */
export function writeRigid(out: Float32Array, bone: number, matrix: Matrix4): void {
  matrix.decompose(shift, turn, size);
  const { x: tx, y: ty, z: tz } = shift;
  const { x, y, z, w } = turn;
  out.set([
    x, y, z, w,
    0.5 * (tx * w + ty * z - tz * y), 0.5 * (ty * w + tz * x - tx * z), 0.5 * (tz * w + tx * y - ty * x), -0.5 * (tx * x + ty * y + tz * z),
  ], bone * PER_BONE);
}

export function toRigids(matrices: readonly Matrix4[]): Float32Array {
  const out = new Float32Array(matrices.length * PER_BONE);
  matrices.forEach((matrix, bone) => writeRigid(out, bone, matrix));
  return out;
}

/** What the graphics card does to each vertex, here for shapes that are worked out ahead of time. */
export function bendPoints(points: Float32Array, { indices, weights }: SkinWeights, rigids: Float32Array): Float32Array {
  const out = new Float32Array(points.length);
  const sum = new Float64Array(PER_BONE);
  const point = new Vector3(), real = new Quaternion(), along = new Vector3();
  for (let v = 0; v < points.length / 3; v++) {
    sum.fill(0);
    const first = indices[v * 4]! * PER_BONE;
    for (let slot = v * 4; slot < v * 4 + 4; slot++) {
      const from = indices[slot]! * PER_BONE;
      // Of the two quaternions that say the same turn, the one nearest the first bone's.
      const near = rigids[from]! * rigids[first]! + rigids[from + 1]! * rigids[first + 1]! + rigids[from + 2]! * rigids[first + 2]! + rigids[from + 3]! * rigids[first + 3]!;
      const share = near < 0 ? -weights[slot]! : weights[slot]!;
      for (let i = 0; i < PER_BONE; i++) sum[i]! += share * rigids[from + i]!;
    }
    const length = Math.hypot(sum[0]!, sum[1]!, sum[2]!, sum[3]!);
    const [x, y, z, w, dx, dy, dz, dw] = Array.from(sum, (n) => n / length) as [number, number, number, number, number, number, number, number];
    real.set(x, y, z, w);
    along.set(w * dx - dw * x + y * dz - z * dy, w * dy - dw * y + z * dx - x * dz, w * dz - dw * z + x * dy - y * dx).multiplyScalar(2);
    point.fromArray(points, v * 3).applyQuaternion(real).add(along).toArray(out, v * 3);
  }
  return out;
}
