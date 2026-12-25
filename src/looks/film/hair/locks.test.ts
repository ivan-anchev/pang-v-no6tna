import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../geometry/sdf';
import { modelLocks, type Hairs, type LockSize } from './locks';

const SIZE: LockSize = { apart: 1, width: 0.4, thickness: 0.1, lift: 0, long: 1 };
const CUTTING = { sizes: [SIZE], rows: 6, even: 0 };

/** Straight hairs that lie along z on a level floor, 3 long, from each of the `roots`. */
const lying = (roots: readonly Vec3[]): Hairs => ({
  count: roots.length,
  steps: 4,
  at: (hair, step) => [roots[hair]![0], roots[hair]![1], roots[hair]![2] + step],
  outwards: () => [0, 1, 0],
  colour: (hair) => [hair, 0, 0],
});

/** The points of each lock in turn. */
function locksOf(hairs: Hairs, cutting: Parameters<typeof modelLocks>[1]): Vec3[][] {
  const { array } = modelLocks(hairs, cutting).getAttribute('position');
  const each = cutting.rows * 5;
  return Array.from({ length: array.length / 3 / each }, (_, lock) =>
    Array.from({ length: each }, (_, i): Vec3 => [array[(lock * each + i) * 3]!, array[(lock * each + i) * 3 + 1]!, array[(lock * each + i) * 3 + 2]!]));
}

describe('modelLocks', () => {
  it('lays a lock along a hair, no wider than it should be', () => {
    const [lock] = locksOf(lying([[0, 0, 0]]), CUTTING);
    expect(Math.min(...lock!.map(([, , z]) => z))).toBeCloseTo(0);
    expect(Math.max(...lock!.map(([, , z]) => z))).toBeCloseTo(3);
    expect(Math.max(...lock!.map(([x]) => Math.abs(x)))).toBeLessThan(0.4);
  });

  it('leaves out hairs that grow too close to one that has a lock', () => {
    expect(locksOf(lying([[0, 0, 0], [0.5, 0, 0], [2, 0, 0]]), CUTTING)).toHaveLength(2);
  });

  it('leaves out hairs that stand off or reach further than they may, or grow where none should', () => {
    const standing: Hairs = { ...lying([[0, 0, 0]]), at: (_, step) => [0, step, 0], outwards: () => [0, 1, 0] };
    expect(locksOf(standing, { ...CUTTING, astray: 0.5 })).toHaveLength(0);
    expect(locksOf(lying([[0, 0, 0]]), { ...CUTTING, longest: 2 })).toHaveLength(0);
    expect(locksOf(lying([[0, 0, 0], [4, 0, 0]]), { ...CUTTING, where: ([x]) => x > 1 })).toHaveLength(1);
  });

  it('moves a whole lock with the skin it grows on', () => {
    const geometry = modelLocks({ ...lying([[0, 0, 0]]), moves: () => [[0, 0.5, 0]] }, CUTTING);
    const move = geometry.morphAttributes['position']![0]!;
    for (let i = 0; i < move.count; i++) expect([move.getX(i), move.getY(i), move.getZ(i)]).toEqual([0, 0.5, 0]);
  });
});
