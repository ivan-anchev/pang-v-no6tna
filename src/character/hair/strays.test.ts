import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import { createRandom } from '../../geometry/noise';
import { mixedUp, type MixedStrands } from './packed';
import { thinStrays, type Strays } from './strays';

/** Flat skin, 20 cm wide, with a point every 2 mm. */
const SKIN = Float32Array.from(Array.from({ length: 101 * 101 }, (_, i) => [(i % 101) * 0.2 - 10, 0, Math.floor(i / 101) * 0.2 - 10]).flat());
const RULE: Strays = { from: 0.3, upTo: 1, kept: () => 0.25 };

/** Hairs that rise from the skin to so many centimetres over it, 400 of each height. */
function risingTo(...heights: number[]): MixedStrands {
  const points = heights.flatMap((height) => Array.from({ length: 400 }, (_, i) => [0, 0.5, 1].map((along): Vec3 => [(i % 20) * 0.5 - 5, height * along, Math.floor(i / 20) * 0.5 - 5 + along])).flat());
  const same = (value: Vec3) => Float32Array.from(points.flatMap(() => value));
  return mixedUp({ pointsPerStrand: 3, positions: Float32Array.from(points.flat()), normals: same([0, 1, 0]), colours: same([0.2, 0.1, 0.05]), looks: same([0.005, 0.5, 1]), moves: {} }, createRandom(1));
}

/** How high over the skin each of them goes. */
const heights = ({ positions, strandCount }: MixedStrands) => Array.from({ length: strandCount }, (_, strand) => positions[strand * 9 + 7]!);

describe('thinStrays', () => {
  it('leaves every hair that lies on his head', () => {
    const lying = risingTo(0.1);
    expect(thinStrays(lying, SKIN, RULE, createRandom(2))).toEqual(lying);
  });

  it('keeps about the share asked for of those that stand off', () => {
    const left = thinStrays(risingTo(0.1, 0.8), SKIN, RULE, createRandom(2));
    const standing = heights(left).filter((height) => height > 0.5).length;
    expect(left.strandCount - standing).toBe(400);
    expect(standing / 400).toBeCloseTo(0.25, 1);
  });

  it('keeps none that goes too far off, however many may stay', () => {
    expect(heights(thinStrays(risingTo(0.8, 2), SKIN, { ...RULE, kept: () => 1 }, createRandom(2))).every((height) => height < 1)).toBe(true);
  });

  it('goes by where they grow', () => {
    const left = thinStrays(risingTo(0.8), SKIN, { ...RULE, kept: ([, , z]) => (z > 0 ? 0 : 1) }, createRandom(2));
    const roots = Array.from({ length: left.strandCount }, (_, strand) => left.positions[strand * 9 + 2]!);
    expect(roots.length).toBeGreaterThan(100);
    expect(Math.max(...roots)).toBeLessThanOrEqual(0);
  });
});
