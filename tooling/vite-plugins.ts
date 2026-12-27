import { constants, createReadStream, existsSync } from 'node:fs';
import { cp, readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { findParts } from './bake-parts.ts';

/** What the page asks for from a fighter's private folder. Everything else in there only goes into making these. */
export const LIKENESS = ['head.pack', 'hair.pack', 'acting.pack', 'albedo.jpg', 'relief.avif'];
const CONTENT_TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.avif': 'image/avif' };

const PROJECT = join(import.meta.dirname, '..');

/**
 * Serves the private likeness: from the working copy while the page is worked on, and from the build's own copy afterwards, so that
 * a finished build goes on as it is when new files arrive. Git ignores both folders. A missing file is a real 404.
 */
export function privateLikeness(fighters: readonly string[]): Plugin {
  const files = fighters.flatMap((fighter) => LIKENESS.map((file) => `/local-assets/${fighter}/${file}`));
  let built = '';
  return {
    name: 'private-likeness',
    configResolved: ({ root, build }) => void (built = resolve(root, build.outDir)),
    configureServer: ({ middlewares }) => void middlewares.use(serve(files, PROJECT)),
    configurePreviewServer: ({ middlewares }) => void middlewares.use(serve(files, built)),
    async writeBundle() {
      const mine = files.filter((file) => existsSync(join(PROJECT, file)));
      await Promise.all(mine.map((file) => cp(join(PROJECT, file), join(built, file), { mode: constants.COPYFILE_FICLONE })));
    },
  };
}

function serve(files: readonly string[], folder: string): Connect.NextHandleFunction {
  return (request, response, next) => {
    const path = normalize((request.url ?? '').split('?')[0]!);
    if (!path.startsWith('/local-assets/')) return next();
    const file = join(folder, path);
    if (!files.includes(path) || !existsSync(file)) {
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
/** Nothing online may be larger than 25 MiB, so a larger file goes in pieces of so many bytes at most. */
const PIECE = 20 * 2 ** 20;

function inPieces(file: Buffer): Buffer[] {
  return Array.from({ length: Math.ceil(file.length / PIECE) }, (_, i) => file.subarray(i * PIECE, (i + 1) * PIECE));
}

/** `import urls from 'virtual:baked-parts/<fighter>'` gives the addresses of the pieces of his parts, in the order they belong together. Nothing starts without the ones that the code makes now. The unit tests only read the address. */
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
        const pieces = inPieces(await readFile(file)).map((source, i) => this.emitFile({ type: 'asset', name: `${fighter}-${i + 1}.parts`, source }));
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
