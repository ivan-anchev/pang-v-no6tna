import { createRandom, noise3 } from '../../geometry/noise';
import { clamp, lerp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { SurfaceMesh } from '../../geometry/surface-nets';
import type { PartGeometry } from '../skinned-part';
import { beard, eyebrow, scalpHair } from '../head/regions';
import { sculptHead, sculptScalp } from '../head/sculpt';
import { scatterRoots, type Root } from './roots';
import { ribbons, type Strand } from './strands';

/** Where the swept-back hair is gathered, and the middle of the bun behind it, in head space. */
const TIE: Vec3 = [0, 0.6, -10.6];
export const BUN: Vec3 = [0, 0.2, -12.4];

const SWEPT_COUNT = 27000;
const LOCK_COUNT = 700;
const SWEPT_POINTS = 16;
const LOOSE_COUNT = 260;
const BEARD_COUNT = 32000;
const BROW_COUNT = 1300;
const BUN_COUNT = 2600;

/** Hair combed straight back from the hairline over the skull and into the tie. */
export function sweptBackHair(head: SurfaceMesh): PartGeometry {
  const random = createRandom(11);
  const locks = scatterRoots(head, scalpHair, LOCK_COUNT, random).map((root) => ({
    root,
    path: combBack(root, 0.55 + 0.75 * random(), random),
  }));
  const strands = scatterRoots(head, scalpHair, SWEPT_COUNT, random).map((root): Strand => {
    const depth = random();
    const own = combBack(root, 0.12 + 1.0 * depth * crownVolume(root.point), random);
    const lock = nearest(locks, root.point);
    const spread = 0.28;
    const offset: Vec3 = [(random() - 0.5) * spread, (random() - 0.5) * spread, (random() - 0.5) * spread];
    const gather = 0.35 + 0.35 * random();
    return {
      points: own.map((point, i) => {
        const pull = gather * smoothstep(0.08, 0.6, i / (own.length - 1));
        return blend(point, add(lock.path[i]!, offset), pull);
      }),
      normal: root.normal,
      width: 0.012 + 0.01 * random(),
      shade: clamp(0.5 + 0.35 * (random() - 0.5) + 0.35 * noise3(root.point[0] * 0.9, root.point[1] * 0.9, 3), 0, 1),
      exposure: 0.25 + 0.75 * depth,
    };
  });
  return ribbons([...strands, ...looseHair(head, random)]);
}

/** More lift over the crown, close to the scalp at the sides. */
function crownVolume([x, y]: Vec3): number {
  return 0.45 + 0.55 * smoothstep(3, 9, y) + 0.1 * smoothstep(6, 0, Math.abs(x));
}

/** Follows the scalp from a root to the tie, riding `lift` centimetres above the skin. */
function combBack(root: Root, lift: number, random: () => number): Vec3[] {
  const dense: Vec3[] = [];
  let point = root.point;
  let travel = 0;
  const wobble = random() * 10;
  for (let step = 0; step < 90; step++) {
    dense.push(point);
    const toTie = subtract(TIE, point);
    const distance = length(toTie);
    if (distance < 0.55) break;
    const normal = scalpNormal(point);
    const along = normalize(subtract(toTie, scale(normal, dot(toTie, normal))));
    // Combed back before heading for the tie, so hair leaves the forehead square to the hairline.
    const back = normalize(add(scale(along, 1), scale([0, 0.25, -1], 0.7 * smoothstep(3.5, 0, travel))));
    const stride = Math.min(0.4, distance * 0.5);
    travel += stride;
    const height = lift * smoothstep(0, 2.2, travel) * smoothstep(0.3, 5.5, distance) + 0.1;
    const drift = 0.03 * noise3(travel * 0.5, wobble, 0);
    const moved = add(add(point, scale(back, stride)), [drift, 0, 0]);
    point = add(moved, scale(normal, height - sculptScalp(...moved)));
  }
  dense.push(TIE);
  return resample(dense, SWEPT_POINTS);
}

/** Flyaways that escaped the tie: arcs above the crown and wisps hanging at the nape and temples. */
function looseHair(head: SurfaceMesh, random: () => number): Strand[] {
  return scatterRoots(head, scalpHair, LOOSE_COUNT, random).map((root): Strand => {
    const path = combBack(root, 1.0 + 1.1 * random(), random);
    const hangs = root.point[1] < 1 && root.point[2] < -4 && random() < 0.6;
    const reach = 0.35 + 0.65 * random();
    const curl = 0.2 + 0.6 * random();
    const seed = random() * 100;
    return {
      points: path.map((point, i) => {
        const t = i / (path.length - 1);
        const at = pathAt(path, t * reach);
        const stray = curl * t * t;
        const side: Vec3 = [noise3(t * 1.6, seed, 0) * stray, noise3(t * 1.6, seed, 5) * stray + 0.3 * stray, noise3(t * 1.6, seed, 9) * stray];
        const fall: Vec3 = hangs ? [Math.sign(point[0]) * 0.5 * t, -4.2 * t * t, 0.4 * t] : [0, 0, 0];
        return add(add(at, side), fall);
      }),
      normal: root.normal,
      width: 0.008,
      shade: 0.55 + 0.4 * random(),
      exposure: 1,
    };
  });
}

/** A short loose bun: hair coiled round itself, with a few ends sticking out. */
export function bunHair(): PartGeometry {
  const random = createRandom(23);
  const strands = Array.from({ length: BUN_COUNT }, (_, i): Strand => {
    const escaped = i % 22 === 0;
    const start = random() * Math.PI * 2;
    const around = random() * Math.PI * 2;
    const depth = Math.sqrt(random());
    const turns = 0.75 + 0.6 * random();
    const lockPhase = noise3(around * 1.4, 1, 1) * 0.5;
    const points = Array.from({ length: 16 }, (_, k): Vec3 => {
      const t = k / 15;
      const angle = start + t * turns * Math.PI * 2;
      const twist = around + t * 1.9 + lockPhase;
      const tube = (0.45 + 0.75 * depth) * (1 + 0.12 * noise3(angle * 1.5, around, 4));
      const ring = 1.12 + tube * Math.cos(twist);
      const out = escaped ? 1.5 * smoothstep(0.55, 1, t) : 0;
      return [
        BUN[0] + Math.cos(angle) * (ring + out) * 1.02,
        BUN[1] + Math.sin(angle) * (ring + out) * 1.05 - out * 0.8,
        BUN[2] + tube * Math.sin(twist) * 1.15 - out * 0.3,
      ];
    });
    return {
      points,
      normal: normalize(subtract(points[8]!, BUN)),
      width: 0.022 + 0.012 * random(),
      shade: clamp(0.45 + 0.5 * (random() - 0.5) + lockPhase * 0.4, 0, 1),
      exposure: 0.2 + 0.8 * depth * depth,
    };
  });
  return ribbons([...strands, ...tieToBun(random)]);
}

/** The gathered hair between the head and the bun. */
function tieToBun(random: () => number): Strand[] {
  return Array.from({ length: 900 }, (): Strand => {
    const angle = random() * Math.PI * 2;
    const from: Vec3 = [Math.cos(angle) * 0.95, TIE[1] + Math.sin(angle) * 1.1, TIE[2] + 1.5];
    const to: Vec3 = [Math.cos(angle) * 0.9, BUN[1] + Math.sin(angle) * 0.9, BUN[2] + 0.2];
    const points = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Vec3 => {
      const pinch = 1 - 0.35 * Math.sin(t * Math.PI);
      const p = blend(from, to, t);
      return [p[0] * pinch, lerp(TIE[1], BUN[1], t) + (p[1] - lerp(TIE[1], BUN[1], t)) * pinch, p[2]];
    });
    return { points, normal: [Math.cos(angle), Math.sin(angle), 0], width: 0.024, shade: random(), exposure: 0.6 };
  });
}

