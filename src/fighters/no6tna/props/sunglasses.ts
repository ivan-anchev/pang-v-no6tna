import { CatmullRomCurve3, Vector3 } from 'three';
import type { PartGeometry } from '../../../character/skinned-part';
import { lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { outlineDistance } from '../../../geometry/outline';

/** Large sport sunglasses that wrap round his face, in head space (centimetres): tall lenses from brow to cheekbone, whose upper corners run on into broad arms. */
const FRONT = { z: 11.35, bend: 0.077, roll: 0.035, tilt: 0.09 };
const HALF_DEPTH = 0.17;

/** The edge of his left lens, clockwise from above the nose as seen from the front. */
const LENS_EDGE = [
  [1.07, 0.95], [1.36, 1.42], [2.24, 1.62], [3.61, 1.7], [4.97, 1.69], [6.09, 1.56], [6.57, 1.12], [6.65, 0.25], [6.53, -0.75], [6.14, -1.6], [5.46, -2.02],
  [4.29, -2.16], [3.02, -2.08], [2.24, -1.75], [1.74, -0.98], [1.29, 0.0],
] as const;
const LENS_OUTLINE = new CatmullRomCurve3(LENS_EDGE.map(([x, y]) => new Vector3(x, y, 0)), true).getPoints(64).slice(1);
const toLens = (x: number, y: number) => outlineDistance(LENS_OUTLINE, x, y);

/** The front is a piece of a barrel: bent far round his face, a little from top to bottom, and leaning in towards his cheeks. */
const fromFront = (x: number, y: number, z: number) => (z - FRONT.z + FRONT.bend * x * x + FRONT.roll * y * y - FRONT.tilt * y) / Math.hypot(1, 2 * FRONT.bend * x);

const frame: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const depth = Math.abs(fromFront(x, y, z)) - HALF_DEPTH;
  const outline = toLens(x, y);
  // Heavier over the lens than under it, and heaviest where the arm begins.
  const rim = 0.24 + 0.1 * smoothstep(-0.4, 1.4, y) + 0.2 * smoothstep(5, 6.8, x) * smoothstep(-1.2, 0.6, y);
  const ring = smax(Math.max(outline - rim, -outline), depth, 0.12);
  const bridge = smax(Math.max(Math.abs(y - 1.12) - 0.34, x - 1.35), depth, 0.12);
  const front = smin(ring, bridge, 0.45);
  return smin(front, arm(x, y, z), 0.45);
};

/** As deep as half the lens where it leaves the front, and slim by the time it reaches the ear. */
function arm(x: number, y: number, z: number): number {
  const out = 6.98 + 1.17 * smoothstep(8.4, 1, z) - 0.55 * smoothstep(0.2, -3.4, z);
  const height = lerp(1.12, 0.3, smoothstep(8.4, 1.6, z) ** 0.75);
  const middle = lerp(0.62, 1.24, smoothstep(8.6, 1.5, z)) - 2.6 * smoothstep(-1, -4.6, z);
  return 0.8 * roundedBox(x - out, y - middle, z - 1.9, 0.12, height, 6, 0.1);
}

const lenses: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  return smax(toLens(x, y) - 0.04, Math.abs(fromFront(x, y, z) - 0.03) - 0.07, 0.04);
};

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8.8, -3, -4.2], max: [8.8, 2.7, 12] }, 0.075), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-7.2, -2.8, 7], max: [7.2, 2.2, 11.9] }, 0.075), extras: {} };
}
