import { createRandom, noise3 } from '../../geometry/noise';
import { clamp, smoothstep, type Vec3 } from '../../geometry/sdf';
import type { SurfaceMesh } from '../../geometry/surface-nets';
import { add, blend, dot, length, normalize, scale, subtract } from '../../geometry/vec';
import { onEar, scalpHair } from '../head/regions';
import { sculptScalp } from '../head/sculpt';
import type { PartGeometry } from '../skinned-part';
import { TIE } from './bun';
import { scatterRoots, type Root } from './roots';
import { ribbons, type Strand } from './strands';

const SWEPT_COUNT = 27000;
const LOCK_COUNT = 700;
const SWEPT_POINTS = 16;
const LOOSE_COUNT = 170;

/** Hair combed straight back from the hairline over the skull and into the tie. */
export function sweptBackHair(head: SurfaceMesh): PartGeometry {
  const random = createRandom(11);
  const locks = scatterRoots(head, scalpHair, LOCK_COUNT, random).map((root) => ({
    root,
    path: combBack(root, 0.4 + 1.1 * random(), random),
    shade: 0.2 + 0.6 * random(),
  }));
  const strands = scatterRoots(head, scalpHair, SWEPT_COUNT, random).map((root): Strand => {
    const depth = random();
    const own = combBack(root, 0.12 + 1.0 * depth * crownVolume(root.point), random);
    const lock = nearest(locks, root.point);
    const spread = 0.28;
    const offset: Vec3 = [(random() - 0.5) * spread, (random() - 0.5) * spread, (random() - 0.5) * spread];
    const gather = 0.45 + 0.45 * random();
    return {
      points: own.map((point, i) => {
        const pull = gather * smoothstep(0.08, 0.6, i / (own.length - 1));
        return blend(point, add(lock.path[i]!, offset), pull);
      }),
      normal: root.normal,
      width: 0.012 + 0.01 * random(),
      shade: clamp(lock.shade + 0.3 * (random() - 0.5), 0, 1),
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
    const clearance = onEar(Math.abs(moved[0]), moved[1], moved[2]) ? -0.05 : height;
    point = add(moved, scale(normal, clearance - sculptScalp(...moved)));
  }
  dense.push(TIE);
  return resample(dense, SWEPT_POINTS);
}

/** Flyaways that escaped the tie: arcs above the crown and wisps hanging at the nape and temples. */
function looseHair(head: SurfaceMesh, random: () => number): Strand[] {
  const clearOfEars = (x: number, y: number, z: number) => (Math.abs(x) > 5.5 && y < 4.5 ? 0 : scalpHair(x, y, z));
  return scatterRoots(head, clearOfEars, LOOSE_COUNT, random).map((root): Strand => {
    const path = combBack(root, 1.0 + 1.1 * random(), random);
    const hangs = root.point[1] < 1 && root.point[2] < -4 && random() < 0.6;
    const reach = 0.35 + 0.65 * random();
    const curl = 0.1 + 0.4 * random();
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
      width: 0.006,
      shade: 0.65 + 0.4 * random(),
      exposure: 1,
    };
  });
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
