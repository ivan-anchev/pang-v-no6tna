import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../geometry/sdf';
import { sidesInSight, type Region, type Skin } from './in-sight';
import { mixedUp } from './packed';
import { EVERY_SIDE, sideTowards } from './sides';

/** A square of skin 8 cm wide, facing forwards. */
const BOARD: Skin = { positions: Float32Array.of(-4, -4, 0, 4, -4, 0, 4, 4, 0, -4, 4, 0), indices: [0, 1, 2, 0, 2, 3] };
const FRONT: Vec3 = [0, 0, 1];
const BACK: Vec3 = [0, 0, -1];

/** Upright hairs, one through each of the places given, that go `far` up and down from there. */
function hairsAt(places: readonly (readonly [x: number, z: number, far?: number])[], look: Partial<Region['look']> = {}): Region {
  const points = places.flatMap(([x, z, far = 2]) => [-1, -0.5, 0, 0.5, 1].map((y) => [x, y * far, z]));
  const strands = mixedUp({
    pointsPerStrand: 5,
    positions: Float32Array.from(points.flat()),
    normals: Float32Array.from(points.flatMap(() => FRONT)),
    colours: Float32Array.from(points.flatMap(() => [0.2, 0.1, 0.05])),
    looks: Float32Array.from(points.flatMap(() => [0.02, 0.5, 1])),
    moves: {},
  }, () => 1 - 1e-9); // which leaves them in the order they came in
  return { strands, look: { shine: 1, cover: 1, body: 'mass', ...look } };
}

const isSeenFrom = (sides: number, way: Vec3) => ((sides >>> sideTowards(way)) & 1) === 1;

// A thick lock takes seconds to look through, and more on a machine that is busy with other things.
describe('sidesInSight', { timeout: 60_000 }, () => {
  it('hides hair behind the skin from in front, and shows it from behind', () => {
    const hair = hairsAt([[0, -2], [0, 2]]);
    const [behind, before] = sidesInSight(hair, [hair], BOARD);
    expect([isSeenFrom(behind!, FRONT), isSeenFrom(behind!, BACK)]).toEqual([false, true]);
    expect([isSeenFrom(before!, FRONT), isSeenFrom(before!, BACK)]).toEqual([true, false]);
  });

  it('hides a hair in the middle of a thick lock from all round', () => {
    const round = Array.from({ length: 1500 }, (_, i) => {
      const out = 0.3 * Math.sqrt((i + 1) / 1500);
      return [Math.cos(i * 2.4) * out, Math.sin(i * 2.4) * out] as const;
    });
    const hair = hairsAt([[0, 0, 0.3], ...round], { cover: 4 });
    const [middle, ...others] = sidesInSight(hair, [hair], BOARD);
    const allRound: Vec3[] = [FRONT, [1, 0, 0], BACK, [-1, 0, 0]];
    expect(allRound.map((way) => isSeenFrom(middle!, way))).toEqual([false, false, false, false]);
    for (const way of allRound) expect(others.some((sides) => isSeenFrom(sides, way))).toBe(true);
  });

  it('shows hair that hangs free from everywhere, since it may turn any way', () => {
    const hair = hairsAt([[0, -2]], { hangsFree: true });
    expect([...sidesInSight(hair, [hair], BOARD)]).toEqual([EVERY_SIDE]);
  });
});
