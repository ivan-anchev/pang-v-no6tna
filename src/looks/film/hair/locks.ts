import { BufferAttribute, BufferGeometry } from 'three';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { add, blend, cross, dot, normalize, scale, sub } from '../../../geometry/vec';
import { createRandom } from '../../../geometry/noise';

/** Hairs that locks are modelled along, each as many points as `steps`, in head space. Any number of them from the start is an even sample. */
export interface Hairs {
  readonly count: number;
  readonly steps: number;
  at: (hair: number, step: number) => Vec3;
  /** Which way is out of his skin there. */
  outwards: (hair: number, step: number) => Vec3;
  /** Linear. */
  colour: (hair: number) => Vec3;
  /** How far each way his face can move carries it. Left out where it grows on nothing that moves. */
  moves?: (hair: number) => readonly Vec3[];
}

/** One size of the locks that hair is modelled in. All lengths are in centimetres. */
export interface LockSize {
  /** How far apart they grow at least. Where his own hair is thinner than that, so are they. */
  apart: number;
  width: number;
  thickness: number;
  /** How far they stand off his own hair. */
  lift: number;
  /** How much of a hair's length they have, from its root: more than 1 goes on past its tip. */
  long: number;
}

export interface Cutting {
  sizes: readonly LockSize[];
  /** Points along a lock. */
  rows: number;
  /** How far every lock's colour is from its own towards that of all of them, from 0 to 1. */
  even: number;
  /** Says where they grow. */
  where?: (root: Vec3) => boolean;
  /** Hairs that anywhere stand off where they grow further than that are left out, in centimetres. */
  astray?: number;
  /** Hairs that reach further than that from their roots are left out, in centimetres. */
  longest?: number;
}

/** Points across a lock, which is a low arch that lies on what is under it. */
const COLUMNS = 5;

/**
 * Models hair as tapering locks, each along one of his own hairs: they grow where his does, run where his does and have its colour.
 * Says of every point in `aLock` which lock it is on and how far across, how far along in centimetres, and how high on its back.
 */
