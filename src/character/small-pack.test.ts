import { describe, expect, it } from 'vitest';
import { readSmallPack, writeSmallPack } from './small-pack';

const andBack = async <Data>(data: Data) => readSmallPack<Data>(await writeSmallPack(data));

describe('a small pack', () => {
  it('gives whole numbers and everything that is no array back as it was', async () => {
    const data = {
      name: 'jacket',
      size: [1, 2.5, -3],
      odd: Uint8Array.of(1, 2, 3),
      nested: { indices: Uint32Array.of(65_535, 0, 7, 65_535, 1), far: Uint32Array.of(4_000_000_000, 7), list: [Uint16Array.of(65_535), Uint32Array.of()] },
    };
    expect(await andBack(data)).toEqual(data);
  });

  it('gives places on his clothes back to within a twentieth of a millimetre', async () => {
    const places = Float32Array.from({ length: 9000 }, (_, i) => Math.sin(i * 1.7) * 1.5);
    const back = await andBack({ places });
    expect(back.places).toHaveLength(places.length);
    expect(Math.max(...places.map((value, i) => Math.abs(value - back.places[i]!)))).toBeLessThan(5e-5);
  });

  it('gives an array back whose numbers are all the same', async () => {
    expect(await andBack({ flat: new Float32Array(5).fill(0.25) })).toEqual({ flat: new Float32Array(5).fill(0.25) });
  });

  it('is a fraction of the size', async () => {
    const wave = Float32Array.from({ length: 30_000 }, (_, i) => Math.sin(i / 900));
    expect((await writeSmallPack({ wave })).byteLength).toBeLessThan(wave.byteLength / 4);
  });
});
