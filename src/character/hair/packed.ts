import { ACTING_MOVES, type ActingMove, type LikenessMove } from '../head/face-moves';

/**
 * Hair as the graphics card reads it: thousands of hairs, each a polyline, in a few bytes a point. The hairs lie
 * in random order, so any number of them from the start is an even sample of the whole.
 */
export interface PackedStrands {
  strandCount: number;
  pointsPerStrand: number;
  typical: MixedStrands['typical'];
  /** The corner and the size of the box the points are measured in, in centimetres. */
  corner: Vec3;
  size: Vec3;
  /** Two words a point. See `packPoint`. */
  points: Uint32Array;
  /** Two words a hair. See `packStrand`. */
  strands: Uint32Array;
  /** One word a hair: the sides of him it can be seen from, one bit each. See `sidesInSight`. */
  inSight: Uint32Array;
  /** Furthest his face moves a point along any axis, in centimetres. */
  reach: number;
  /** One word a point for each way his face can move this hair. See `packMove`. */
  moves: Partial<Record<LikenessMove, Uint32Array>>;
}

/** How whole hairs go along with his face when he acts, each as far as the skin it grows from. */
export interface SweptStrands {
  /** Furthest a hair goes along any axis, in centimetres. */
  reach: number;
  /** One word for each of `ACTING_MOVES`, hair by hair in the order they are packed. See `packMove`. */
  moves: Uint32Array;
}

/** The same hairs as they were modelled: polylines with `pointsPerStrand` points each. */
export interface LooseStrands {
  pointsPerStrand: number;
  positions: Float32Array;
  /** Out of the skin, to light a hair as part of the mass. */
  normals: Float32Array;
  colours: Float32Array;
  /** Per point, though each hair has only one of each: its width in centimetres, a random shade, and how exposed it is. */
  looks: Float32Array;
  moves: Partial<Record<LikenessMove, Float32Array>>;
}

/** Hairs in random order, as they are packed: any number of them from the start is an even sample. */
export interface MixedStrands extends LooseStrands {
  strandCount: number;
  /** How long and how wide the hair in the middle is, in centimetres. */
  typical: { length: number; width: number };
}

type Vec3 = [number, number, number];

/** Bits an axis of a position gets, and of a morph's move. */
export const POSITION_BITS = 14;
export const MOVE_BITS = 10;
/** Brightness along a hair, against its brightest point. */
export const SHADE_BITS = 6;
/** The largest values a hair's width (centimetres) and exposure can have. */
export const WIDEST = 0.02;
export const MOST_EXPOSED = 1.28;

export function mixedUp({ pointsPerStrand, moves, ...arrays }: LooseStrands, random: () => number): MixedStrands {
  const strandCount = arrays.positions.length / 3 / pointsPerStrand;
  const order = shuffled(strandCount, random);
  const mixed = (array: Float32Array) => {
    const each = pointsPerStrand * 3;
    const result = new Float32Array(array.length);
    order.forEach((from, to) => result.set(array.subarray(from * each, (from + 1) * each), to * each));
    return result;
  };
  return {
    strandCount, pointsPerStrand,
    typical: typicalStrand(arrays, pointsPerStrand),
    positions: mixed(arrays.positions), normals: mixed(arrays.normals), colours: mixed(arrays.colours), looks: mixed(arrays.looks),
    moves: Object.fromEntries(Object.entries(moves).map(([name, array]) => [name, mixed(array)])),
  };
}

/** `inSight` has a word for each hair. */
export function packStrands(loose: MixedStrands, inSight: Uint32Array): PackedStrands {
  const { strandCount, pointsPerStrand, typical, positions } = loose;
  const pointCount = strandCount * pointsPerStrand;
  const { corner, size } = boxRound(positions);
  const reach = Math.max(1e-6, ...Object.values(loose.moves).map((moves) => moves.reduce((most, move) => Math.max(most, Math.abs(move)), 0)));
  const packed: PackedStrands = {
    strandCount, pointsPerStrand, corner, size, reach, inSight, typical,
    points: new Uint32Array(pointCount * 2),
    strands: new Uint32Array(strandCount * 2),
    moves: Object.fromEntries(Object.keys(loose.moves).map((name) => [name, new Uint32Array(pointCount)])),
  };
  for (let strand = 0; strand < strandCount; strand++) {
    const brightest = brightestPoint(loose, strand);
    packed.strands.set(packStrand(loose, brightest), strand * 2);
    for (let step = 0; step < pointsPerStrand; step++) {
      const point = strand * pointsPerStrand + step;
      packed.points.set(packPoint(loose, point, { corner, size }, loose.colours[point * 3 + 1]! / loose.colours[brightest * 3 + 1]!), point * 2);
      for (const [name, moves] of Object.entries(loose.moves)) packed.moves[name as LikenessMove]![point] = packMove(vectorAt(moves, point), reach);
    }
  }
  return packed;
}

