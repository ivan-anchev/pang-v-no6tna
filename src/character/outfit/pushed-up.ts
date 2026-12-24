import { noise3 } from '../../geometry/noise';
import { smoothstep, type Sdf, type Vec3 } from '../../geometry/sdf';
import type { Attach, TrimVertex } from './trims';

/** A sleeve or leg pushed up a limb: thin folds of it, stacked round the limb, that lie over the garment's own cloth up to its edge. */
export interface PushedUp {
  /** A point in the middle of the limb, the way down it, and which way is on top of it, on the garment as it was cut. */
  middle: Vec3;
  down: Vec3;
  top: Vec3;
  /** How far down from the middle the edge is, and how far up from there the folds go, in metres. `onTop` is 1 on top of the limb and -1 under it. */
  edge: (onTop: number) => number;
  reach: (onTop: number) => number;
}

const STEPS = { round: 96, up: 26 };
/** How far apart the folds are and how high each stands over the cloth beneath, in metres. */
const [APART, HIGH] = [0.0095, 0.0042];
/** The least they stand off it, which the cloth's own edge hides under. */
const THIN = 0.0012;
/** Further from the middle than any limb is thick, in metres. */
const [INNERMOST, OUTERMOST] = [0.04, 0.11];

/** The folds as a sheet of vertices attached to the cloth, and the triangles between them, counted from 0. */
export function pushUp({ middle, down, top, edge, reach }: PushedUp, shape: Sdf, attach: Attach): { vertices: TrimVertex[]; triangles: number[] } {
  const sideways = cross(down, top).map((value) => -value) as unknown as Vec3;
  const onCloth = (angle: number, along: number): Vec3 => {
    const out = blend(top, Math.cos(angle), sideways, Math.sin(angle));
    const axis = blend(middle, 1, down, along);
    return blend(axis, 1, out, surfaceFrom(shape, axis, out));
  };
  const vertices: TrimVertex[] = [];
  for (let i = 0; i < STEPS.round; i++)
    for (let j = 0; j <= STEPS.up; j++) {
      const angle = (2 * Math.PI * i) / STEPS.round;
      const onTop = Math.cos(angle);
      const up = j / STEPS.up;
      const at = onCloth(angle, edge(onTop) - up * reach(onTop));
      vertices.push({ at, ...attach(at), ...foldAt(at, up, reach(onTop), smoothstep(-1.1, 0.1, onTop)) });
    }
  const row = STEPS.up + 1;
  const triangles: number[] = [];
  for (let i = 0; i < STEPS.round; i++)
    for (let j = 0; j < STEPS.up; j++) {
      const [here, next] = [i * row + j, ((i + 1) % STEPS.round) * row + j];
      triangles.push(here, next, here + 1, here + 1, next, next + 1);
    }
  return { vertices, triangles };
}

/** How high the folds stand at a place, `up` from 0 at the edge to 1 where they start and `full` from 0 to 1, and how dark it is between two of them. */
function foldAt([x, y, z]: Vec3, up: number, reach: number, full: number): { height: number; inside: number } {
  const wander = 0.9 * noise3(x * 24, y * 24, z * 24) + 0.35 * noise3(x * 60 + 5, y * 60, z * 60);
  // Each fold leans over the next one down, so it falls off steeply on that side.
  const turn = (up * reach) / APART + wander;
  const share = turn - Math.floor(turn);
  const ridge = share < 0.3 ? smoothstep(0, 0.3, share) : smoothstep(1, 0.3, share);
  const there = smoothstep(1, 0.7, up);
  // The edge itself curls in to the limb.
  const curl = smoothstep(0, 0.09, up);
  return { height: there * (THIN + HIGH * full * (0.75 + 0.5 * noise3(x * 31 + 3, y * 31, z * 31)) * ridge * curl) - 0.004 * (1 - curl) - 0.001 * (1 - there), inside: 0.3 * there * (1 - ridge) * curl };
}

/** How far it is from the middle of a limb out to the cloth round it. */
function surfaceFrom(shape: Sdf, from: Vec3, out: Vec3): number {
  let [inside, outside] = [INNERMOST, OUTERMOST];
  for (let i = 0; i < 20; i++) {
    const half = (inside + outside) / 2;
    if (shape(...blend(from, 1, out, half)) < 0) inside = half;
    else outside = half;
  }
  return outside;
}

const blend = (a: Vec3, s: number, b: Vec3, t: number): Vec3 => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
