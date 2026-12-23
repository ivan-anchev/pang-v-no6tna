import { clamp, lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import type { PartGeometry } from '../skinned-part';

/** Thin matte black sunglasses, in head space (centimetres): square lenses that narrow towards the cheeks. */
const FRONT_Z = 10.78;

/**
 * Centres of the four rounded corners of his left lens opening, clockwise from above the nose as seen from
 * the front; the other lens mirrors it.
 */
const LENS_CORNERS = [[1.9, 0.28], [5.4, 0.42], [5.18, -1.02], [2.52, -0.98]] as const;
const LENS_ROUNDING = 0.98;
const RIM = { top: 0.36, bottom: 0.2 };
const HALF_DEPTH = 0.17;

/** The front bends back towards the temples. */
function fromFront(x: number, z: number): number {
  return z - FRONT_Z + 0.02 * x * x;
}

/** Signed distance to the edge of a lens opening: a four-sided shape grown until its corners are round. */
function lensOutline(x: number, y: number): number {
  let inside = -Infinity;
  let outside = Infinity;
  LENS_CORNERS.forEach(([ax, ay], i) => {
    const [bx, by] = LENS_CORNERS[(i + 1) % LENS_CORNERS.length]!;
    const [edgeX, edgeY] = [bx - ax, by - ay];
    const [px, py] = [x - ax, y - ay];
    const length = Math.hypot(edgeX, edgeY);
    const along = clamp((px * edgeX + py * edgeY) / length ** 2, 0, 1);
    inside = Math.max(inside, (py * edgeX - px * edgeY) / length);
    outside = Math.min(outside, Math.hypot(px - edgeX * along, py - edgeY * along));
  });
  return (inside > 0 ? outside : inside) - LENS_ROUNDING;
}

const frame: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const outline = lensOutline(x, y);
  const depth = Math.abs(fromFront(x, z)) - HALF_DEPTH;
  const rim = lerp(RIM.bottom, RIM.top, smoothstep(-1.6, 1, y));
  let d = smax(Math.max(outline - rim, -outline), depth, 0.1);
  const bridge = Math.max(Math.abs(y - 0.92 + 0.08 * x * x) - 0.3, x - 1.2);
  d = smin(d, smax(bridge, depth, 0.1), 0.18);
  // The top corners reach out past the lens to meet the arms.
  d = smin(d, roundedBox(x - 6.68, y - 1.08, fromFront(x, z) + 0.12, 0.4, 0.27, 0.26, 0.12), 0.2);
  return smin(d, arm(x, y, z), 0.12);
};

/** Runs back along the temple, over the ear, and hooks down behind it. */
function arm(x: number, y: number, z: number): number {
  const out = 7.06 + 0.98 * smoothstep(9.6, -0.6, z) - 0.5 * smoothstep(-1.6, -5, z);
  const height = 1.02 + 0.5 * smoothstep(5, -1, z) - 2.9 * smoothstep(-1.4, -5.2, z) ** 1.2;
  return roundedBox(x - out, y - height, z - 2.3, 0.09, 0.24 + 0.05 * smoothstep(-1, -4, z), 7.5, 0.08);
}

const lenses: Sdf = (x, y, z) => smax(lensOutline(Math.abs(x), y) - 0.1, Math.abs(fromFront(x, z) - 0.03) - 0.07, 0.04);

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8.6, -3, -5.6], max: [8.6, 2.2, 11.3] }, 0.07), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-6.8, -3, 9.4], max: [6.8, 1.7, 11.2] }, 0.07), extras: {} };
}