/** Thickest on the upper lip, thinning towards the cheeks. */
function beardGrowth(x: number, y: number, z: number): number {
  const upperLip = z > 7.6 && y > -6.9 ? 2.4 : 1;
  return upperLip * beard(x, y, z) ** 1.3;
}

/** Full, short beard: dense curved hairs that lie down the cheeks and stand forward off the chin. */
export function beardHair(head: SurfaceMesh): PartGeometry {
  const random = createRandom(37);
  return ribbons(
    scatterRoots(head, beardGrowth, BEARD_COUNT, random).map((root): Strand => {
      const [x, y, z] = root.point;
      const moustache = z > 7.6 && y > -6.9 ? 1 : 0;
      const chin = smoothstep(-8.5, -10.5, y);
      const flow: Vec3 = moustache
        ? [Math.sign(x) * (0.2 + 0.25 * Math.abs(x)), -0.85, 0.12]
        : [x * 0.03, -1, 0.05 + 0.55 * chin];
      const full = lerp(0.35, 1, smoothstep(0.15, 0.85, root.density));
      const reach = (moustache ? 0.62 : lerp(0.55, 0.95, chin)) * full * (0.6 + 0.6 * random());
      return shortHair(root, normalize(flow), reach, moustache ? 0.4 : 0.48, random);
    }),
  );
}

