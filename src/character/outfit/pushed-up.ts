import { noise3 } from '../../geometry/noise';
import { lerp, smoothstep, type Sdf, type Vec3 } from '../../geometry/sdf';
import type { Attach, TrimVertex } from './trims';

/** A sleeve or leg pushed up a limb: folds of it, stacked round the limb, that lie over the garment's own cloth up to its edge. */
export interface PushedUp {
  /** A point in the middle of the limb, the way down it, and which way is on top of it, on the garment as it was cut. */
  middle: Vec3;
  down: Vec3;
  top: Vec3;
  /** How far down from the middle the edge is, and how far up from there the folds go, in metres. `onTop` is 1 on top of the limb and -1 under it. */
  edge: (onTop: number) => number;
  reach: (onTop: number) => number;
  folds: readonly Fold[];
}

/** One fold: it rises out of the cloth at one end, runs round the limb on a slant and dies out at the other. */
export interface Fold {
  from: FoldEnd;
  to: FoldEnd;
  /** How far it stands out of the cloth where it is fullest, and how far up the limb it takes to come back down to it, in metres. */
  high: number;
  broad: number;
}

/** `round` is the angle from the top of the limb, forwards above 0. `up` is how far up from the edge, in metres. */
interface FoldEnd {
  round: number;
  up: number;
}

const STEPS = { round: 144, up: 36 };
/** The least the folds stand off the cloth beneath, which its own edge hides under, and how far they go into it where they start, in metres. */
const [THIN, SUNK] = [0.0025, 0.0025];
/** A fold leans over towards the edge: on that side it falls off within this share of its breadth. */
const STEEP = 0.6;
/** How far a fold strays from a straight line, in metres. */
const WANDERS = 0.005;
/** Closer to the middle and further from it than the cloth round any limb is, in metres. */
const [INNERMOST, OUTERMOST] = [0.04, 0.11];

/** The folds as a sheet of vertices attached to the cloth, and the triangles between them, counted from 0. */
export function pushUp({ middle, down, top, edge, reach, folds }: PushedUp, shape: Sdf, attach: Attach): { vertices: TrimVertex[]; triangles: number[] } {
  const sideways = cross(down, top).map((value) => -value) as unknown as Vec3;
  const onCloth = (angle: number, along: number): Vec3 => {
    const out = blend(top, Math.cos(angle), sideways, Math.sin(angle));
    const axis = blend(middle, 1, down, along);
    return blend(axis, 1, out, surfaceFrom(shape, axis, out));
  };
  const vertices: TrimVertex[] = [];
  for (let i = 0; i < STEPS.round; i++)
    for (let j = 0; j <= STEPS.up; j++) {
      const angle = (2 * Math.PI * i) / STEPS.round - Math.PI;
      const onTop = Math.cos(angle);
      const up = j / STEPS.up;
      const at = onCloth(angle, edge(onTop) - up * reach(onTop));
      vertices.push({ at, ...attach(at), ...standsOut(folds, at, angle, up * reach(onTop), up) });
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

/** How high the cloth stands at a place `along` metres up from the edge, `share` of the way to where the folds start, and how dark it is there under a fold. */
function standsOut(folds: readonly Fold[], at: Vec3, angle: number, along: number, share: number): { height: number; inside: number } {
  const shapes = folds.map((fold) => shapeOf(fold, at, angle, along));
  const there = smoothstep(1, 0.86, share);
  // The edge itself curls in to the limb.
  const curl = smoothstep(0, 0.025, share);
  const height = THIN + Math.max(...shapes.map(({ high }) => high)) * curl;
  return { height: lerp(-SUNK, height, there) - (THIN + SUNK) * (1 - curl), inside: there * curl * Math.max(...shapes.map(({ under }) => under)) };
}

/** What one fold does at a place: how high it stands there, and how much it hides it from the light. */
function shapeOf({ from, to, high, broad }: Fold, [x, y, z]: Vec3, angle: number, along: number): { high: number; under: number } {
  const share = (angle - from.round) / (to.round - from.round);
  if (share <= 0 || share >= 1) return { high: 0, under: 0 };
  const full = Math.sin(Math.PI * share) ** 0.7 * (0.9 + 0.4 * noise3(x * 31 + 3, y * 31, z * 31));
  const past = along - lerp(from.up, to.up, share) - WANDERS * noise3(x * 24 + from.up * 900, y * 24, z * 24);
  const steep = broad * STEEP;
  const rise = past < 0 ? smoothstep(-steep, 0, past) : smoothstep(broad, 0, past);
  return { high: high * full * rise, under: 0.5 * full * smoothstep(-steep * 2.4, -steep, past) * smoothstep(-steep * 0.3, -steep, past) };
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
