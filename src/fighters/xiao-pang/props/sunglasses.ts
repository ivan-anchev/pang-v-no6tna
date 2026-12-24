import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp, lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import type { PartGeometry } from '../../../character/skinned-part';

/** Matte black sunglasses, in head space (centimetres): rounded rectangles that narrow a little towards the cheeks. */
const FRONT_Z = 10.78;

/** The edge of his left lens, measured off a photo of the real pair, clockwise from above the nose as seen from the front. */
const LENS_EDGE = [
  [0.94, 1.22], [1.08, 1.47], [1.42, 1.64], [2.0, 1.78], [2.7, 1.88], [3.5, 1.92], [4.35, 1.89], [5.1, 1.79], [5.58, 1.65], [5.86, 1.42],
  [5.93, 0.95], [5.84, 0.15], [5.7, -0.72], [5.5, -1.2], [5.12, -1.5], [4.5, -1.64], [3.6, -1.69], [2.75, -1.69], [2.1, -1.59], [1.7, -1.36],
  [1.4, -0.95], [1.19, -0.35], [1.0, 0.45],
] as const;
const LENS_OUTLINE = new CatmullRomCurve3(LENS_EDGE.map(([x, y]) => new Vector3(x, y, 0)), true).getPoints(56).slice(1);
/** Width of the plastic round the lens: broadest beside the nose. */
const RIM = { side: 0.22, nose: 0.32 };
const HALF_DEPTH = 0.17;

/** The front bends back towards the temples. */
function fromFront(x: number, z: number): number {
  return z - FRONT_Z + 0.02 * x * x;
}

/** Signed distance to the edge of a lens opening: a closed outline of short straight edges. */
function lensOutline(x: number, y: number): number {
  let inside = -Infinity;
  let outside = Infinity;
  LENS_OUTLINE.forEach(({ x: ax, y: ay }, i) => {
    const { x: bx, y: by } = LENS_OUTLINE[(i + 1) % LENS_OUTLINE.length]!;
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
  const rim = lerp(RIM.nose, RIM.side, smoothstep(1, 2, x));
  let d = smax(Math.max(outline - rim, -outline), depth, 0.12);
  const bridge = Math.max(Math.abs(y - 1.33) - 0.21, x - 0.9);
  d = smin(d, smax(bridge, depth, 0.12), 0.5);
  // The top corners flow out past the lens to meet the arms.
  d = smin(d, roundedBox(x - 6.4, y - 1.57, fromFront(x, z) + 0.12, 0.62, 0.25, 0.26, 0.1), 0.45);
  return smin(d, arm(x, y, z), 0.12);
};

/** Runs back along the temple to the top of the ear, then turns down behind it, under the hair. */
function arm(x: number, y: number, z: number): number {
  const out = 7.02 + 0.96 * smoothstep(9.6, 0.6, z) - 0.72 * smoothstep(0.6, -2.2, z);
  const height = 1.36 + 0.08 * smoothstep(5, 0, z) - 3.4 * smoothstep(-0.7, -4.4, z);
  return roundedBox(x - out, y - height, z - 3.7, 0.08, 0.2, 5.8, 0.07);
}

/** Each lens is domed a little, so the room slides across it as his head turns instead of flashing on and off. */
const LENS_DOME = { x: 3.4, y: 0.1, radius: 16 };

const lenses: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const fallenAway = ((x - LENS_DOME.x) ** 2 + (y - LENS_DOME.y) ** 2) / (2 * LENS_DOME.radius);
  return smax(lensOutline(x, y) - 0.1, Math.abs(fromFront(x, z) - 0.12 + fallenAway) - 0.07, 0.04);
};

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8.6, -3, -5.6], max: [8.6, 2.6, 11.3] }, 0.07), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-6.8, -3, 9.4], max: [6.8, 2.1, 11.2] }, 0.07), extras: {} };
}
