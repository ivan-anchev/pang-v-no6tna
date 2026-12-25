import { clamp, smoothstep, type Sdf, type Vec3 } from '../../geometry/sdf';
import type { Share } from '../../geometry/topology';
import type { Fabric } from './cloth-links';
import type { GarmentPattern } from './pattern';
import { pushUp } from './pushed-up';

/** What lies on top of a garment: pocket edges, a sleeve pushed up into folds, the folds of cloth beside a zip, and the zip's teeth. */
export interface Trims {
  vertices: TrimVertex[];
  /** Triangles between the vertices above. */
  cloth: number[];
  metal: number[];
}

export interface TrimVertex {
  /** Where it was sewn on, on the flat garment. */
  at: Vec3;
  /** The place on the cloth it stands on, as a blend of the surface's vertices, and the nearest of them. */
  on: Share[];
  nearest: number;
  /** How far it stands out from the cloth, in metres. */
  height: number;
  /** 1 down in the dark of an opening. */
  inside: number;
}

/** A strip sewn along a line on one side of the garment and, mirrored, on the other. */
export interface Strip {
  /** Where the line runs on the left half of the front, from 0 to 1. */
  line: (t: number) => readonly [x: number, y: number];
  steps: number;
  /** Its cross-section: how far to the side, away from the middle of him, and how high, in metres. */
  profile: readonly (readonly [aside: number, height: number])[];
  inside?: number;
}

/** The two rows of teeth of a closed zip, straight down the middle of the front. */
export interface Teeth {
  from: number;
  to: number;
}

/** A pocket cut on a slant: a raised welt, the slit beside it, and the cloth the slit was cut in. */
export function slitPocket(line: Strip['line'], steps: number): Strip[] {
  return [
    { line, steps, profile: [[-0.0078, -0.0006], [-0.0072, 0.0022], [-0.0055, 0.0034], [-0.002, 0.0039], [0.0015, 0.0038], [0.0035, 0.0028], [0.004, -0.0004]] },
    { line, steps, profile: [[0.0034, 0.0005], [0.0082, 0.0005]], inside: 1 },
    { line, steps, profile: [[0.0074, -0.0004], [0.0079, 0.0014], [0.0095, 0.0022], [0.012, 0.0017], [0.0145, -0.0004]] },
  ];
}

export function buildTrims({ shape, strips, teeth, pushedUp }: Pick<GarmentPattern, 'shape' | 'strips' | 'teeth' | 'pushedUp'>, surface: Fabric): Trims {
  const trims: Trims = { vertices: [], cloth: [], metal: [] };
  const attach = createAttach(surface);
  for (const strip of strips) for (const side of [1, -1] as const) sewStrip(trims, strip, side, shape, attach);
  if (teeth) setTeeth(trims, teeth, shape, attach);
  if (pushedUp) {
    const { vertices, triangles } = pushUp(pushedUp, shape, attach);
    trims.cloth.push(...triangles.map((corner) => trims.vertices.length + corner));
    trims.vertices.push(...vertices);
  }
  return trims;
}

/** Finds the place on the cloth nearest to a point. */
export type Attach = (at: Vec3) => Pick<TrimVertex, 'on' | 'nearest'>;

function sewStrip(trims: Trims, { line, steps, profile, inside = 0 }: Strip, side: 1 | -1, shape: Sdf, attach: Attach): void {
  const start = trims.vertices.length;
  // Going up his right side, away from the middle is to the other hand.
  const section = side === 1 ? profile : profile.map(([aside, height]) => [-aside, height] as const).reverse();
  const place = (t: number) => {
    const [x, y] = line(t);
    return onFront(shape, x * side, y);
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const middle = place(t);
    const along = unit(minus(place(Math.min(1, t + 0.01)), place(Math.max(0, t - 0.01))));
    const aside = cross(outwards(shape, middle), along);
    // It is sewn down at both ends.
    const raised = smoothstep(0, 1.6, Math.min(i, steps - i));
    for (const [across, height] of section) {
      const at = along3((axis) => middle[axis] + aside[axis] * across);
      trims.vertices.push({ at, ...attach(at), height: height * raised, inside });
    }
  }
  const width = section.length;
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < width - 1; j++) {
      const at = start + i * width + j;
      trims.cloth.push(at, at + width, at + 1, at + 1, at + width, at + width + 1);
    }
}

