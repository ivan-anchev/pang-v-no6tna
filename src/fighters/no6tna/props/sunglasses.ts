import { CatmullRomCurve3, Vector3 } from 'three';
import type { PartGeometry } from '../../../character/skinned-part';
import { lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { outlineDistance } from '../../../geometry/outline';

/** Large sport sunglasses that wrap round his face, in head space (centimetres): tall lenses from brow to cheekbone, whose upper corners run on into broad arms. */
const FRONT = { z: 11.2, bend: 0.077, roll: 0.035, tilt: 0.09 };
const HALF_DEPTH = 0.13;

/** The edge of his left lens, clockwise from above the nose as seen from the front. */
const LENS_EDGE = [
  [1.02, 1.1], [1.26, 1.66], [2.1, 1.86], [3.6, 1.93], [5.1, 1.92], [6.3, 1.82], [6.72, 1.44], [6.77, 0.4], [6.68, -0.75], [6.36, -1.68], [5.66, -2.12],
  [4.3, -2.25], [2.95, -2.2], [2.1, -1.86], [1.62, -1.02], [1.22, 0.1],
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
  const rim = 0.15 + 0.07 * smoothstep(-0.4, 1.4, y) + 0.1 * smoothstep(5.4, 6.8, x) * smoothstep(-0.6, 1, y);
  const ring = smax(Math.max(outline - rim, -outline), depth, 0.09);
  const bridge = smax(Math.max(Math.abs(y - 1.3) - 0.24, x - 1.35), depth, 0.09);
  const front = smin(ring, bridge, 0.35);
  return smin(front, arm(x, y, z), 0.3);
};

/** A third as deep as the lens where it leaves the front, slim by the time it reaches the ear, and from there along his head into his hair. */
function arm(x: number, y: number, z: number): number {
  const out = 7.02 + 0.98 * smoothstep(8.4, 1, z) - 0.75 * smoothstep(0.6, -3, z);
  const height = lerp(0.78, 0.24, smoothstep(8.4, 1.6, z) ** 0.75);
  const middle = lerp(1.05, 1.36, smoothstep(8.6, 1.5, z)) - 0.5 * smoothstep(-0.5, -3, z);
  return 0.8 * roundedBox(x - out, y - middle, z - 2.45, 0.1, height, 5.4, 0.09);
}

const lenses: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  return smax(toLens(x, y) - 0.1, Math.abs(fromFront(x, y, z) - 0.03) - 0.07, 0.04);
};

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8.8, -3, -4.2], max: [8.8, 2.7, 12] }, 0.075), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-7.2, -2.8, 7], max: [7.2, 2.2, 11.9] }, 0.075), extras: {} };
}
