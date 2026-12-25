import { noise3 } from '../../geometry/noise';
import { lerp, smoothstep, type Sdf, type Vec3 } from '../../geometry/sdf';
import type { Attach, TrimVertex } from './trims';

/** A sleeve or leg pushed up a limb: a few soft folds of it, gathered round the limb, that lie over the garment's own cloth up to its edge. */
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
const [APART, HIGH] = [0.0185, 0.0068];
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
  // They wander as they go round, or they would lie on him like rings.
  const turn = (up * reach) / APART + 0.75 * noise3(x * 15, y * 15, z * 15);
  const fold = Math.floor(turn);
  const share = turn - fold;
  // Each leans over the next one down, with a round back and a round valley beneath it.
  const ridge = share < 0.42 ? smoothstep(0, 0.42, share) : smoothstep(1, 0.42, share);
  // And each runs out into the cloth somewhere of its own.
  const stands = lerp(0.2, 1, smoothstep(-0.35, 0.3, noise3(x * 17 + fold * 7.3, y * 17, z * 17)));
  const there = smoothstep(1, 0.45, up);
  // The edge itself curls in to the limb.
  const curl = smoothstep(0, 0.14, up);
  return {
    height: there * (THIN + HIGH * full * stands * ridge * curl) - 0.004 * (1 - curl) - 0.001 * (1 - there),
    inside: 0.16 * there * (1 - ridge) * curl,
  };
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