const TOOTH = { apart: 0.0027, half: [0.0019, 0.0008], centre: 0.0011, height: 0.0024 } as const;

function setTeeth(trims: Trims, { from, to }: Teeth, shape: Sdf, attach: Attach): void {
  for (let i = 0, y = from; y < to; i++, y += TOOTH.apart / 2) {
    const x = (i % 2 === 0 ? 1 : -1) * TOOTH.centre;
    const start = trims.vertices.length;
    for (const height of [0, TOOTH.height])
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const narrowed = height > 0 ? 0.8 : 1;
        const at = onFront(shape, x + cx * TOOTH.half[0] * narrowed, y + cy * TOOTH.half[1] * narrowed);
        trims.vertices.push({ at, ...attach(at), height, inside: 0 });
      }
    const [a, b, c, d, e, f, g, h] = [0, 1, 2, 3, 4, 5, 6, 7].map((corner) => start + corner) as [number, number, number, number, number, number, number, number];
    trims.metal.push(e, f, g, e, g, h, a, b, f, a, f, e, b, c, g, b, g, f, c, d, h, c, h, g, d, a, e, d, e, h);
  }
}

/** Finds the place on a surface nearest to a point, among the triangles round the vertex nearest to it. */
function createAttach({ positions, indices }: Fabric): Attach {
  const around = new Map<number, number[]>();
  indices.forEach((v, i) => around.set(v, [...(around.get(v) ?? []), Math.floor(i / 3) * 3]));
  const point = (v: number): Vec3 => [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
  return (at) => {
    let nearest = 0;
    let least = Infinity;
    for (let v = 0; v < positions.length / 3; v++) {
      const apart = (positions[v * 3]! - at[0]) ** 2 + (positions[v * 3 + 1]! - at[1]) ** 2 + (positions[v * 3 + 2]! - at[2]) ** 2;
      if (apart < least) [least, nearest] = [apart, v];
    }
    const candidates = around.get(nearest)!.map((t) => {
      const corners = [indices[t]!, indices[t + 1]!, indices[t + 2]!] as const;
      const shares = within(at, point(corners[0]), point(corners[1]), point(corners[2]));
      const placed = along3((axis) => corners.reduce((sum, corner, c) => sum + point(corner)[axis] * shares[c]!, 0));
      return { on: corners.map((corner, c): Share => [corner, shares[c]!]), apart: Math.hypot(...minus(placed, at)) };
    });
    const { on } = candidates.reduce((best, next) => (next.apart < best.apart ? next : best));
    return { on, nearest };
  };
}

/** The shares of a triangle's corners in the point of it nearest to `at`, or near enough for one just off its edge. */
function within(at: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const [ab, ac, ap] = [minus(b, a), minus(c, a), minus(at, a)];
  const [d00, d01, d11, d20, d21] = [dot(ab, ab), dot(ab, ac), dot(ac, ac), dot(ap, ab), dot(ap, ac)];
  const area = d00 * d11 - d01 * d01;
  const v = clamp((d11 * d20 - d01 * d21) / area, 0, 1);
  const w = clamp((d00 * d21 - d01 * d20) / area, 0, 1 - v);
  return [1 - v - w, v, w];
}

/** The point on the front of a garment straight ahead of (x, y). */
export function onFront(shape: Sdf, x: number, y: number): Vec3 {
  let [inside, outside] = [0, 0.32];
  for (let i = 0; i < 26; i++) {
    const middle = (inside + outside) / 2;
    if (shape(x, y, middle) < 0) inside = middle;
    else outside = middle;
  }
  return [x, y, outside];
}

function outwards(shape: Sdf, [x, y, z]: Vec3): Vec3 {
  const e = 1e-4;
  return unit([shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)]);
}

const along3 = (of: (axis: 0 | 1 | 2) => number): Vec3 => [of(0), of(1), of(2)];
const minus = (a: Vec3, b: Vec3): Vec3 => along3((axis) => a[axis] - b[axis]);
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function unit(v: Vec3): Vec3 {
  const size = Math.hypot(...v);
  return along3((axis) => v[axis] / size);
}
