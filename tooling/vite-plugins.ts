import { constants, createReadStream, existsSync } from 'node:fs';
import { cp, readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { findParts } from './bake-parts.ts';

/** One folder for each fighter. */
const PRIVATE_FILE = /^\/local-assets\/[\w-]+\/[\w-]+\.\w+$/;
const CONTENT_TYPES: Record<string, string> = { '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };

const PROJECT = join(import.meta.dirname, '..');

/**
 * Serves the private likeness: from the working copy while the page is worked on, and from the build's own copy afterwards, so that
 * a finished build goes on as it is when new files arrive. Git ignores both folders. A missing file is a real 404.
 */
export function privateLikeness(): Plugin {
  let built = '';
  return {
    name: 'private-likeness',
    configResolved: ({ root, build }) => void (built = resolve(root, build.outDir)),
    configureServer: ({ middlewares }) => void middlewares.use(likenessIn(PROJECT)),
    configurePreviewServer: ({ middlewares }) => void middlewares.use(likenessIn(built)),
    async writeBundle() {
      const mine = join(PROJECT, 'local-assets');
      if (existsSync(mine)) await cp(mine, join(built, 'local-assets'), { recursive: true, mode: constants.COPYFILE_FICLONE });
    },
  };
}

function likenessIn(folder: string): Connect.NextHandleFunction {
  return (request, response, next) => {
    const path = normalize((request.url ?? '').split('?')[0]!);
    if (!PRIVATE_FILE.test(path)) return next();
    const file = join(folder, path);
    if (!existsSync(file)) {
      response.statusCode = 404;
      response.end();
      return;
    }
    response.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-cache');
    createReadStream(file).pipe(response);
  };
}

const PARTS_MODULE = 'virtual:baked-parts/';
const RESOLVED = `\0${PARTS_MODULE}`;
const BAKED_ROUTE = '/@baked/';

/** `import url from 'virtual:baked-parts/<fighter>'` gives the address of his parts. Nothing starts without the ones that the code makes now. The unit tests only read the address. */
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
      if (testing) return `export default ${JSON.stringify(`${BAKED_ROUTE}${fighter}.parts`)};`;
      const { name, file, sources } = await findParts(fighter);
      if (building) {
        const asset = this.emitFile({ type: 'asset', name: `${fighter}.parts`, source: await readFile(file) });
        return `export default import.meta.ROLLUP_FILE_URL_${asset};`;
      }
      for (const source of sources) this.addWatchFile(source);
      const address = `${BAKED_ROUTE}${name}`;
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
      // The unit tests start one without HTTP.
      if (httpServer) for (const fighter of fighters) await findParts(fighter);
    },
  };
}
