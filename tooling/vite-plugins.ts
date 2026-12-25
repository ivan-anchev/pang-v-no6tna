import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { bakeParts } from './bake-parts.ts';

/** One folder for each fighter. */
const PRIVATE_FILE = /^\/local-assets\/[\w-]+\/[\w-]+\.\w+$/;
const CONTENT_TYPES: Record<string, string> = { '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };

/** Serves the private likeness from the working copy. It never enters `dist`, and a missing file is a real 404. */
export function privateLikeness(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    const path = normalize((request.url ?? '').split('?')[0]!);
    if (!PRIVATE_FILE.test(path)) return next();
    const file = join(import.meta.dirname, '..', path);
    if (!existsSync(file)) {
      response.statusCode = 404;
      response.end();
      return;
    }
    response.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-cache');
    createReadStream(file).pipe(response);
  };
  return {
    name: 'private-likeness',
    configureServer: ({ middlewares }) => void middlewares.use(serve),
    configurePreviewServer: ({ middlewares }) => void middlewares.use(serve),
  };
}

const PARTS_MODULE = 'virtual:baked-parts/';
const RESOLVED = `\0${PARTS_MODULE}`;
const BAKED_ROUTE = '/@baked/';

/** `import url from 'virtual:baked-parts/<fighter>'` gives the address of his parts, which are made now if the code that makes them has changed. */
export function bakedParts(fighters: readonly string[]): Plugin {
  let building = false;
  const files = new Map<string, string>();
  return {
    name: 'baked-parts',
    configResolved: ({ command }) => void (building = command === 'build'),
    resolveId: (id) => (id.startsWith(PARTS_MODULE) ? `\0${id}` : undefined),
    async load(id) {
      if (!id.startsWith(RESOLVED)) return undefined;
      const fighter = id.slice(RESOLVED.length);
      const { hash, file, sources } = await bakeParts(fighter);
      if (building) {
        const asset = this.emitFile({ type: 'asset', name: `${fighter}.parts`, source: await readFile(file) });
        return `export default import.meta.ROLLUP_FILE_URL_${asset};`;
      }
      for (const source of sources) this.addWatchFile(source);
      const address = `${BAKED_ROUTE}${fighter}-${hash}.parts`;
      files.set(address, file);
      return `export default ${JSON.stringify(address)};`;
    },
    async configureServer({ middlewares, httpServer }) {
      middlewares.use((request, response, next) => {
        const file = files.get(request.url ?? '');
        if (!file) return next();
        response.setHeader('Content-Type', 'application/octet-stream');
        response.setHeader('Cache-Control', 'max-age=31536000, immutable');
        createReadStream(file).pipe(response);
      });
      // Before the server says it is ready, so that the first page doesn't wait for it. The unit tests start one without HTTP and need no parts.
      if (httpServer) for (const fighter of fighters) await bakeParts(fighter);
    },
  };
}
