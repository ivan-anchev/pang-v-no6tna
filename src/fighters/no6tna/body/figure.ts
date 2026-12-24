import { bindToBody } from '../../../character/body/body-part';
import type { SkinnedPart } from '../../../character/skinned-part';
import { ambientLight } from '../../../geometry/occlusion';
import { fbm3 } from '../../../geometry/noise';
import { lerp, smax, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../../geometry/sdf';
import { meshSdf } from '../../../geometry/surface-nets';
import { BIND_JOINTS } from '../../../character/rig/skeleton';
import { BODY } from './build';

/** A stand-in for his body and clothes, so that his head has something to sit on. */
const WHOLE = { min: [-0.6, 0.06, -0.2], max: [0.6, 1.6, 0.2] } as const;
const [SHIRT_HEM, SHORTS_WAIST, SHORTS_HEM, SLEEVE] = [0.9, 1.0, 0.5, 0.52];
const NECKLINE = { throat: 1.54, slope: 0.3 };

const body: Sdf = (x, y, z) => BODY.reduce((near, { from, to, fromRadius, toRadius }) => (
  smin(near, taperedCapsule(x, y, z, ...from, ...to, fromRadius, toRadius), 0.028)
), 1);

/** How far down his arm a point is, from 0 at the shoulder to 1 at the elbow. */
function downTheArm(x: number, y: number): number {
  const [[sx, sy], [ex, ey]] = [BIND_JOINTS.upperArmL, BIND_JOINTS.forearmL];
  return ((Math.abs(x) - sx) * (ex - sx) + (y - sy) * (ey - sy)) / ((ex - sx) ** 2 + (ey - sy) ** 2);
}

/** Whether a point is on an arm, not on the trunk beside it. */
const onArm = (x: number, y: number) => Math.abs(x) > lerp(0.25, 0.19, smoothstep(1.2, 1.36, y));
const pastSleeve = (x: number, y: number) => (!onArm(x, y) ? -1 : (downTheArm(x, y) - SLEEVE) * 0.3);
const aboveNeckline = (y: number, z: number) => y - NECKLINE.throat - NECKLINE.slope * (0.07 - z);
const sheet = (x: number, y: number, z: number, off: number) => Math.abs(body(x, y, z) - off) - 0.005;

const shirt: Sdf = (x, y, z) => {
  const loose = 0.008 + 0.012 * smoothstep(1.3, 1.0, y) + 0.008 * smoothstep(0.2, 0.3, Math.abs(x));
  return smax(sheet(x, y, z, loose), Math.max(SHIRT_HEM - y, pastSleeve(x, y), aboveNeckline(y, z)), 0.009);
};
const shorts: Sdf = (x, y, z) => {
  const loose = 0.012 + 0.016 * smoothstep(0.85, 0.55, y);
  return smax(sheet(x, y, z, loose), Math.max(y - SHORTS_WAIST, SHORTS_HEM - y, Math.abs(x) > 0.3 ? 1 : -1), 0.002);
};
const skin: Sdf = (x, y, z) => {
  const covered = Math.max(-pastSleeve(x, y) - 0.03, -1);
  const arm = Math.max(covered, onArm(x, y) ? -1 : 1);
  const leg = Math.max(y - SHORTS_HEM - 0.08, 0.1 - y);
  return Math.max(body(x, y, z), Math.min(arm, leg), (Math.abs(x) - 0.548));
};

const [BLUE, OLIVE]: readonly Vec3[] = [[0.19, 0.36, 0.62], [0.13, 0.115, 0.06]];
const [PALE, FLUSHED]: readonly Vec3[] = [[0.55, 0.29, 0.2], [0.5, 0.215, 0.145]];

export const buildShirt = () => sewn(shirt, BLUE, 0.0044);
export const buildShorts = () => sewn(shorts, OLIVE, 0.006);

function sewn(shape: Sdf, dye: Vec3, cell: number): SkinnedPart {
  const { positions, normals, indices } = meshSdf(shape, WHOLE, cell);
  const ambient = ambientLight(shape, positions, normals, 0.03);
  const colour = new Float32Array(positions.length);
  ambient.forEach((open, v) => colour.set(dye.map((share) => share * lerp(0.5, 1, open)), v * 3));
  return { positions, normals, indices, ...bound(positions), extras: { color: { array: colour, size: 3 } }, morphs: [] };
}

export function buildLimbs(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(skin, WHOLE, 0.005);
  const count = positions.length / 3;
  const [colour, surface] = [new Float32Array(count * 4), new Float32Array(count * 4)];
  for (let v = 0; v < count; v++) {
    const [x, y, z] = positions.subarray(v * 3, v * 3 + 3) as unknown as Vec3;
    const flush = 0.45 + 0.9 * fbm3(x * 30, y * 30, z * 30, 3);
    colour.set([...PALE.map((share, i) => lerp(share, FLUSHED[i]!, flush)), 1], v * 4);
    surface.set([0.72, 1, 0.05, 0.8], v * 4);
  }
  return { positions, normals, indices, ...bound(positions), extras: { color: { array: colour, size: 4 }, aSurface: { array: surface, size: 4 } }, morphs: [] };
}

function bound(positions: Float32Array): Pick<SkinnedPart, 'skinIndices' | 'skinWeights'> {
  const { indices, weights } = bindToBody(positions, BODY);
  return { skinIndices: indices, skinWeights: weights };
}
