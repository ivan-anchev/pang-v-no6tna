import { afterEach, describe, expect, it, vi } from 'vitest';
import { writeParts } from '../build/parts-file';
import { JOBS } from './jobs';

const ADDRESS = 'https://page.test/his.pack';
const answerWith = (body: (address: string) => BodyInit | null, status = 200) => vi.stubGlobal('fetch', async (address: string) => new Response(body(address), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('fetching what was made ahead of time', () => {
  it('fails loudly on a file that is there but broken', async () => {
    answerWith(() => 'not a pack');
    await expect(JOBS.fetchPack(ADDRESS)).rejects.toThrow();
    await expect(JOBS.fetchHair(ADDRESS)).rejects.toThrow();
  });

  it('says which file is missing', async () => {
    answerWith(() => null, 404);
    await expect(JOBS.fetchPack(ADDRESS)).rejects.toThrow(ADDRESS);
  });

  it('puts a file that was cut up back together, in the order it is told', async () => {
    const parts = { sole: { indices: Uint32Array.of(0, 1, 2) } };
    const file = await writeParts(parts);
    const pieces: Record<string, Uint8Array<ArrayBuffer>> = { [`${ADDRESS}/a`]: file.slice(0, 10), [`${ADDRESS}/b`]: file.slice(10) };
    answerWith((address) => pieces[address]!);
    expect(await JOBS.fetchParts([`${ADDRESS}/a`, `${ADDRESS}/b`])).toEqual(parts);
  });
});
