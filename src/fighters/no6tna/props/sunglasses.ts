import { CatmullRomCurve3, Vector3 } from 'three';
import type { PartGeometry } from '../../../character/skinned-part';
import { lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { outlineDistance } from '../../../geometry/outline';

/** Square sport sunglasses, in head space (centimetres): broad lenses in a thick rim, whose upper corners run on into deep arms. */
const FRONT = { z: 10.95, bend: 0.052 };
const HALF_DEPTH = 0.15;

/** The edge of his left lens, clockwise from above the nose as seen from the front. */
const LENS_EDGE = [
  [1.14, 0.86], [1.5, 1.14], [2.4, 1.27], [3.6, 1.32], [4.8, 1.27], [5.75, 1.1], [6.22, 0.74], [6.3, 0.1], [6.2, -0.7], [5.92, -1.42], [5.25, -1.88],
  [4.1, -2.02], [2.9, -1.95], [2.08, -1.6], [1.64, -0.88], [1.3, 0.1],
] as const;
const LENS_OUTLINE = new CatmullRomCurve3(LENS_EDGE.map(([x, y]) => new Vector3(x, y, 0)), true).getPoints(56).slice(1);
const toLens = (x: number, y: number) => outlineDistance(LENS_OUTLINE, x, y);

const fromFront = (x: number, z: number) => z - FRONT.z + FRONT.bend * x * x;

const frame: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const depth = Math.abs(fromFront(x, z)) - HALF_DEPTH;
  const outline = toLens(x, y);
  // Heavier over the lens than under it, and heaviest where the arm begins.
  const rim = 0.2 + 0.14 * smoothstep(-0.4, 1.2, y) + 0.16 * smoothstep(4.8, 6.4, x) * smoothstep(-0.9, 0.5, y);
  const ring = smax(Math.max(outline - rim, -outline), depth, 0.1);
  const bridge = smax(Math.max(Math.abs(y - 0.98) - 0.3, x - 1.3), depth, 0.1);
  const front = smin(ring, bridge, 0.4);
  return smin(front, arm(x, y, z), 0.5);
};

/** Nearly as deep as the lens where it leaves the front, and slim by the time it reaches the ear. */
function arm(x: number, y: number, z: number): number {
  const back = smoothstep(8.6, 1.5, z);
  const out = 6.58 + 1.45 * smoothstep(9, 0.5, z) - 0.55 * smoothstep(0.2, -3.4, z);
  const height = lerp(0.92, 0.26, back);
  const middle = lerp(0.5, 1.14, back) - 2.6 * smoothstep(-1, -4.6, z);
  return 0.8 * roundedBox(x - out, y - middle, z - 2.5, 0.11, height, 6.3, 0.09);
}

const lenses: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const fallenAway = ((x - 3.6) ** 2 + (y + 0.1) ** 2) / 40;
  return smax(toLens(x, y) - 0.04, Math.abs(fromFront(x, z) - 0.06 + fallenAway) - 0.07, 0.04);
};

export function buildFrame(): PartGeometry {
  return { ...meshSdf(frame, { min: [-8.7, -2.9, -4.2], max: [8.7, 2.7, 11.5] }, 0.075), extras: {} };
}

export function buildLenses(): PartGeometry {
  return { ...meshSdf(lenses, { min: [-6.8, -2.6, 8.2], max: [6.8, 2.2, 11.4] }, 0.075), extras: {} };
}
