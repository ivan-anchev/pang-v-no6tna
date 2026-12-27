import type { LikenessMove } from '../head/face-moves';
import { MOVE_BITS, POSITION_BITS, SHADE_BITS, type PackedStrands } from './packed';

/**
 * Hair as it is kept in a file: a point of a hair is nearly where the ones before it lead, so only how far off that it is gets
 * written down. That is mostly zeros, which gzip makes little of; the words the graphics card reads it can't make any smaller.
 */
export interface StoredStrands extends Omit<PackedStrands, 'points' | 'moves'> {
  points: Uint8Array;
  moves: Partial<Record<LikenessMove, Uint8Array>>;
}

/** A number that every point has somewhere in its words. */
interface Field {
  bits: number;
  /** Whether it goes on along a hair as it did over the last step, or stays as it was. */
  goesOn: boolean;
  read: (words: Uint32Array, point: number) => number;
  /** Into words that are still 0 there. */
  write: (words: Uint32Array, point: number, value: number) => void;
}

/** `count` bits of one of the words of a point, which has `words` of them. */
const inOneWord = (words: number, word: number, from: number, bits: number, goesOn = false): Field => ({
  bits, goesOn,
  read: (all, point) => (all[point * words + word]! >>> from) & (2 ** bits - 1),
  write: (all, point, value) => void (all[point * words + word]! |= value << from),
});

/** Its height is in both words. See `packPoint`. */
const HEIGHT: Field = {
  bits: POSITION_BITS, goesOn: true,
  read: (words, point) => (words[point * 2]! >>> 28) | ((words[point * 2 + 1]! & 0x3ff) << 4),
  write: (words, point, value) => {
    words[point * 2]! |= (value & 0xf) << 28;
    words[point * 2 + 1]! |= value >>> 4;
  },
};
const POINT: readonly Field[] = [
  inOneWord(2, 0, 0, POSITION_BITS, true), inOneWord(2, 0, POSITION_BITS, POSITION_BITS, true), HEIGHT,
  inOneWord(2, 1, 10, 8), inOneWord(2, 1, 18, 8), inOneWord(2, 1, 26, SHADE_BITS),
];
const MOVE: readonly Field[] = [0, 1, 2].map((axis) => inOneWord(1, 0, axis * MOVE_BITS, MOVE_BITS));

export function storeStrands({ points, moves, ...rest }: PackedStrands): StoredStrands {
  return { ...rest, points: write(points, POINT, rest), moves: eachMove(moves, (words) => write(words, MOVE, rest)) };
}

/** Gives back exactly what `storeStrands` was given. */
export function readStrands({ points, moves, ...rest }: StoredStrands): PackedStrands {
  return { ...rest, points: read(points, POINT, 2, rest), moves: eachMove(moves, (bytes) => read(bytes, MOVE, 1, rest)) };
}

type Size = Pick<PackedStrands, 'strandCount' | 'pointsPerStrand'>;

const bytesOf = ({ bits }: Field) => Math.ceil(bits / 8);
const pointsOf = ({ strandCount, pointsPerStrand }: Size) => strandCount * pointsPerStrand;

/** Field by field and then step by step along all the hairs, the low bytes of each field before its high ones, so that what is alike comes together. */
function write(words: Uint32Array, fields: readonly Field[], size: Size): Uint8Array {
  const count = pointsOf(size);
  const bytes = new Uint8Array(count * fields.reduce((sum, field) => sum + bytesOf(field), 0));
  let start = 0;
  for (const field of fields) {
    inOrder(size, (at, point, step) => {
      const off = folded(field.read(words, point) - expected(field, words, point, step), field.bits);
      bytes[start + at] = off & 0xff;
      if (bytesOf(field) > 1) bytes[start + count + at] = off >>> 8;
    });
    start += count * bytesOf(field);
  }
  return bytes;
}

function read(bytes: Uint8Array, fields: readonly Field[], wordsPerPoint: number, size: Size): Uint32Array {
  const count = pointsOf(size);
  const words = new Uint32Array(count * wordsPerPoint);
  let start = 0;
  for (const field of fields) {
    const most = 2 ** field.bits - 1;
    inOrder(size, (at, point, step) => {
      const off = bytes[start + at]! | (bytesOf(field) > 1 ? bytes[start + count + at]! << 8 : 0);
      field.write(words, point, (expected(field, words, point, step) + unfolded(off)) & most);
    });
    start += count * bytesOf(field);
  }
  return words;
}

function inOrder({ strandCount, pointsPerStrand }: Size, visit: (at: number, point: number, step: number) => void): void {
  let at = 0;
  for (let step = 0; step < pointsPerStrand; step++) for (let strand = 0; strand < strandCount; strand++) visit(at++, strand * pointsPerStrand + step, step);
}

/** What the points before it on the same hair say it is. */
function expected({ read: valueAt, goesOn }: Field, words: Uint32Array, point: number, step: number): number {
  if (step === 0) return 0;
  const last = valueAt(words, point - 1);
  return goesOn && step > 1 ? 2 * last - valueAt(words, point - 2) : last;
}

/** Differences either way round 0 as small numbers, 0 -1 1 -2 2 …, none longer than `bits`: further than half-way round it is shorter the other way. */
function folded(difference: number, bits: number): number {
  const signed = (difference << (32 - bits)) >> (32 - bits);
  return ((signed << 1) ^ (signed >> 31)) & (2 ** bits - 1);
}
const unfolded = (value: number) => (value >>> 1) ^ -(value & 1);

function eachMove<From, To>(moves: Partial<Record<LikenessMove, From>>, change: (move: From) => To): Partial<Record<LikenessMove, To>> {
  return Object.fromEntries(Object.entries(moves).map(([name, move]) => [name, change(move as From)]));
}
