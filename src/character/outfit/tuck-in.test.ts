import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { BONE_NAMES } from '../rig/skeleton';
import { tuckIn } from './tuck-in';

const STANDING = BONE_NAMES.map(() => new Matrix4());
/** On his front, side and back at hip height, all well clear of him. */
const LOOSE = Float32Array.of(0, 0.95, 0.3, 0.35, 0.95, 0, 0, 0.95, -0.3);
const fromMiddle = (points: Float32Array, v: number) => Math.hypot(points[v * 3]!, points[v * 3 + 2]!);

describe('tucking cloth in', () => {
  it('brings loose cloth in against him all round, and leaves the rest hanging', () => {
    const tucked = tuckIn(LOOSE, Float32Array.of(1, 1, 0), STANDING);
    expect(fromMiddle(tucked, 0)).toBeLessThan(fromMiddle(LOOSE, 0) - 0.05);
    expect(fromMiddle(tucked, 1)).toBeLessThan(fromMiddle(LOOSE, 1) - 0.05);
    expect(tucked.slice(6)).toEqual(LOOSE.slice(6));
  });

  it('goes no further once cloth lies on his skin', () => {
    const all = Float32Array.of(1, 1, 1);
    const once = tuckIn(LOOSE, all, STANDING);
    const twice = tuckIn(once, all, STANDING);
    twice.forEach((value, i) => expect(value).toBeCloseTo(once[i]!, 2));
    [0, 1, 2].forEach((v) => expect(fromMiddle(twice, v)).toBeGreaterThan(0.08));
  });
});
