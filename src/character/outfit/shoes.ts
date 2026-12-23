import { clamp, roundedBox, smax, smin, smoothstep, taperedCapsule, type Sdf, type Vec3 } from '../../geometry/sdf';
import { ambientLight } from '../../geometry/occlusion';
import { meshSdf } from '../../geometry/surface-nets';
import { BIND_JOINTS, BONE_INDEX, type Side } from '../rig/skeleton';
import type { SkinnedPart } from '../skinned-part';

/** Shoe space: metres, y up from the ground, z forward from the ankle, x outward from the foot's middle. */
const SHOE_CELL = 0.0023;
const HEEL = -0.098;
const TOE = 0.214;

type ShoePiece = 'upper' | 'midsole' | 'outsole' | 'laces';
const SHAPES: Record<ShoePiece, Sdf> = { upper, midsole, outsole, laces };
const wholeShoe: Sdf = (x, y, z) => Math.min(upper(x, y, z), midsole(x, y, z), outsole(x, y, z));

export function buildShoe(side: Side, piece: ShoePiece): SkinnedPart {
  const ankle = BIND_JOINTS[`foot${side}`];
  const mirror = side === 'L' ? 1 : -1;
  const shape = SHAPES[piece];
  const sdf: Sdf = (x, y, z) => shape(x * mirror, y, z);
  const { positions, normals, indices } = meshSdf(sdf, { min: [-0.08, -0.012, -0.125], max: [0.08, 0.21, 0.24] }, SHOE_CELL);
  const count = positions.length / 3;
  const shading = new Float32Array(count * 3);
  const ambient = ambientLight((x, y, z) => wholeShoe(x * mirror, y, z), positions, normals, 0.02);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const placed = new Float32Array(positions.length);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
    placed.set([x + ankle[0], y, z + ankle[2]], v * 3);
    shading.fill(ambient[v]!, v * 3, v * 3 + 3);
    const onToes = smoothstep(0.115, 0.165, z);
    const onShin = smoothstep(0.125, 0.18, y);
    skinIndices.set([BONE_INDEX[`foot${side}`], BONE_INDEX[`toes${side}`], BONE_INDEX[`shin${side}`], 0], v * 4);
    skinWeights.set([(1 - onToes) * (1 - onShin), onToes * (1 - onShin), onShin, 0], v * 4);
  }
  return { positions: placed, normals, indices, extras: { color: { array: shading, size: 3 } }, skinIndices, skinWeights, morphs: [] };
}

/** Distance from the outline of the foot seen from above: a round heel, a narrow arch, and a wide toe box turned slightly in. */
function footprint(x: number, z: number, grow: number): number {
  const t = clamp((z - HEEL) / (TOE - HEEL), 0, 1);
  const middle = 0.007 * Math.sin(t * Math.PI) - 0.01 * t * t;
  const half = 0.037 + 0.016 * smoothstep(0.32, 0.7, t) - 0.003 * Math.sin(clamp(t * 2.2, 0, 1) * Math.PI);
  const heelCentre = HEEL + 0.036;
  const toeCentre = TOE - 0.062;
  if (z < heelCentre) return superellipse(x - middle, half, heelCentre - z, heelCentre - HEEL) - grow;
  if (z > toeCentre) return superellipse(x - middle, half, z - toeCentre, TOE - toeCentre) - grow;
  return Math.abs(x - middle) - half - grow;
}

const FULLNESS = 2.5;

/** The rounded end of a shoe, fuller than an ellipse. */
function superellipse(x: number, halfWidth: number, z: number, length: number): number {
  const reach = (Math.abs(x / halfWidth) ** FULLNESS + Math.abs(z / length) ** FULLNESS) ** (1 / FULLNESS);
  return (reach - 1) * Math.min(halfWidth, length);
}

/** Underside of the shoe: flat under the ball, curling up at the toe and a touch at the heel. */
function ground(z: number): number {
  return 0.02 * smoothstep(0.115, TOE + 0.012, z) ** 1.6 + 0.007 * smoothstep(-0.055, HEEL - 0.006, z) ** 2;
}

/** Where the white foam meets the upper: high round the heel, dipping at the arch, wrapping up over the toe. */
function foamTop(z: number): number {
  return 0.036 + 0.012 * smoothstep(-0.02, HEEL, z) + 0.011 * smoothstep(0.13, TOE, z);
}

/** Where the dark rubber stops and the foam starts: a thin tread that climbs at the toe. */
function rubberTop(z: number): number {
  return ground(z) + 0.0055 + 0.0085 * smoothstep(0.1, 0.19, z) + 0.004 * smoothstep(-0.05, HEEL, z);
}

function midsole(x: number, y: number, z: number): number {
  const bottom = rubberTop(z) - 0.001;
  const top = foamTop(z);
  const up = clamp((y - bottom) / (top - bottom), 0, 1);
  // Flared at the ground and pinched under the upper, with a scooped wall through the arch.
  const scoop = 0.0055 * smoothstep(0.075, 0.02, Math.abs(z - 0.03)) * Math.sin(up * Math.PI);
  const flare = 0.0095 - 0.005 * up ** 1.5 - scoop;
  const body = smax(footprint(x, z, flare), Math.max(bottom - y, y - top), 0.005);
  // A line pressed into the wall sweeps from the heel down to the ball of the foot.
  const line = Math.hypot(footprint(x, z, flare + 0.0014), y - top + 0.0105 + 0.007 * smoothstep(0.02, 0.12, z)) - 0.0017;
  return smax(body, -line, 0.0018);
}

