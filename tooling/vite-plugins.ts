import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';
import { findParts } from './bake-parts.ts';

const PARTS_MODULE = 'virtual:baked-parts/';
const RESOLVED = `\0${PARTS_MODULE}`;
const BAKED_ROUTE = '/@baked/';
/** Nothing online may be larger than 25 MiB, so a larger file goes in pieces of so many bytes at most. */
const PIECE = 20 * 2 ** 20;

/** `import url from 'virtual:baked-parts/<fighter>'` gives the addresses of his parts, in the order they belong together. Nothing starts without the ones that the code makes now. The unit tests only read the address. */
export function bakedParts(fighters: readonly string[]): Plugin {
  let building = false;
  let testing = false;
  const files = new Map<string, string>();
  return {
    name: 'baked-parts',
    configResolved({ command, mode }) {
      building = command === 'build';
      testing = mode === 'test';
    },
    resolveId: (id) => (id.startsWith(PARTS_MODULE) ? `\0${id}` : undefined),
    async load(id) {
      if (!id.startsWith(RESOLVED)) return undefined;
      const fighter = id.slice(RESOLVED.length);
      if (testing) return `export default ${JSON.stringify([`${BAKED_ROUTE}${fighter}.parts`])};`;
      const { name, file, sources } = await findParts(fighter);
      if (building) {
        const whole = await readFile(file);
        const pieces = Array.from({ length: Math.ceil(whole.length / PIECE) }, (_, i) => this.emitFile({ type: 'asset', name: `${fighter}.parts`, source: whole.subarray(i * PIECE, (i + 1) * PIECE) }));
        return `export default [${pieces.map((piece) => `import.meta.ROLLUP_FILE_URL_${piece}`).join(', ')}];`;
      }
      for (const source of sources) this.addWatchFile(source);
      const address = `${BAKED_ROUTE}${name}`;
      files.set(address, file);
      return `export default ${JSON.stringify([address])};`;
    },
    async configureServer({ middlewares, httpServer }) {
      middlewares.use((request, response, next) => {
        const file = files.get(request.url ?? '');
        if (!file) return next();
        response.setHeader('Content-Type', 'application/octet-stream');
        response.setHeader('Cache-Control', 'max-age=31536000, immutable');
        createReadStream(file).pipe(response);
      });
      // The unit tests start one without HTTP.
      if (httpServer) for (const fighter of fighters) await findParts(fighter);
    },
  };
}
