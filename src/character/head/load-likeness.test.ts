import { afterEach, describe, expect, it, vi } from 'vitest';
import { likenessFile } from './likeness-files';
import { loadLikeness } from './load-likeness';

vi.mock('./likeness-files');
const thisCopyHas = (files: readonly string[]) => vi.mocked(likenessFile).mockImplementation((_, file) => (files.includes(file) ? `/${file}` : undefined));

afterEach(() => vi.unstubAllGlobals());

describe('loading his head', () => {
  it('reports a copy of the project without the private files, instead of failing', async () => {
    thisCopyHas([]);
    await expect(loadLikeness('someone')).resolves.toBeNull();
  });

  it('says which file is missing when only some are there', async () => {
    thisCopyHas(['head.pack']);
    await expect(loadLikeness('someone')).rejects.toThrow('hair.pack');
  });

  it('fails loudly on a file that is there but broken', async () => {
    thisCopyHas(['head.pack', 'hair.pack', 'acting.pack', 'albedo.jpg', 'relief.avif']);
    vi.stubGlobal('fetch', async () => new Response('not a model'));
    await expect(loadLikeness('someone')).rejects.toThrow();
  });
});
