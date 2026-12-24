import { describe, expect, it } from 'vitest';
import { readPack, writePack } from './pack-file';

describe('a pack', () => {
  it('gives back what went in, whatever the arrays are and however oddly long', () => {
    const data = {
      name: 'jacket',
      size: [1, 2.5, -3],
      points: Float32Array.of(0.5, -1.25, 3e-7),
      odd: Uint8Array.of(1, 2, 3),
      nested: { indices: Uint32Array.of(4_000_000_000, 7), list: [Uint16Array.of(65_535), Uint16Array.of()] },
    };
    expect(readPack(writePack(data).buffer)).toEqual(data);
  });

  it('packs part of a longer buffer, not all of it', () => {
    const middle = Float32Array.of(1, 2, 3, 4).subarray(1, 3);
    expect(readPack(writePack({ middle }).buffer)).toEqual({ middle: Float32Array.of(2, 3) });
  });
});