export function eyebrowHair(head: SurfaceMesh): PartGeometry {
  const random = createRandom(53);
  return ribbons(
    scatterRoots(head, eyebrow, BROW_COUNT, random).map((root): Strand => {
      const [x, y] = root.point;
      const flow: Vec3 = [Math.sign(x), (y > 1.75 ? -0.35 : 0.35) + 0.5 * smoothstep(2.2, 1.2, Math.abs(x)), -0.2];
      return shortHair(root, normalize(flow), 0.42 + 0.3 * random(), 0.16, random);
    }),
  );
}

function shortHair(root: Root, flow: Vec3, reach: number, lift: number, random: () => number): Strand {
  const jitter = (amount: number): Vec3 => [(random() - 0.5) * amount, (random() - 0.5) * amount, (random() - 0.5) * amount];
  const start = normalize(add(add(scale(flow, 1 - lift), scale(root.normal, lift)), jitter(0.55)));
  const curl = add(scale(flow, 0.5), jitter(1.1));
  const steps = 5;
  const points: Vec3[] = [];
  let point = subtract(root.point, scale(root.normal, 0.04));
  let heading = start;
  for (let i = 0; i <= steps; i++) {
    points.push(point);
    point = add(point, scale(heading, reach / steps));
    heading = normalize(add(heading, scale(curl, 1.4 / steps)));
    const buried = 0.04 - sculptHead(...point);
    if (buried > 0) point = add(point, scale(root.normal, buried));
  }
  return { points, normal: root.normal, width: 0.009 + 0.006 * random(), shade: random(), exposure: 0.45 + 0.55 * random() };
}

function scalpNormal([x, y, z]: Vec3): Vec3 {
  const e = 0.05;
  const here = sculptScalp(x, y, z);
  return normalize([sculptScalp(x + e, y, z) - here, sculptScalp(x, y + e, z) - here, sculptScalp(x, y, z + e) - here]);
}

function nearest<T extends { root: Root }>(locks: readonly T[], point: Vec3): T {
  let best = locks[0]!;
  let bestDistance = Infinity;
  for (const lock of locks) {
    const distance = length(subtract(lock.root.point, point));
    if (distance < bestDistance) [best, bestDistance] = [lock, distance];
  }
  return best;
}

/** Evenly spaced points along a path. */
function resample(path: Vec3[], count: number): Vec3[] {
  const distances = [0];
  for (let i = 1; i < path.length; i++) distances.push(distances[i - 1]! + length(subtract(path[i]!, path[i - 1]!)));
  const total = distances.at(-1)!;
  let segment = 0;
  return Array.from({ length: count }, (_, k) => {
    const target = (k / (count - 1)) * total;
    while (segment < path.length - 2 && distances[segment + 1]! < target) segment++;
    const span = distances[segment + 1]! - distances[segment]!;
    return blend(path[segment]!, path[segment + 1]!, span === 0 ? 0 : clamp((target - distances[segment]!) / span, 0, 1));
  });
}

function pathAt(path: readonly Vec3[], t: number): Vec3 {
  const at = t * (path.length - 1);
  const i = Math.min(Math.floor(at), path.length - 2);
  return blend(path[i]!, path[i + 1]!, at - i);
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

function normalize(a: Vec3): Vec3 {
  return scale(a, 1 / (length(a) || 1));
}

function blend(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
