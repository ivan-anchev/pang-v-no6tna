import { describe, expect, it } from 'vitest';
import { gzip } from '../../gzip';
import { unpack } from './unpack';

const BLOCK = 49152;

describe('unpacking what small.py packed', () => {
  it('adds up numbers that are told from the one before', async () => {
    // 0x0102, then 2 more, then 1 less, each difference folded, the low bytes of all of them first.
    const file = await gzip(Uint8Array.of(2, 1, 0x04, 0x04, 0x01, 0x02, 0x00, 0x00));
    expect([...new Uint16Array(await unpack(file))]).toEqual([0x0102, 0x0104, 0x0103]);
  });

  it('leaves alone what is told from nothing, and what is left over at the end', async () => {
    const file = await gzip(Uint8Array.of(4, 0, 0x78, 0x56, 0x34, 0xf2, 9, 8));
    const bytes = await unpack(file);
    expect(new Uint32Array(bytes, 0, 1)[0]).toBe(0xf2345678);
    expect([...new Uint8Array(bytes, 4)]).toEqual([9, 8]);
  });

  it('starts afresh with every block', async () => {
    const block = new Uint8Array(BLOCK).fill(2);
    const file = await gzip(new Uint8Array(await new Blob([Uint8Array.of(1, 1), block, Uint8Array.of(1, 0), Uint8Array.of(7)]).arrayBuffer()));
    const bytes = new Uint8Array(await unpack(file));
    expect(bytes.length).toBe(BLOCK + 1);
    expect([bytes[0], bytes[1], bytes[255], bytes[BLOCK]]).toEqual([1, 2, 0, 7]);
  });
});
