import { expect, it } from 'vitest';
import { packStrands } from './packed';
import { Strands } from './unpacked';

it('reads back the hairs that were packed', () => {
  const [positions, normals, colour] = [[-4, 2, 1, -4, 5, 9, 3, -2, 0, 6, -2, 7], [0, 1, 0, 0.6, 0, -0.8, 1, 0, 0, 0, 0.6, 0.8], [0.09, 0.04, 0.01]];
  const strands = new Strands(packStrands({
    pointsPerStrand: 2,
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    colours: Float32Array.from([...colour, ...colour, ...colour, ...colour]),
    looks: Float32Array.from([0.01, 0.5, 1, 0.01, 0.5, 1, 0.01, 0.5, 1, 0.01, 0.5, 1]),
    moves: {},
  }, () => 0.5));
  expect([strands.count, strands.steps]).toEqual([2, 2]);
  const first = Math.abs(strands.at(0, 0)[0] + 4) < 0.01 ? 0 : 1;
  for (let point = 0; point < 4; point++) {
    const [hair, step] = [point < 2 ? first : 1 - first, point % 2];
    strands.at(hair, step).forEach((value, axis) => expect(value).toBeCloseTo(positions[point * 3 + axis]!, 2));
    strands.outwards(hair, step).forEach((value, axis) => expect(value).toBeCloseTo(normals[point * 3 + axis]!, 1));
    strands.colour(hair).forEach((value, axis) => expect(value).toBeCloseTo(colour[axis]!, 2));
  }
});
