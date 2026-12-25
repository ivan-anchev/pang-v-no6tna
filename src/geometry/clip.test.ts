import { expect, it } from 'vitest';
import { clip } from './clip';
import { applyStencil, createStencil } from './topology';

/** A square of two triangles, 1 on a side. */
const SQUARE = { positions: Float32Array.of(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0), indices: Uint32Array.of(0, 1, 2, 0, 2, 3) };

function cutAt(height: number) {
  const { blends, indices } = clip(SQUARE.indices, [0, 1, 2, 3].map((v) => SQUARE.positions[v * 3 + 1]! - height));
  return { positions: applyStencil(createStencil(blends), SQUARE.positions), indices };
}

function area({ positions, indices }: ReturnType<typeof cutAt>): number {
  let total = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]! * 3, indices[t + 1]! * 3, indices[t + 2]! * 3];
    total += ((positions[b]! - positions[a]!) * (positions[c + 1]! - positions[a + 1]!) - (positions[c]! - positions[a]!) * (positions[b + 1]! - positions[a + 1]!)) / 2;
  }
  return total;
}

it('ends a mesh exactly at the line it is cut along, facing the same way', () => {
  const part = cutAt(0.25);
  expect(Math.max(...[...part.positions].filter((_, i) => i % 3 === 1))).toBeCloseTo(0.25);
  expect(area(part)).toBeCloseTo(0.25);
});

it('keeps all of a mesh that lies short of the line, and none of one past it', () => {
  expect(area(cutAt(2))).toBeCloseTo(1);
  expect(cutAt(-1).indices).toHaveLength(0);
});
