import { BufferAttribute, BufferGeometry } from 'three';
import { clamp, lerp, smoothstep, type Vec3 } from '../../../geometry/sdf';
import { add, blend, cross, dot, length, normalize, scale, sub } from '../../../geometry/vec';
import { createRandom } from '../../../geometry/noise';
import { vertexNormals } from '../../../geometry/topology';

/** Hairs that locks are modelled along, each as many points as `steps`, in head space. Any number of them from the start is an even sample. */
export interface Hairs {
  readonly count: number;
  readonly steps: number;
  at: (hair: number, step: number) => Vec3;
  /** Which way is out of his skin there. */
  outwards: (hair: number, step: number) => Vec3;
  /** Linear. */
  colour: (hair: number) => Vec3;
  /** Where a place in the hair is once it is combed flat. Left out where it stays as it grew. */
  flattened?: (at: Vec3) => Vec3;
  /** The colour of the skin it grows from. Left out where it grows from none. */
  under?: (hair: number) => Vec3;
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
  /** How much of the light it takes as the mass of hair it lies in does, not as a lock by itself, from 0 to 1. */
  soft: number;
  /** How much it has of the colour of the skin where it leaves that, from 0 to 1, and how far from its root it has lost most of that, in centimetres. */
  fade?: number;
  faded?: number;
  /** How thickly locks grow at a root, from 0 to 1. */
  cover?: (root: Vec3) => number;
  /** How many of the locks at a root are grey, from 0 to 1. */
  grey?: (root: Vec3) => number;
  /** How far it stands off further than his own hair there, in centimetres. */
  fuller?: (at: Vec3) => number;
  /** How light a lock is at a place on it, as a share of its own colour, by that place and the one near its tip. Hairs that are drawn together end up in the order they lie in, so the second tells strands of them apart. */
  tone?: (at: Vec3, nearTip: Vec3) => number;
  /** How differently light two locks beside each other are: that much more or less than their own colour at the most. */
  mixed?: number;
  /** How far a lock sways to either side on its way, in centimetres. */
  sway?: number;
  /** Hairs that anywhere stand off where they grow further than that are left out, in centimetres. */
  astray?: number;
  /** Hairs that reach further than that from their roots are left out, in centimetres. */
  longest?: number;
}

const GREY: Vec3 = [0.25, 0.235, 0.22];
/** The share of the way along a hair that is near its tip. */
const NEAR_TIP = 0.8;
/** A lock sways once to and fro in about that many centimetres. */
const SWAY = 6;

/** Points across a lock, which is a low arch that lies on what is under it. A fine one needs fewer. */
const columnsOf = ({ width }: LockSize) => (width < 0.12 ? 3 : 5);

/**
 * Models hair as tapering locks, each along one of his own hairs: they grow where his does, run where his does and have its colour.
 * Says of every point in `aLock` which lock it is on and how far across, how far along in centimetres, and how high on its back.
 */
