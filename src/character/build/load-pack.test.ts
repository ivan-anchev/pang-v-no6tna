import { afterEach, describe, expect, it, vi } from 'vitest';
import { JOBS } from '../aside/jobs';
import { loadHair, loadPack, loadParts } from './load-pack';
import { writeParts } from './parts-file';

// There are no other threads here to do them on.
vi.mock('../aside', () => ({ aside: async (name: keyof typeof JOBS, ...given: never[]) => (JOBS[name] as (...given: never[]) => unknown)(...given) }));

const ADDRESS = 'https://page.test/his.pack';
const answerWith = (body: (address: string) => BodyInit | null, status = 200) => vi.stubGlobal('fetch', async (address: string) => new Response(body(address), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('fetching what was made ahead of time', () => {
  it('fails loudly on a file that is there but broken', async () => {
    answerWith(() => 'not a pack');
    await expect(loadPack(ADDRESS)).rejects.toThrow();
    await expect(loadHair(ADDRESS)).rejects.toThrow();
  });

  it('says which file is missing', async () => {
    answerWith(() => null, 404);
    await expect(loadPack(ADDRESS)).rejects.toThrow(ADDRESS);
  });

  it('puts a file that was cut up back together, in the order it is told', async () => {
    const parts = { sole: { indices: Uint32Array.of(0, 1, 2) } };
    const file = await writeParts(parts);
    const pieces: Record<string, Uint8Array<ArrayBuffer>> = { [`${ADDRESS}/a`]: file.slice(0, 10), [`${ADDRESS}/b`]: file.slice(10) };
    answerWith((address) => pieces[address]!);
    expect(await loadParts([`${ADDRESS}/a`, `${ADDRESS}/b`])).toEqual(parts);
  });
});
