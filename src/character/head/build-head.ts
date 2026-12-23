import { ambientLight } from '../../geometry/occlusion';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import { fbm3 } from '../../geometry/noise';
import { meshSdf, type SurfaceMesh } from '../../geometry/surface-nets';
import { BIND_JOINTS, BONE_INDEX } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';
import { beard, eyebrow, lipDistance, scalpHair } from './regions';
import { HEAD, sculptHead } from './sculpt';

/** Head space origin (between the ears, at eye level) in character space. */
export const HEAD_ORIGIN: Vec3 = [0, 1.742, 0.022];
export const CENTIMETRE = 0.01;

const SCULPT_CELL = 0.135;

/** Skin surface in head space, shared by the skin itself and the hair that grows on it. */
export function meshHead(): SurfaceMesh {
  return meshSdf(sculptHead, { min: [-10.5, HEAD.neckBottom, -12], max: [10.5, 13.5, 12.5] }, SCULPT_CELL);
}

export function buildHead(): SkinnedPart {
  const { positions, normals, indices } = meshHead();
  const count = positions.length / 3;
  const ambient = ambientLight(sculptHead, positions, normals, 1.6);
  const colour = new Float32Array(count * 3);
  const surface = new Float32Array(count * 4);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    colour.set(skinColour(x, y, z), v * 3);
    surface.set([roughness(x, y, z), ambient[v]!, translucency(x, y, z), 1], v * 4);
    const onHead = smoothstep(-15, -8.5, y + z * 0.35);
    const onChest = smoothstep(-15, -20, y);
    skinIndices.set([BONE_INDEX.head, BONE_INDEX.neck, BONE_INDEX.chest, 0], v * 4);
    skinWeights.set([onHead, (1 - onHead) * (1 - onChest), (1 - onHead) * onChest, 0], v * 4);
  }
  return {
    positions: positions.map((value, i) => HEAD_ORIGIN[i % 3]! + value * CENTIMETRE),
    normals,
    indices,
    extras: { aTone: { array: colour, size: 3 }, aSurface: { array: surface, size: 4 } },
    skinIndices,
    skinWeights,
    morphs: [],
  };
}

/** Where the head bone sits in head space, for things that hang off it. */
export function fromHeadBone([x, y, z]: Vec3): Vec3 {
  const joint = BIND_JOINTS.head;
  return [
    HEAD_ORIGIN[0] + x * CENTIMETRE - joint[0],
    HEAD_ORIGIN[1] + y * CENTIMETRE - joint[1],
    HEAD_ORIGIN[2] + z * CENTIMETRE - joint[2],
  ];
}

const FAIR: Vec3 = [0.63, 0.42, 0.33];
const FLUSHED: Vec3 = [0.6, 0.29, 0.225];
const LIP: Vec3 = [0.3, 0.135, 0.115];
const FOLLICLE: Vec3 = [0.13, 0.082, 0.062];
const SCALP: Vec3 = [0.05, 0.03, 0.021];

/** Linear-light skin colour: fair, ruddier where blood runs close to the surface, darker where hair grows. */
function skinColour(x: number, y: number, z: number): Vec3 {
  const ax = Math.abs(x);
  const spot = (cx: number, cy: number, cz: number, size: number) =>
    Math.exp(-((ax - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (size * size));
  const flush = clamp(
    0.45 * spot(0, -4.2, 11.3, 1.6) + 0.5 * spot(4.6, -3.4, 7.2, 2.4) + 0.6 * smoothstep(7.2, 8.2, ax) * smoothstep(1.5, 0, z) * smoothstep(2.6, 1.2, y) +
      0.22 * spot(0, 5, 9, 3.2) + 0.25 * fbm3(x * 0.7, y * 0.7, z * 0.7, 3) + 0.12,
    0, 1,
  );
  let colour = mix(FAIR, FLUSHED, flush);
  const mottle = 1 + 0.09 * fbm3(x * 2.4, y * 2.4, z * 2.4, 3);
  colour = [colour[0] * mottle, colour[1] * mottle, colour[2] * mottle];
  colour = mix(colour, FLUSHED, 0.35 * spot(3.2, -1.1, 8.2, 1.3));
  colour = mix(colour, LIP, z > 6 ? smoothstep(0.12, -0.12, lipDistance(ax, y)) * 0.85 : 0);
  colour = mix(colour, FOLLICLE, 0.72 * beard(x, y, z));
  colour = mix(colour, FOLLICLE, 0.6 * eyebrow(x, y, z));
  return mix(colour, SCALP, 0.95 * scalpHair(x, y, z));
}

function roughness(x: number, y: number, z: number): number {
  const ax = Math.abs(x);
  const oily = Math.exp(-(ax * ax) / 9) * smoothstep(-6, -2, y) * smoothstep(5, 8, z);
  const lips = z > 6 ? smoothstep(0.1, -0.1, lipDistance(ax, y)) : 0;
  return lerp(lerp(0.56, 0.44, oily), 0.46, lips) + 0.3 * scalpHair(x, y, z);
}

/** Thin parts glow when lit from behind: the rims of the ears, and a little at the nostrils. */
function translucency(x: number, y: number, z: number): number {
  const ear = smoothstep(7.0, 7.9, Math.abs(x)) * smoothstep(3.5, 1.5, z) * smoothstep(2.4, 1.2, y);
  return Math.max(ear, 0.12 * smoothstep(10, 11.5, z) * smoothstep(-3, -4.5, y));
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
