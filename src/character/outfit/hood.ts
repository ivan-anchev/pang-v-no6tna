import { ellipsoid, smax, smin, smoothstep, taperedCapsule, type Vec3 } from '../../geometry/sdf';
import { noise3 } from '../../geometry/noise';
import { meshSdf } from '../../geometry/surface-nets';
import { ambientLight } from '../../geometry/occlusion';
import { bindToBody } from '../body/build';
import type { SkinnedPart } from '../skinned-part';

const HOOD_CELL = 0.0045;

/** Points round the neck from the throat to the nape, with the thickness of the rolled fabric. */
type Loop = readonly { at: Vec3; radius: number }[];

/** The rolled edge that sits against his neck. */
const OPENING: Loop = [
  { at: [0, 1.507, 0.094], radius: 0.014 },
  { at: [0.038, 1.52, 0.084], radius: 0.017 },
  { at: [0.072, 1.538, 0.054], radius: 0.019 },
  { at: [0.092, 1.563, 0.004], radius: 0.022 },
  { at: [0.096, 1.584, -0.055], radius: 0.025 },
  { at: [0.081, 1.594, -0.115], radius: 0.026 },
  { at: [0.044, 1.592, -0.16], radius: 0.025 },
  { at: [0, 1.588, -0.176], radius: 0.024 },
];

/** Where the hood is sewn to the body: a wider ring that closes the gap down to the shoulders. */
const COLLAR: Loop = [
  { at: [0, 1.468, 0.108], radius: 0.024 },
  { at: [0.05, 1.481, 0.1], radius: 0.028 },
  { at: [0.09, 1.503, 0.064], radius: 0.029 },
  { at: [0.113, 1.529, 0.004], radius: 0.034 },
  { at: [0.113, 1.538, -0.06], radius: 0.037 },
  { at: [0.085, 1.53, -0.115], radius: 0.036 },
  { at: [0, 1.525, -0.135], radius: 0.036 },
];

/** The hood worn down: a rolled opening round the neck with the empty hood slumped on his back. */
export function buildHood(): SkinnedPart {
  const { positions, normals, indices } = meshSdf(
    hood, { min: [-0.22, 1.34, -0.27], max: [0.22, 1.65, 0.16] }, HOOD_CELL,
  );
  const count = positions.length / 3;
  const ambient = ambientLight(hood, positions, normals, 0.05);
  const cloth = new Float32Array(count * 4);
  const finish = new Float32Array(count * 4);
  const skin = bindToBody(positions);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    cloth.set([x, y, z, 0], v * 4);
    finish.set([(1 - ambient[v]!) * 0.008, 1, 0, 0], v * 4);
  }
  const rib = new Float32Array(count * 2).fill(1);
  return {
    positions, normals, indices, skinIndices: skin.indices, skinWeights: skin.weights, morphs: [],
    extras: { aCloth: { array: cloth, size: 4 }, aFinish: { array: finish, size: 4 }, aRib: { array: rib, size: 2 } },
  };
}

function hood(px: number, y: number, z: number): number {
  const x = Math.abs(px);
  const rolled = smin(alongLoop(OPENING, x, y, z), alongLoop(COLLAR, x, y, z), 0.03);
  let bag = ellipsoid(x, y, z, 0, 1.505, -0.15, 0.13, 0.09, 0.06);
  bag = smin(bag, ellipsoid(x, y, z, 0, 1.44, -0.165, 0.09, 0.075, 0.036), 0.05);
  const inside = ellipsoid(x, y, z, 0, 1.61, -0.08, 0.076, 0.085, 0.082);
  return smin(rolled, smax(bag, -inside, 0.02), 0.025) + creases(px, y, z);
}

function alongLoop(loop: Loop, x: number, y: number, z: number): number {
  let d = Infinity;
  for (let i = 1; i < loop.length; i++) {
    const a = loop[i - 1]!, b = loop[i]!;
    d = smin(d, taperedCapsule(x, y, z, ...a.at, ...b.at, a.radius, b.radius), 0.012);
  }
  return d;
}

/** Slumped fabric gathers in a few uneven creases that follow the opening. */
function creases(x: number, y: number, z: number): number {
  const wander = noise3(x * 11, y * 8, z * 11);
  const down = 1.56 - y + 0.4 * Math.abs(x) + 0.03 * wander;
  const onBack = smoothstep(-0.02, -0.12, z);
  const ridge = Math.sin(down * 105);
  return 0.0036 * ridge * (0.45 + 0.55 * wander) * onBack + 0.0034 * noise3(x * 24, y * 30, z * 24) + 0.0012 * noise3(x * 70, y * 80, z * 70);
}
