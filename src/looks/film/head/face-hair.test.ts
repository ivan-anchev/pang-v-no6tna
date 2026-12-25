import { describe, expect, it } from 'vitest';
import { Clay } from './clay';
import { flattenOnto } from './face-hair';

/** A level floor, 4 by 4, that faces up. */
const floor = (): Clay => {
  const at = Float32Array.from(Array.from({ length: 25 }, (_, place) => [place % 5, 0, Math.floor(place / 5)]).flat());
  const corners = Array.from({ length: 16 }, (_, square) => square + Math.floor(square / 4)).flatMap((a) => [a, a + 5, a + 1, a + 1, a + 5, a + 6]);
  return new Clay(at, [], Uint32Array.from(corners), Uint32Array.from({ length: 25 }, (_, i) => i));
};

describe('flattenOnto', () => {
  it('takes away that share of how high hair stands off his skull', () => {
    const [x, y, z] = flattenOnto(floor())(() => 0.75)([2.2, 1, 1.9]);
    expect([x, z]).toEqual([2.2, 1.9]);
    expect(y).toBeCloseTo(0.25);
  });

  it('leaves what lies under the skin where it is', () => {
    expect(flattenOnto(floor())(() => 1)([2, -0.3, 2])[1]).toBeCloseTo(-0.3);
  });
});