export function modelLocks(hairs: Hairs, { sizes, rows, even, where = () => true, astray = Infinity, longest = Infinity }: Cutting): BufferGeometry {
  const kept = (hair: number) => {
    const root = hairs.at(hair, 0);
    if (!where(root) || Math.hypot(...sub(hairs.at(hair, hairs.steps - 1), root)) > longest) return false;
    const out = hairs.outwards(hair, 0);
    for (let step = 1; step < hairs.steps; step++) if (dot(sub(hairs.at(hair, step), root), out) > astray) return false;
    return true;
  };
  const locks = sizes.flatMap((size, i) => pickApart(hairs, size.apart, i, kept).map((hair) => ({ hair, size })));
  const usual = scale(locks.reduce<Vec3>((sum, { hair }) => add(sum, hairs.colour(hair)), [0, 0, 0]), 1 / Math.max(1, locks.length));
  const count = locks.length * rows * COLUMNS;
  const attributes = {
    position: new BufferAttribute(new Float32Array(count * 3), 3), tangent: new BufferAttribute(new Float32Array(count * 4), 4),
    aLock: new BufferAttribute(new Float32Array(count * 3), 3), aTint: new BufferAttribute(new Float32Array(count * 3), 3),
    aShare: new BufferAttribute(new Float32Array(count), 1),
  };
  const moved: Float32Array[] = [];
  const random = createRandom(23);
  const indices = new Uint32Array(locks.length * (rows - 1) * (COLUMNS - 1) * 6);
  let [point, corner] = [0, 0];
  locks.forEach(({ hair, size }, number) => {
    const line = drawLine(hairs, hair, rows, size);
    const [wide, tint] = [size.width * lerp(0.75, 1.25, random()), blend(hairs.colour(hair), usual, even)];
    const moving = hairs.moves?.(hair);
    for (let row = 0; row < rows; row++) {
      const { at, way, out, along } = line[row]!;
      const share = row / (rows - 1);
      const side = cross(way, out);
      const full = lerp(0.3, 1, smoothstep(0, 0.25, share)) * Math.sqrt(clamp(1 - share ** 2.4, 0, 1)) + 0.04;
      for (let column = 0; column < COLUMNS; column++) {
        const across = (2 * column) / (COLUMNS - 1) - 1;
        const back = 1 - across * across;
        const place = add(at, add(scale(side, (across * wide * full) / 2), scale(out, size.lift * smoothstep(0, 0.3, share) + (back - 0.35) * size.thickness * full)));
        attributes.position.setXYZ(point, ...place);
        attributes.tangent.setXYZW(point, ...way, 1);
        attributes.aLock.setXYZ(point, number + (across + 1) / 2, along, back);
        attributes.aTint.setXYZ(point, ...tint);
        attributes.aShare.setX(point, share);
        moving?.forEach((move, i) => (moved[i] ??= new Float32Array(count * 3)).set(move, point * 3));
        if (row > 0 && column > 0) {
          const [here, before] = [point, point - COLUMNS];
          indices.set([before - 1, before, here - 1, before, here, here - 1], corner);
          corner += 6;
        }
        point++;
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
  geometry.computeVertexNormals();
  geometry.morphTargetsRelative = true;
  if (hairs.moves) geometry.morphAttributes['position'] = moved.map((move) => new BufferAttribute(move, 3));
  return geometry;
}

interface LinePoint {
  at: Vec3;
  /** Along the hair, and out of what it grows on: square to each other. */
  way: Vec3;
  out: Vec3;
  /** Centimetres from the root. */
  along: number;
}

function drawLine(hairs: Hairs, hair: number, rows: number, { long }: LockSize): LinePoint[] {
  const points = Array.from({ length: rows }, (_, row) => pointAlong(hairs, hair, (row / (rows - 1)) * long));
  let along = 0;
  return points.map(({ at, out }, row) => {
    const [before, after] = [points[Math.max(row - 1, 0)]!.at, points[Math.min(row + 1, rows - 1)]!.at];
    const way = normalize(sub(after, before));
    if (row > 0) along += Math.hypot(...sub(at, before));
    return { at, way, out: normalize(sub(out, scale(way, dot(out, way)))), along };
  });
}

/** That share of the way along a hair, on past its tip where it is more than 1. */
function pointAlong(hairs: Hairs, hair: number, share: number): { at: Vec3; out: Vec3 } {
  const last = hairs.steps - 1;
  const step = Math.min(Math.floor(share * last), last - 1);
  const beyond = share * last - step;
  const [from, to] = [hairs.at(hair, step), hairs.at(hair, step + 1)];
  return { at: add(from, scale(sub(to, from), beyond)), out: hairs.outwards(hair, step) };
}

/** Hairs whose roots are at least so far `apart`, starting from a different one each `round`. */
function pickApart(hairs: Hairs, apart: number, round: number, kept: (hair: number) => boolean): number[] {
  const boxes = new Map<number, Vec3[]>();
  const keyOf = (x: number, y: number, z: number) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
  const picked: number[] = [];
  for (let i = 0; i < hairs.count; i++) {
    const hair = (i + round * 997) % hairs.count;
    if (!kept(hair)) continue;
    const root = hairs.at(hair, 0);
    const [x, y, z] = [Math.floor(root[0] / apart), Math.floor(root[1] / apart), Math.floor(root[2] / apart)];
    let free = true;
    for (let dx = -1; free && dx <= 1; dx++) for (let dy = -1; free && dy <= 1; dy++) for (let dz = -1; free && dz <= 1; dz++)
      free = !boxes.get(keyOf(x + dx, y + dy, z + dz))?.some((other) => Math.hypot(...sub(root, other)) < apart);
    if (!free) continue;
    const key = keyOf(x, y, z);
    boxes.set(key, [...(boxes.get(key) ?? []), root]);
    picked.push(hair);
  }
  return picked;
}
