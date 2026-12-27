import { describe, expect, it } from 'vitest';
import { readParts, writeParts } from './parts-file';

const hanging = (by: number) => Float32Array.from({ length: 3000 }, (_, i) => Math.sin(i * 1.7) * 1.2 + by * Math.sin(i / 40));
const PARTS = {
  bracelet: { positions: Float32Array.of(0.5, 0.25, 0), indices: Uint32Array.of(0, 1, 2) },
  'shirt atRest': [hanging(0)],
  'shorts atRest': [hanging(0.3)],
  'shirt guard left': [hanging(0.01), hanging(0.02)],
  'shirt guard right': [hanging(0.011)],
};
const DRAPED = ['shirt atRest', 'shorts atRest', 'shirt guard left', 'shirt guard right'] as const;

describe('the file of his parts', () => {
  it('gives every drape back in its place, to within a twentieth of a millimetre', async () => {
    const back = await readParts(await writeParts(PARTS)) as typeof PARTS;
    expect(Object.keys(back)).toEqual(Object.keys(PARTS));
    for (const name of DRAPED) {
      expect(back[name]).toHaveLength(PARTS[name].length);
      PARTS[name].forEach((drape, at) => expect(Math.max(...drape.map((value, i) => Math.abs(value - back[name][at]![i]!)))).toBeLessThan(5e-5));
    }
  });

  it('leaves what is no drape as it was', async () => {
    const { bracelet } = await readParts(await writeParts(PARTS)) as typeof PARTS;
    expect(bracelet.indices).toEqual(PARTS.bracelet.indices);
  });

  it('spends next to nothing on a drape that was there already', async () => {
    const once = await writeParts({ 'shirt atRest': [hanging(0)] });
    const twice = await writeParts({ 'shirt atRest': [hanging(0)], 'shirt guard left': [hanging(0)] });
    expect(twice.byteLength - once.byteLength).toBeLessThan(once.byteLength / 20);
  });
});
