import { clamp, roundedBox, smax, smin, smoothstep, taperedCapsule, type Sdf } from '../../geometry/sdf';
import { ambientLight } from '../../geometry/occlusion';
import { meshSdf } from '../../geometry/surface-nets';
import { BIND_JOINTS, BONE_INDEX, type Side } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';

/** Shoe space: metres, y up from the ground, z forward from the ankle, x outward from the foot's middle. */
const SHOE_CELL = 0.0026;
const HEEL = -0.092;
const TOE = 0.208;
const SOLE_HEIGHT = 0.031;

export type ShoePiece = 'upper' | 'sole' | 'laces';
const SHAPES: Record<ShoePiece, Sdf> = { upper, sole, laces };

export function buildShoe(side: Side, piece: ShoePiece): SkinnedPart {
  const ankle = BIND_JOINTS[`foot${side}`];
  const mirror = side === 'L' ? 1 : -1;
  const shape = SHAPES[piece];
  const sdf: Sdf = (x, y, z) => shape(x * mirror, y, z);
  const { positions, normals, indices } = meshSdf(sdf, { min: [-0.08, -0.012, -0.12], max: [0.08, 0.15, 0.235] }, SHOE_CELL);
  const count = positions.length / 3;
  const shading = new Float32Array(count * 3);
  const ambient = ambientLight((x, y, z) => Math.min(upper(x * mirror, y, z), sole(x * mirror, y, z)), positions, normals, 0.02);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const placed = new Float32Array(positions.length);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    placed.set([x + ankle[0], y, z + ankle[2]], v * 3);
    shading.fill(ambient[v]!, v * 3, v * 3 + 3);
    const onToes = smoothstep(0.115, 0.165, z);
    skinIndices.set([BONE_INDEX[`foot${side}`], BONE_INDEX[`toes${side}`], 0, 0], v * 4);
    skinWeights.set([1 - onToes, onToes, 0, 0], v * 4);
  }
  return { positions: placed, normals, indices, extras: { color: { array: shading, size: 3 } }, skinIndices, skinWeights, morphs: [] };
}

/** Half width of the footprint, and where its middle runs: full at the ball, narrow at the arch, curving in at the toe. */
function footprint(x: number, z: number, grow: number): number {
  const t = clamp((z - HEEL) / (TOE - HEEL), 0, 1);
  const middle = 0.006 * Math.sin(t * Math.PI) - 0.008 * t * t;
  const half = 0.036 + 0.017 * smoothstep(0.3, 0.68, t) - 0.003 * Math.sin(clamp(t * 2.2, 0, 1) * Math.PI);
  const heel = Math.hypot(x - middle, Math.min(z - (HEEL + 0.04), 0)) - 0.038;
  const toe = Math.hypot((x - middle) * 0.98, Math.max(z - (TOE - 0.055), 0)) - half;
  return Math.max(z < HEEL + 0.04 ? heel : -1, z > TOE - 0.055 ? toe : -1, Math.abs(x - middle) - half) - grow;
}

function sole(x: number, y: number, z: number): number {
  const toeSpring = 0.012 * smoothstep(0.13, TOE, z) ** 2;
  const height = SOLE_HEIGHT + 0.006 * smoothstep(0.02, HEEL, z) - 0.006 * smoothstep(0.08, 0.2, z);
  const flare = 0.004 + 0.0035 * Math.sin(clamp((y - toeSpring) / height, 0, 1) * Math.PI);
  let d = smax(footprint(x, z, flare), Math.max(toeSpring - y, y - toeSpring - height), 0.007);
  // Moulded line round the midsole.
  const line = Math.hypot(footprint(x, z, flare + 0.002), y - toeSpring - height * 0.62) - 0.0014;
  return smax(d, -line, 0.002);
}

/** Top of the shoe above the ground: a low toe box climbing to the tongue. */
function instepHeight(z: number): number {
  return 0.053 + 0.075 * smoothstep(0.175, 0.012, z);
}

function upper(x: number, y: number, z: number): number {
  // The last: a foot that rises from the toe box over the instep to the ankle.
  const roof = y - instepHeight(z) - 0.012 * smoothstep(0, -0.08, z);
  const lean = footprint(x, z, -0.001 - 0.018 * smoothstep(0.045, 0.12, y));
  let d = smax(smax(lean, roof + 9 * x * x, 0.034), 0.02 - y, 0.004);
  // Overlays: a toe cap, a heel counter and an eyestay, each a millimetre proud.
  const cap = smax(Math.abs(d) - 0.002, 0.158 + 0.02 * Math.cos(x * 30) - z, 0.002);
  const counter = smax(Math.abs(d) - 0.0022, z + 0.028 + y * 0.35, 0.002);
  const eyestay = smax(Math.abs(d) - 0.0018, Math.max(0.052 + 0.45 * Math.max(z - 0.03, 0) - y, z - 0.128, 0.004 - z), 0.002);
  d = Math.min(d, cap, counter, eyestay);
  const throat = roundedBox(x, y - 0.1, z - 0.068, 0.013, 0.06, 0.062, 0.01);
  d = smax(d, -Math.max(throat, -d - 0.0035), 0.002);
  const opening = taperedCapsule(x, y, z, 0, 0.16, -0.028, 0, 0.1, -0.018, 0.042, 0.03);
  return smax(d, -opening, 0.008);
}

function laces(x: number, y: number, z: number): number {
  let d = 1;
  for (let row = 0; row < 6; row++) {
    const at = 0.018 + row * 0.018;
    const height = instepHeight(at) + 0.0015;
    const bow = 0.006 * (x / 0.02) ** 2;
    d = Math.min(d, taperedCapsule(x, y + bow, z, -0.02, height, at - 0.003, 0.02, height, at + 0.003, 0.0034, 0.0034));
  }
  // A small bow at the top.
  const knotY = 0.132, knotZ = 0.012;
  for (const s of [-1, 1]) {
    const loop = Math.hypot(Math.hypot((x - s * 0.014) / 1.4, z - knotZ - 0.006) - 0.0085, y - knotY + 0.35 * Math.abs(x) - 0.002) - 0.0021;
    d = smin(d, loop, 0.002);
    d = Math.min(d, taperedCapsule(x, y, z, 0, knotY, knotZ, s * 0.026, knotY - 0.022, knotZ + 0.028, 0.0021, 0.0019));
  }
  return d;
}
