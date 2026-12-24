import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadLikeness } from './load-likeness';

afterEach(() => vi.unstubAllGlobals());

describe('loading his head', () => {
  it('reports a copy of the project without the private files, instead of failing', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
    await expect(loadLikeness('someone')).resolves.toBeNull();
  });

  it('fails loudly on a file that is there but broken', async () => {
    vi.stubGlobal('fetch', async () => new Response('not a model'));
    await expect(loadLikeness('someone')).rejects.toThrow();
  });
});
