import { createReadStream, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';

const PRIVATE_ROUTE = '/local-assets/xiao-pang/';
const CONTENT_TYPES: Record<string, string> = { '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };

/** Serves the private likeness from the working copy. It never enters `dist`, and a missing file is a real 404. */
function privateLikeness(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    const path = normalize((request.url ?? '').split('?')[0]!);
    if (!path.startsWith(PRIVATE_ROUTE)) return next();
    const file = join(import.meta.dirname, path);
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

export default defineConfig({
  plugins: [privateLikeness()],
  server: { port: 5274, strictPort: true },
  preview: { port: 5274, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
});
