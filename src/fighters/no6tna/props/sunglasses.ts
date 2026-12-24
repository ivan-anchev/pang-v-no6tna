import { CatmullRomCurve3, Vector3 } from 'three';
import type { PartGeometry } from '../../../character/skinned-part';
import { lerp, roundedBox, smax, smin, smoothstep, type Sdf } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { outlineDistance } from '../../../geometry/outline';

/** Wraparound sport sunglasses, in head space (centimetres): lenses cut away towards his nose, in a front that bends round his face, and deep arms. */
const FRONT = { z: 10.95, bend: 0.058 };
const HALF_DEPTH = 0.13;

/** The edge of his left lens, clockwise from above the nose as seen from the front. */
const LENS_EDGE = [
  [0.92, 1.0], [1.25, 1.42], [2.1, 1.6], [3.3, 1.7], [4.6, 1.7], [5.8, 1.58], [6.38, 1.24], [6.5, 0.6], [6.36, -0.4], [6.06, -1.2], [5.5, -1.7],
  [4.6, -1.98], [3.5, -2.0], [2.45, -1.86], [1.76, -1.38], [1.34, -0.5], [1.04, 0.4],
] as const;
const LENS_OUTLINE = new CatmullRomCurve3(LENS_EDGE.map(([x, y]) => new Vector3(x, y, 0)), true).getPoints(56).slice(1);
const toLens = (x: number, y: number) => outlineDistance(LENS_OUTLINE, x, y);

const fromFront = (x: number, z: number) => z - FRONT.z + FRONT.bend * x * x;

const frame: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  const depth = Math.abs(fromFront(x, z)) - HALF_DEPTH;
  const outline = toLens(x, y);
  // Slim under the lens, and one deep bar over it.
  const rim = 0.1 + 0.15 * smoothstep(-0.4, 1.4, y);
  const ring = smax(Math.max(outline - rim, -outline), depth, 0.1);
  // A slim bar that arches over his nose.
  const bridge = smax(Math.max(Math.abs(y - 1.3 + 0.16 * x * x) - 0.17, x - 1.15), depth, 0.1);
  const front = smin(ring, bridge, 0.22);
  return smin(front, arm(x, y, z), 0.25);
};

/** As deep as the lens where it leaves the front, and slim by the time it reaches the ear. */
function arm(x: number, y: number, z: number): number {
  const back = smoothstep(8.6, 1.5, z);
  const out = 6.58 + 1.45 * smoothstep(9, 0.5, z) - 0.55 * smoothstep(0.2, -3.4, z);
  const height = lerp(0.72, 0.26, back);
  const middle = lerp(0.98, 1.14, back) - 2.6 * smoothstep(-1, -4.6, z);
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
