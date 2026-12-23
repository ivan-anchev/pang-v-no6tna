import { ellipsoid, smax, smin, smoothstep, taperedCapsule, type Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { meshSdf } from '../../geometry/surface-nets';
import { ambientLight } from '../../geometry/occlusion';
import { BONE_INDEX } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';

const HOOD_CELL = 0.0045;

/** Points round the neck opening from the throat to the nape, with the thickness of the rolled fabric. */
const OPENING: readonly { at: Vec3; radius: number }[] = [
  { at: [0, 1.468, 0.112], radius: 0.013 },
  { at: [0.04, 1.487, 0.102], radius: 0.017 },
  { at: [0.078, 1.522, 0.062], radius: 0.022 },
  { at: [0.1, 1.553, 0.005], radius: 0.026 },
  { at: [0.104, 1.572, -0.06], radius: 0.027 },
  { at: [0.085, 1.58, -0.125], radius: 0.026 },
  { at: [0.045, 1.575, -0.17], radius: 0.024 },
  { at: [0, 1.57, -0.185], radius: 0.023 },
];

/** The hood worn down: a rolled opening round the neck with the empty hood slumped on his back. */
export function buildHood(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(
    hood, { min: [-0.22, 1.36, -0.27], max: [0.22, 1.65, 0.16] }, HOOD_CELL,
  );
  const count = positions.length / 3;
  const ambient = ambientLight(hood, positions, normals, 0.05);
  const cloth = new Float32Array(count * 4);
  const finish = new Float32Array(count * 4);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    cloth.set([x, y, z, 0], v * 4);
    finish.set([(1 - ambient[v]!) * 0.008, 1, 0, 0], v * 4);
    const withNeck = 0.35 * smoothstep(1.5, 1.58, y);
    skinIndices.set([BONE_INDEX.chest, BONE_INDEX.neck, 0, 0], v * 4);
    skinWeights.set([1 - withNeck, withNeck, 0, 0], v * 4);
  }
  const rib = new Float32Array(count * 2).fill(1);
  return {
    positions, normals, indices, skinIndices, skinWeights, morphs: [],
    extras: { aCloth: { array: cloth, size: 4 }, aFinish: { array: finish, size: 4 }, aRib: { array: rib, size: 2 } },
  };
}

function hood(px: number, y: number, z: number): number {
  const x = Math.abs(px);
  let roll = Infinity;
  for (let i = 1; i < OPENING.length; i++) {
    const a = OPENING[i - 1]!, b = OPENING[i]!;
    roll = smin(roll, taperedCapsule(x, y, z, ...a.at, ...b.at, a.radius, b.radius), 0.012);
  }
  let bag = ellipsoid(x, y, z, 0, 1.51, -0.15, 0.125, 0.085, 0.062);
  bag = smin(bag, ellipsoid(x, y, z, 0, 1.455, -0.165, 0.085, 0.07, 0.04), 0.04);
  bag = smin(bag, taperedCapsule(x, y, z, 0.1, 1.53, -0.03, 0.085, 1.52, -0.12, 0.034, 0.045), 0.04);
  const inside = ellipsoid(x, y, z, 0, 1.6, -0.085, 0.082, 0.085, 0.086);
  const walls = smax(bag, -inside, 0.02);
  return smin(roll, walls, 0.022) + creases(px, y, z);
}

/** Slumped fabric gathers in soft creases that follow the opening. */
function creases(x: number, y: number, z: number): number {
  const down = 1.56 - y + 0.35 * Math.abs(x) + 0.012 * noise3(x * 14, y * 9, z * 14);
  const onBack = smoothstep(-0.04, -0.12, z);
  return 0.0032 * Math.sin(down * 190) * onBack + 0.0025 * noise3(x * 30, y * 34, z * 30);
}
