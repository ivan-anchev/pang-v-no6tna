import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../geometry/sdf';
import { modelLocks, type Hairs, type LockSize } from './locks';

const SIZE: LockSize = { apart: 1, width: 0.4, thickness: 0.1, lift: 0, long: 1 };
const CUTTING = { sizes: [SIZE], rows: 6, even: 0, soft: 0 };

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
    expect(locksOf(lying([[0, 0, 0], [4, 0, 0]]), { ...CUTTING, cover: ([x]) => (x > 1 ? 1 : 0) })).toHaveLength(1);
  });

  it('starts in the colour of the skin and ends in its own', () => {
    const tints = modelLocks({ ...lying([[0, 0, 0]]), colour: () => [0, 0, 0], under: () => [1, 1, 1] }, { ...CUTTING, fade: 1 }).getAttribute('aTint');
    expect(tints.getX(0)).toBeCloseTo(1);
    expect(tints.getX(tints.count - 1)).toBeLessThan(0.01);
  });

  it('is as light at every place as the tone there asks for', () => {
    const tone = ([, , z]: Vec3, [, , nearTip]: Vec3) => (z < 1.5 ? 2 : nearTip);
    const tints = modelLocks({ ...lying([[0, 0, 0]]), colour: () => [0.1, 0.1, 0.1] }, { ...CUTTING, tone }).getAttribute('aTint');
    expect(tints.getX(0)).toBeCloseTo(0.2);
    expect(tints.getX(tints.count - 1)).toBeCloseTo(0.24);
  });

  it('lies where its hairs are combed flat to', () => {
    const combed = { ...lying([[0, 2, 0]]), flattened: ([x, , z]: Vec3): Vec3 => [x, 0, z] };
    const [lock] = locksOf(combed, CUTTING);
    expect(Math.max(...lock!.map(([, y]) => Math.abs(y)))).toBeLessThan(0.1);
  });

  it('stands off further where hair is to be fuller, but not at its root', () => {
    const [lock] = locksOf(lying([[0, 0, 0]]), { ...CUTTING, fuller: () => 2 });
    expect(lock![0]![1]).toBeLessThan(0.1);
    expect(lock!.at(-1)![1]).toBeGreaterThan(1.9);
  });

  it('moves a whole lock with the skin it grows on', () => {
    const geometry = modelLocks({ ...lying([[0, 0, 0]]), moves: () => [[0, 0.5, 0]] }, CUTTING);
    const move = geometry.morphAttributes['position']![0]!;
    for (let i = 0; i < move.count; i++) expect([move.getX(i), move.getY(i), move.getZ(i)]).toEqual([0, 0.5, 0]);
  });
});
