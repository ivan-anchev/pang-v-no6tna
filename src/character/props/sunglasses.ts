import { clamp, lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../geometry/sdf';
import { meshSdf } from '../../geometry/surface-nets';
import type { PartGeometry } from '../skinned-part';

/** Thin matte black sunglasses, in head space (centimetres): square lenses that narrow towards the cheeks. */
const FRONT_Z = 10.78;

/**
 * Corners of his left lens opening, clockwise from above the nose as seen from the front, and how far from each one
 * its curve begins. The other lens mirrors it.
 */
const LENS_CORNERS = [
  { x: 1.05, y: 1.45, round: 1.15 },
  { x: 6.36, y: 1.82, round: 0.6 },
  { x: 6.0, y: -1.88, round: 1.15 },
  { x: 1.62, y: -1.98, round: 1.3 },
];
const CORNER_STEPS = 6;
const LENS_OUTLINE = LENS_CORNERS.flatMap((corner, i) => {
  const from = towards(corner, LENS_CORNERS.at(i - 1)!);
  const to = towards(corner, LENS_CORNERS[(i + 1) % LENS_CORNERS.length]!);
  return Array.from({ length: CORNER_STEPS + 1 }, (_, step): [number, number] => {
    const t = step / CORNER_STEPS;
    return [bend(from.x, corner.x, to.x, t), bend(from.y, corner.y, to.y, t)];
  });
});
const RIM = { top: 0.32, bottom: 0.2 };
const HALF_DEPTH = 0.17;

/** The point where a corner's curve meets the straight edge to its neighbour. */
function towards(corner: (typeof LENS_CORNERS)[number], neighbour: { x: number; y: number }) {
  const t = corner.round / Math.hypot(neighbour.x - corner.x, neighbour.y - corner.y);
  return { x: lerp(corner.x, neighbour.x, t), y: lerp(corner.y, neighbour.y, t) };
}

/** Quadratic curve from `a` to `c`, pulled towards `b`. */
function bend(a: number, b: number, c: number, t: number): number {
  return lerp(lerp(a, b, t), lerp(b, c, t), t);
}

/** The front bends back towards the temples. */
function fromFront(x: number, z: number): number {
  return z - FRONT_Z + 0.02 * x * x;
}

/** Signed distance to the edge of a lens opening: a closed outline of short straight edges. */
function lensOutline(x: number, y: number): number {
  let inside = -Infinity;
  let outside = Infinity;
  LENS_OUTLINE.forEach(([ax, ay], i) => {
    const [bx, by] = LENS_OUTLINE[(i + 1) % LENS_OUTLINE.length]!;
    const [edgeX, edgeY] = [bx - ax, by - ay];
    const [px, py] = [x - ax, y - ay];
    const length = Math.hypot(edgeX, edgeY);
    const along = clamp((px * edgeX + py * edgeY) / length ** 2, 0, 1);
    inside = Math.max(inside, (py * edgeX - px * edgeY) / length);
    outside = Math.min(outside, Math.hypot(px - edgeX * along, py - edgeY * along));
  });
  return inside > 0 ? outside : inside;
}

const frame: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const outline = lensOutline(x, y);
  const depth = Math.abs(fromFront(x, z)) - HALF_DEPTH;
  const rim = lerp(RIM.bottom, RIM.top, smoothstep(-1.6, 1.4, y));
  let d = smax(Math.max(outline - rim, -outline), depth, 0.1);
  const bridge = Math.max(Math.abs(y - 1.34) - 0.2, x - 1.2);
  d = smin(d, smax(bridge, depth, 0.1), 0.4);
  // The top corners reach out past the lens to meet the arms.
  d = smin(d, roundedBox(x - 6.66, y - 1.58, fromFront(x, z) + 0.12, 0.38, 0.26, 0.26, 0.12), 0.35);
  return smin(d, arm(x, y, z), 0.12);
};

/** Runs back along the temple to the top of the ear, then turns down behind it, under the hair. */
function arm(x: number, y: number, z: number): number {
  const out = 7.02 + 0.96 * smoothstep(9.6, 0.6, z) - 0.72 * smoothstep(0.6, -2.2, z);
  const height = 1.36 + 0.08 * smoothstep(5, 0, z) - 3.4 * smoothstep(-0.7, -4.4, z);
  return roundedBox(x - out, y - height, z - 3.7, 0.08, 0.2, 5.8, 0.07);
}

const lenses: Sdf = (x, y, z) => smax(lensOutline(Math.abs(x), y) - 0.1, Math.abs(fromFront(x, z) - 0.03) - 0.07, 0.04);

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8.6, -3, -5.6], max: [8.6, 2.6, 11.3] }, 0.07), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-6.8, -3, 9.4], max: [6.8, 2.1, 11.2] }, 0.07), extras: {} };
}
