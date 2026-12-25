import type { Vec3 } from '../../geometry/sdf';
import { BIND_JOINTS, type BodyBone } from '../rig/skeleton';

/** Where a point is on a limb of a body in its bind pose, in metres from its upper joint. The right side counts as the left does. */
export interface OnLimb {
  down: number;
  /** From the bone towards the front, and towards the outside of the limb. */
  front: number;
  out: number;
  /** How far from the bone. */
  away: number;
}

export interface Limb {
  length: number;
  at: (x: number, y: number, z: number) => OnLimb;
}

/** A limb between two joints of the left side: `limb('forearmL', 'handL')`. */
export function limb(from: BodyBone, to: BodyBone): Limb {
  const [start, end] = [BIND_JOINTS[from], BIND_JOINTS[to]];
  const run: Vec3 = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
  const length = Math.hypot(...run);
  const [ax, ay, az] = [run[0] / length, run[1] / length, run[2] / length];
  // Forwards, but square to the bone; and square to both, away from the middle of the body.
  const level = Math.hypot(ax, ay);
  const forwards: Vec3 = [(-az * ax) / level, (-az * ay) / level, level];
  const outside: Vec3 = [-ay / level, ax / level, 0];
  return {
    length,
    at: (x, y, z) => {
      const offset: Vec3 = [Math.abs(x) - start[0], y - start[1], z - start[2]];
      const [front, out] = [dot(offset, forwards), dot(offset, outside)];
      return { down: dot(offset, [ax, ay, az]), front, out, away: Math.hypot(front, out) };
    },
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
