import { expect, it } from 'vitest';
import type { SkinnedMesh } from '../body/human/finer';
import { layOverSkin } from './skin-layer';

/** A flat patch of skin, 40 cm by 40 cm, facing up. */
const COUNT = 9;
const PATCH: SkinnedMesh = {
  positions: grid(),
  indices: triangles(),
  skin: { indices: new Uint16Array(COUNT * COUNT * 4), weights: Float32Array.from({ length: COUNT * COUNT * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)) },
};

function grid(): Float32Array {
  return Float32Array.from(Array.from({ length: COUNT * COUNT }, (_, v) => [(v % COUNT) * 0.05 - 0.2, 0, Math.floor(v / COUNT) * 0.05 - 0.2]).flat());
}

function triangles(): Uint32Array {
  return Uint32Array.from(Array.from({ length: (COUNT - 1) ** 2 }, (_, cell) => {
    const corner = Math.floor(cell / (COUNT - 1)) * COUNT + (cell % (COUNT - 1));
    return [corner, corner + COUNT, corner + 1, corner + 1, corner + COUNT, corner + COUNT + 1];
  }).flat());
}

it('covers the skin up to its cut, as far off it as asked, and moves with it', () => {
  const { positions, skin } = layOverSkin(PATCH, { cut: (x) => Math.abs(x) - 0.083, height: () => 0.004, fineness: 1 });
  const along = (axis: number) => [...positions].filter((_, i) => i % 3 === axis);
  expect(Math.max(...along(0))).toBeCloseTo(0.083, 5);
  expect(Math.min(...along(0))).toBeCloseTo(-0.083, 5);
  for (const height of along(1)) expect(height).toBeCloseTo(0.004, 5);
  for (let v = 0; v < positions.length / 3; v++) expect(skin.weights[v * 4]).toBeCloseTo(1, 5);
});