/** Has each hair go wherever `at` says that its root does. */
export function sweepStrands(packed: PackedStrands, at: (root: Vec3) => Record<ActingMove, Vec3>): SweptStrands {
  const swept = Array.from({ length: packed.strandCount }, (_, strand) => at(unpackPosition(packed, strand * packed.pointsPerStrand)));
  const reach = Math.max(1e-6, ...ACTING_MOVES.map((move) => swept.reduce((most, moves) => Math.max(most, ...moves[move].map(Math.abs)), 0)));
  return { reach, moves: Uint32Array.from(swept.flatMap((moves) => ACTING_MOVES.map((move) => packMove(moves[move], reach)))) };
}

function typicalStrand({ positions, looks }: Pick<LooseStrands, 'positions' | 'looks'>, pointsPerStrand: number): MixedStrands['typical'] {
  const strandCount = positions.length / 3 / pointsPerStrand;
  const lengths = Array.from({ length: strandCount }, (_, strand) => {
    const points = Array.from({ length: pointsPerStrand }, (_, step) => vectorAt(positions, strand * pointsPerStrand + step));
    return points.slice(1).reduce((sum, point, i) => sum + Math.hypot(...point.map((value, axis) => value - points[i]![axis]!)), 0);
  });
  const widths = Array.from({ length: strandCount }, (_, strand) => looks[strand * pointsPerStrand * 3]!);
  return { length: middle(lengths), width: middle(widths) };
}

function middle(values: number[]): number {
  return values.sort((a, b) => a - b)[values.length >> 1]!;
}

/** Position in 14 bits an axis, then the normal folded onto an octahedron in 8 bits each way, then 6 bits of shade. */
function packPoint({ positions, normals }: LooseStrands, point: number, { corner, size }: { corner: Vec3; size: Vec3 }, shade: number): [number, number] {
  const [x, y, z] = vectorAt(positions, point).map((value, axis) => quantise((value - corner[axis]!) / size[axis]!, POSITION_BITS)) as Vec3;
  const [u, v] = foldOntoOctahedron(vectorAt(normals, point)).map((value) => quantise(value * 0.5 + 0.5, 8)) as [number, number];
  return [(x | (y << 14) | ((z & 0xf) << 28)) >>> 0, ((z >> 4) | (u << 10) | (v << 18) | (quantise(shade, SHADE_BITS) << 26)) >>> 0];
}

function unpackPosition({ points, corner, size }: PackedStrands, point: number): Vec3 {
  const [first, second] = [points[point * 2]!, points[point * 2 + 1]!];
  const steps = [first & 0x3fff, (first >>> 14) & 0x3fff, (first >>> 28) | ((second & 0x3ff) << 4)];
  return steps.map((value, axis) => corner[axis]! + (value / (2 ** POSITION_BITS - 1)) * size[axis]!) as Vec3;
}

/** Square root of the colour in 10 bits a channel, then the width in 16 bits, and the shade and exposure in 8 each. */
function packStrand({ colours, looks }: LooseStrands, brightest: number): [number, number] {
  const [r, g, b] = vectorAt(colours, brightest).map((value) => quantise(Math.sqrt(value), 10)) as Vec3;
  const [width, shade, exposure] = vectorAt(looks, brightest);
  return [
    (r | (g << 10) | (b << 20)) >>> 0,
    (quantise(width / WIDEST, 16) | (quantise(shade, 8) << 16) | (quantise(exposure / MOST_EXPOSED, 8) << 24)) >>> 0,
  ];
}

function packMove(move: Vec3, reach: number): number {
  const [x, y, z] = move.map((value) => quantise((value / reach) * 0.5 + 0.5, MOVE_BITS)) as Vec3;
  return (x | (y << 10) | (z << 20)) >>> 0;
}

function quantise(share: number, bits: number): number {
  const most = 2 ** bits - 1;
  return Math.round(Math.min(Math.max(share, 0), 1) * most);
}

function vectorAt(array: Float32Array, i: number): Vec3 {
  return [array[i * 3]!, array[i * 3 + 1]!, array[i * 3 + 2]!];
}

function brightestPoint({ colours, pointsPerStrand }: LooseStrands, strand: number): number {
  const points = Array.from({ length: pointsPerStrand }, (_, step) => strand * pointsPerStrand + step);
  return points.reduce((best, point) => (colours[point * 3 + 1]! > colours[best * 3 + 1]! ? point : best));
}

function foldOntoOctahedron([x, y, z]: Vec3): [number, number] {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  const [u, v] = [x / sum, y / sum];
  if (z >= 0) return [u, v];
  return [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
}

/** The smallest box that holds all the points. */
export function boxRound(positions: Float32Array): { corner: Vec3; size: Vec3 } {
  const [low, high]: [Vec3, Vec3] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  positions.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3]!, value);
    high[i % 3] = Math.max(high[i % 3]!, value);
  });
  return { corner: low, size: [high[0] - low[0], high[1] - low[1], high[2] - low[2]] };
}

function shuffled(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
