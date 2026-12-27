import { describe, expect, it } from 'vitest';
import { createRandom } from '../../geometry/noise';
import type { PackedStrands } from './packed';
import { readStrands, storeStrands } from './stored';

const random = createRandom(3);
const anyWords = (count: number) => Uint32Array.from({ length: count }, () => Math.floor(random() * 2 ** 32));
const [STRANDS, POINTS] = [40, 7];

const anyHair = (): PackedStrands => ({
  strandCount: STRANDS, pointsPerStrand: POINTS, typical: { length: 9, width: 0.01 }, corner: [-1, -2, -3], size: [2, 4, 6], reach: 0.4,
  points: anyWords(STRANDS * POINTS * 2), strands: anyWords(STRANDS * 2), inSight: anyWords(STRANDS),
  // Two bits of a move's word are never used.
  moves: { blink: anyWords(STRANDS * POINTS).map((word) => word & 0x3fffffff) },
});

describe('hair in a file', () => {
  it('comes back bit for bit, however wild it is', () => {
    const hair = anyHair();
    expect(readStrands(storeStrands(hair))).toEqual(hair);
  });

  it('is nearly all zeros once a hair runs straight', () => {
    const points = Uint32Array.from({ length: STRANDS * POINTS * 2 }, (_, i) => (i % 2 === 0 ? 100 + 3 * ((i / 2) % POINTS) : 0));
    const stored = storeStrands({ ...anyHair(), points });
    expect(stored.points.filter((byte) => byte > 0)).toHaveLength(STRANDS * 2);
  });
});
