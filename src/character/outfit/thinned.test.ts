import { describe, expect, it } from 'vitest';
import type { Garment } from './garment';
import { thinOut } from './thinned';

const [ACROSS, DOWN, STEP] = [41, 41, 0.005];
const place = (v: number) => [((v % ACROSS) - (ACROSS - 1) / 2) * STEP, Math.floor(v / ACROSS) * STEP] as const;

/** Flat cloth, twenty centimetres square, with a zip down the middle and a seam across it at three quarters of its height. */
function flatCloth(): Garment {
  const vertices = Array.from({ length: ACROSS * DOWN }, (_, v) => v);
  const each = (size: number, of: (x: number, y: number) => number[]) => ({ array: Float32Array.from(vertices.flatMap((v) => of(...place(v)))), size });
  const indices = Uint32Array.from(vertices.filter((v) => v % ACROSS < ACROSS - 1 && v < ACROSS * (DOWN - 1)).flatMap((v) => [v, v + 1, v + ACROSS, v + 1, v + ACROSS + 1, v + ACROSS]));
  return {
    surface: {
      indices,
      stencil: { start: Uint32Array.from([...vertices, vertices.length]), from: Uint32Array.from(vertices), weight: new Float32Array(vertices.length).fill(1) },
      outerCount: vertices.length,
      off: { nearest: new Uint32Array(), out: new Float32Array() },
      extras: { aCloth: each(4, (x, y) => [x, y, 0, 0]), aFinish: each(3, (_, y) => [y - 0.15, 0, 0]), aZip: each(2, (x) => [x, -1]) },
    },
  } as unknown as Garment;
}

describe('a garment in fewer triangles', () => {
  const cloth = flatCloth();
  const hanging = Float32Array.from(Array.from({ length: ACROSS * DOWN }, (_, v) => [...place(v), 0]).flat());
  const { afar, sparse } = thinOut(cloth, [hanging]);

  it('has far fewer of them', () => {
    expect(afar.length).toBeLessThan(cloth.surface.indices.length * 0.16);
    expect(sparse.length).toBeLessThan(afar.length);
  });

  it.each([
    { line: 'its zip', from: ([x]: readonly [number, number]) => x },
    { line: 'a seam', from: ([, y]: readonly [number, number]) => y - 0.15 },
  ])('keeps $line where it is, all the way', ({ from }) => {
    const crossing = Array.from({ length: afar.length / 3 }, (_, t) => [...afar.subarray(t * 3, t * 3 + 3)].map((v) => from(place(v))))
      .filter((away) => Math.min(...away) < -1e-6 && Math.max(...away) > 1e-6);
    expect(crossing).toEqual([]);
  });
});