export function modelLocks(hairs: Hairs, cutting: Cutting): BufferGeometry {
  const { sizes, rows, even, fade = 0, faded = 0.5, tone = () => 1, mixed = 0, grey = () => 0, fuller = () => 0, sway = 0, soft } = cutting;
  const roots = rootsOf(hairs, cutting);
  const locks = sizes.flatMap((size, i) => pickApart(roots, size.apart, i, (hair) => keepsClose(hairs, hair, cutting)).map((hair) => ({ hair, size, columns: columnsOf(size) })));
  const usual = scale(locks.reduce<Vec3>((sum, { hair }) => add(sum, hairs.colour(hair)), [0, 0, 0]), 1 / Math.max(1, locks.length));
  const count = locks.reduce((sum, { columns }) => sum + rows * columns, 0);
  const [positions, tangents, onLock] = [new Float32Array(count * 3), new Float32Array(count * 4), new Float32Array(count * 3)];
  const [tints, shares, outwards] = [new Float32Array(count * 3), new Float32Array(count), new Float32Array(count * 3)];
  const moved: Float32Array[] = [];
  const random = createRandom(23);
  const indices = new Uint32Array(locks.reduce((sum, { columns }) => sum + (rows - 1) * (columns - 1) * 6, 0));
  let [point, corner] = [0, 0];
  locks.forEach(({ hair, size, columns }, number) => {
    const line = drawLine(hairs, hair, rows, size);
    const [wide, lift, phase] = [size.width * lerp(0.75, 1.25, random()), size.lift * lerp(0.4, 1.6, random()), random() * Math.PI * 2];
    const [lighter, fades] = [1 + mixed * (2 * random() - 1), faded * lerp(0.5, 1.8, random() ** 2)];
    const own = random() < grey(line[0]!.at) ? GREY : blend(hairs.colour(hair), usual, even);
    const nearTip = line[Math.round((rows - 1) * NEAR_TIP)]!.at;
    const [under, moving] = [hairs.under?.(hair) ?? own, hairs.moves?.(hair)];
    for (let row = 0; row < rows; row++) {
      const { at, way, out, along } = line[row]!;
      const share = row / (rows - 1);
      const side = cross(way, out);
      const full = lerp(0.08, 1, smoothstep(0, 0.25, share)) * Math.sqrt(clamp(1 - share ** 2.4, 0, 1)) + 0.04;
      const tint = blend(scale(own, lighter * tone(at, nearTip)), under, fade * Math.exp(-along / fades));
      const swayed = sway * smoothstep(0, SWAY, along) * Math.sin(phase + (along / SWAY) * Math.PI * 2);
      const off = lift * smoothstep(0, 0.3, share) + fuller(at) * smoothstep(0, 1.5, along);
      for (let column = 0; column < columns; column++) {
        const across = (2 * column) / (columns - 1) - 1;
        const back = 1 - across * across;
        const [aside, up] = [(across * wide * full) / 2 + swayed, off + (back - 0.35) * size.thickness * full];
        for (let axis = 0; axis < 3; axis++) {
          const i = point * 3 + axis;
          positions[i] = at[axis]! + side[axis]! * aside + out[axis]! * up;
          tangents[point * 4 + axis] = way[axis]!;
          tints[i] = tint[axis]!;
          outwards[i] = out[axis]!;
        }
        tangents[point * 4 + 3] = 1;
        onLock[point * 3] = number + (across + 1) / 2;
        onLock[point * 3 + 1] = along;
        onLock[point * 3 + 2] = back;
        shares[point] = share;
        moving?.forEach((move, i) => (moved[i] ??= new Float32Array(count * 3)).set(move, point * 3));
        if (row > 0 && column > 0) {
          const [here, before] = [point, point - columns];
          for (const each of [before - 1, before, here - 1, before, here, here - 1]) indices[corner++] = each;
        }
        point++;
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(softened(vertexNormals(positions, indices), outwards, soft), 3));
  geometry.setAttribute('tangent', new BufferAttribute(tangents, 4));
  geometry.setAttribute('aLock', new BufferAttribute(onLock, 3));
  geometry.setAttribute('aTint', new BufferAttribute(tints, 3));
  geometry.setAttribute('aShare', new BufferAttribute(shares, 1));
  geometry.morphTargetsRelative = true;
  if (hairs.moves) geometry.morphAttributes['position'] = moved.map((move) => new BufferAttribute(move, 3));
  return geometry;
}

/** Where every hair grows that may have a lock there, and nothing for the others. */
function rootsOf(hairs: Hairs, { cover = () => 1 }: Cutting): (Vec3 | null)[] {
  const random = createRandom(5);
  return Array.from({ length: hairs.count }, (_, hair) => {
    const [luck, root] = [random(), hairs.at(hair, 0)];
    return luck < cover(root) ? root : null;
  });
}

/** Whether a hair goes no further from its root, and from the skin it grows on, than it may. */
function keepsClose(hairs: Hairs, hair: number, { astray = Infinity, longest = Infinity }: Cutting): boolean {
  const [root, out] = [hairs.at(hair, 0), hairs.outwards(hair, 0)];
  if (length(sub(hairs.at(hair, hairs.steps - 1), root)) > longest) return false;
  for (let step = 1; step < hairs.steps; step++) if (dot(sub(hairs.at(hair, step), root), out) > astray) return false;
  return true;
}

/** `normals` with each turned a `share` of the way `outwards`. */
function softened(normals: Float32Array, outwards: Float32Array, share: number): Float32Array {
  const soft = new Float32Array(normals.length);
  for (let i = 0; i < soft.length; i += 3) {
    const x = lerp(normals[i]!, outwards[i]!, share), y = lerp(normals[i + 1]!, outwards[i + 1]!, share), z = lerp(normals[i + 2]!, outwards[i + 2]!, share);
    const long = Math.sqrt(x * x + y * y + z * z) || 1;
    soft[i] = x / long;
    soft[i + 1] = y / long;
    soft[i + 2] = z / long;
  }
  return soft;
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
  const { flattened = (at: Vec3) => at } = hairs;
  const points = Array.from({ length: rows }, (_, row) => {
    const { at, out } = pointAlong(hairs, hair, (row / (rows - 1)) * long);
    return { at: flattened(at), out };
  });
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

/** Hairs that are `fit` for it and whose `roots` are at least so far `apart`, starting from a different one each `round`. */
function pickApart(roots: readonly (Vec3 | null)[], apart: number, round: number, fit: (hair: number) => boolean): number[] {
  const boxes = new Map<number, Vec3[]>();
  const isTaken = ([x, y, z]: Vec3, box: number): boolean => {
    for (const other of boxes.get(box) ?? NONE) if ((x - other[0]) ** 2 + (y - other[1]) ** 2 + (z - other[2]) ** 2 < apart * apart) return true;
    return false;
  };
  const picked: number[] = [];
  for (let i = 0; i < roots.length; i++) {
    const hair = (i + round * 997) % roots.length;
    const root = roots[hair];
    if (!root) continue;
    const box = (Math.floor(root[0] / apart) * 1024 + Math.floor(root[1] / apart)) * 1024 + Math.floor(root[2] / apart);
    if (AROUND.some((step) => isTaken(root, box + step)) || !fit(hair)) continue;
    const here = boxes.get(box);
    if (here) here.push(root);
    else boxes.set(box, [root]);
    picked.push(hair);
  }
  return picked;
}

const NONE: readonly Vec3[] = [];
/** How far a box and those round it are apart in number, the nearest first: that is where another lock usually is. */
const AROUND = [0, -1, 1].flatMap((x) => [0, -1, 1].flatMap((y) => [0, -1, 1].map((z) => (x * 1024 + y) * 1024 + z)));
