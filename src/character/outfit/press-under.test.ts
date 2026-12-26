import { describe, expect, it } from 'vitest';
import type { Fabric } from './cloth-links';
import { pressUnder } from './press-under';

/** A square of cloth 10 cm across, standing at z = 0 and facing forwards. */
const OVER: Fabric = {
  positions: Float32Array.from(Array.from({ length: 121 }, (_, i) => [(i % 11) / 100, Math.floor(i / 11) / 100, 0]).flat()),
  indices: Uint32Array.from(Array.from({ length: 100 }, (_, i) => {
    const at = Math.floor(i / 10) * 11 + (i % 10);
    return [at, at + 1, at + 11, at + 1, at + 12, at + 11];
  }).flat()),
};
const put = (x: number, y: number, z: number) => [...pressUnder(Float32Array.of(x, y, z), OVER)];
const where = (x: number, y: number, z: number) => [...Float32Array.of(x, y, z)];

describe('pressing cloth under the garment over it', () => {
  it('puts a fold that came through it back behind it', () => {
    const [x, y, z] = put(0.05, 0.05, 0.02);
    expect([x, y]).toEqual([expect.closeTo(0.05, 4), expect.closeTo(0.05, 4)]);
    expect(z).toBeLessThan(0);
    expect(z).toBeGreaterThan(-0.01);
  });

  it('presses it less past the hem, and not at all further on', () => {
    const [, , z] = put(0.114, 0.05, 0.02);
    expect(z).toBeGreaterThan(0);
    expect(z).toBeLessThan(0.02);
    expect(put(0.13, 0.05, 0.02)).toEqual(where(0.13, 0.05, 0.02));
  });

  it('leaves cloth that lies behind it already, or well outside it', () => {
    expect(put(0.05, 0.05, -0.03)).toEqual(where(0.05, 0.05, -0.03));
    expect(put(0.05, 0.05, 0.06)).toEqual(where(0.05, 0.05, 0.06));
  });
});