function outsole(x: number, y: number, z: number): number {
  const tread = 0.0014 * smoothstep(-0.2, 0.5, Math.sin(z * 520));
  return smax(footprint(x, z, 0.009), Math.max(ground(z) - y + tread, y - rubberTop(z)), 0.003);
}

/** Top of the foot above the ground: a rounded toe box climbing to the tongue. */
function instepHeight(z: number): number {
  return 0.07 + 0.058 * smoothstep(0.16, 0.012, z) - 0.008 * smoothstep(0.17, TOE, z);
}

/** The knitted upper without the seams and openings cut into it. */
function lastShape(x: number, y: number, z: number): number {
  const roof = y - instepHeight(z) - 0.008 * smoothstep(-0.02, -0.08, z);
  const lean = footprint(x, z, -0.0005 - 0.02 * smoothstep(0.05, 0.13, y));
  // The knit creases across the ball, where the toes bend.
  const crease = 0.0011 * Math.sin((z + 0.25 * Math.abs(x)) * 420) * smoothstep(0.028, 0.012, Math.abs(z - 0.128)) * smoothstep(0.045, 0.06, y);
  return smax(smax(lean, roof + 7 * x * x, 0.03), 0.02 - y, 0.004) - crease;
}

function upper(x: number, y: number, z: number): number {
  let d = lastShape(x, y, z);
  // Panels stand a little proud of the knit: a rand round the toe, a heel counter and the eyestay.
  const rand = smax(Math.abs(d) - 0.0015, y - 0.05 - 0.01 * smoothstep(0.15, TOE, z), 0.002);
  const counter = smax(Math.abs(d) - 0.0022, z + 0.034 + (y - 0.05) * 0.55, 0.002);
  const eyestay = smax(Math.abs(d) - 0.002, Math.max(Math.abs(x) - 0.031, 0.05 - y, z - 0.108, 0.002 - z), 0.002);
  d = Math.min(d, rand, counter, eyestay);
  const throat = roundedBox(x, y - 0.1, z - 0.052, 0.0125, 0.06, 0.05, 0.011);
  d = smax(d, -Math.max(throat, -d - 0.004), 0.002);
  const opening = taperedCapsule(x, y, z, 0, 0.17, -0.03, 0, 0.1, -0.018, 0.043, 0.03);
  const shell = smax(d, -opening, 0.008);
  return Math.min(shell, tongue(x, y, z), collarRoll(x, y, z), sock(x, y, z));
}

/** A dark sock up his ankle, for when the trouser leg rides up. */
function sock(x: number, y: number, z: number): number {
  return smax(taperedCapsule(x, y, z, 0, 0.06, -0.022, 0, 0.21, 0.004, 0.034, 0.04), y - 0.2, 0.004);
}

/** Stands up in front of the ankle, out from under the laces. */
function tongue(x: number, y: number, z: number): number {
  const lean = z - 0.022 + (y - 0.115) * 0.55;
  return smax(roundedBox(x, y - 0.122, lean, 0.02 + 0.1 * Math.max(0, y - 0.115), 0.026, 0.0052, 0.004), -0.004 - lean - 9 * x * x, 0.002);
}

/** The padded edge round the ankle. */
function collarRoll(x: number, y: number, z: number): number {
  const at = 0.106 + 0.012 * smoothstep(-0.03, -0.075, z);
  const round = Math.hypot((x) / 0.0375, (z + 0.028) / 0.043) - 1;
  return z > 0.006 ? 1 : Math.hypot(round * 0.038, y - at) - 0.0062;
}

const LACE = 0.0024;
const EYELETS = [0.1, 0.079, 0.058, 0.037, 0.016];

/** Round laces, crossed from eyelet to eyelet, with a loose bow that falls to the outside. */
function laces(x: number, y: number, z: number): number {
  const over = (at: number, across: number): Vec3 => [across, instepHeight(at) - 8 * across * across + 0.0028, at];
  let d = 1;
  const strand = (points: readonly Vec3[]) =>
    points.slice(1).forEach((to, i) => (d = Math.min(d, taperedCapsule(x, y, z, ...points[i]!, ...to, LACE, LACE))));
  strand([over(EYELETS[0]!, -0.019), over(EYELETS[0]!, 0), over(EYELETS[0]!, 0.019)]);
  EYELETS.slice(1).forEach((to, i) => {
    const from = EYELETS[i]!;
    for (const s of [-1, 1]) strand([over(from, s * 0.019), lifted(over((from + to) / 2, 0), s > 0 ? 0.0026 : 0), over(to, -s * 0.019)]);
  });
  const knot = lifted(over(0.01, 0), 0.006);
  d = smin(d, Math.hypot(x - knot[0], y - knot[1], z - knot[2]) - 0.0052, 0.003);
  for (const s of [-1, 1]) {
    strand([knot, [s * 0.016, knot[1] + 0.007, 0.02], [s * 0.033, knot[1] - 0.004, 0.034], [s * 0.036, knot[1] - 0.017, 0.04], [s * 0.024, knot[1] - 0.014, 0.032], knot]);
    strand([knot, [s * 0.014, knot[1] - 0.004, 0.035], [s * 0.029, knot[1] - 0.03, 0.057], [s * 0.034, knot[1] - 0.045, 0.063]]);
  }
  return d;
}

function lifted([x, y, z]: Vec3, by: number): Vec3 {
  return [x, y + by, z];
}
