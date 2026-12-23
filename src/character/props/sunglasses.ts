import { roundedBox, smax, smin, smoothstep, taperedCapsule, type Sdf } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import type { PartGeometry } from '../skinned-part';

/** Black rectangular frames, in head space (centimetres). */
const FRONT_Z = 9.95;
const LENS = { x: 3.5, y: -0.42, halfWidth: 2.9, halfHeight: 2.02, corner: 0.85 };
const RIM = 0.34;

/** The front bends back towards the temples. */
function wrapped(x: number, z: number): number {
  return z - FRONT_Z + 0.022 * x * x;
}

/** Outline of one lens: a rounded rectangle, a little narrower at the bottom. */
function lensOutline(x: number, y: number): number {
  const v = (y - LENS.y) / LENS.halfHeight;
  const inward = 0.16 * (1 - v);
  const u = Math.abs(x) - LENS.x;
  const width = LENS.halfWidth - inward;
  const qx = Math.abs(u) - width + LENS.corner;
  const qy = Math.abs(y - LENS.y - 0.05 * u) - LENS.halfHeight + LENS.corner;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - LENS.corner;
}

const frame: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  const outline = lensOutline(x, y);
  const depth = Math.abs(wrapped(x, z)) - 0.21;
  let d = smax(Math.max(outline - RIM, -outline + 0.02), depth, 0.12);
  const bridge = smax(roundedBox(x, y - 0.72 + 0.12 * ax * ax, 0, 1.0, 0.3, 1, 0.2), depth, 0.12);
  d = smin(d, bridge, 0.25);
  d = smin(d, taperedCapsule(ax, y, z, 0.72, -0.3, 9.75, 1.12, -1.35, 9.2, 0.16, 0.2), 0.2);
  // Hinge block, then an arm that runs back over the ear and hooks down behind it.
  d = smin(d, roundedBox(ax - 6.75, y - 0.95, wrapped(x, z) + 0.18, 0.42, 0.42, 0.34, 0.14), 0.2);
  const hook = 2.6 * smoothstep(-0.6, -4.6, z) ** 1.3;
  const armX = 7.02 + 0.28 * smoothstep(9, 1, z) - 0.35 * smoothstep(-1, -5, z);
  const arm = roundedBox(ax - armX, y - 1.0 + hook + 0.18 * smoothstep(8, 0, z), z - 2.2, 0.115, 0.3 + 0.06 * smoothstep(-1, -4, z), 6.8, 0.1);
  return smin(d, arm, 0.12);
};

const lenses: Sdf = (x, y, z) => smax(lensOutline(x, y) - 0.06, Math.abs(wrapped(x, z) - 0.05) - 0.08, 0.05);

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8, -4, -5.2], max: [8, 2.6, 10.6] }, 0.07), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-7.2, -3.2, 8], max: [7.2, 2.3, 10.4] }, 0.075), extras: {} };
}
