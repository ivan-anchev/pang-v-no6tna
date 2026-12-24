import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { bakeParts } from './bake-parts.ts';

const PRIVATE_ROUTE = '/local-assets/xiao-pang/';
const CONTENT_TYPES: Record<string, string> = { '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };

/** Serves the private likeness from the working copy. It never enters `dist`, and a missing file is a real 404. */
export function privateLikeness(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    const path = normalize((request.url ?? '').split('?')[0]!);
    if (!path.startsWith(PRIVATE_ROUTE)) return next();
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

const PARTS_MODULE = 'virtual:baked-parts';
const RESOLVED = `\0${PARTS_MODULE}`;
const BAKED_ROUTE = '/@baked/';

/** `import url from 'virtual:baked-parts'` gives the address of the parts, which are made now if the code that makes them has changed. */
export function bakedParts(): Plugin {
  let building = false;
  const files = new Map<string, string>();
  return {
    name: 'baked-parts',
    configResolved: ({ command }) => void (building = command === 'build'),
    resolveId: (id) => (id === PARTS_MODULE ? RESOLVED : undefined),
    async load(id) {
      if (id !== RESOLVED) return undefined;
      const { hash, file, sources } = await bakeParts();
      if (building) {
        const asset = this.emitFile({ type: 'asset', name: 'parts.pack', source: await readFile(file) });
        return `export default import.meta.ROLLUP_FILE_URL_${asset};`;
      }
      for (const source of sources) this.addWatchFile(source);
      const address = `${BAKED_ROUTE}${hash}.pack`;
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
      if (httpServer) await bakeParts();
    },
  };
}
