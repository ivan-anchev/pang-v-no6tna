import { defineConfig } from 'vitest/config';
import { readdirSync } from 'node:fs';
import { bakedParts, privateLikeness } from './tooling/vite-plugins.ts';
import { WORKERS } from './tooling/workers.ts';

/** Every folder in here defines one fighter. */
const fighters = readdirSync(new URL('./src/fighters', import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);

export default defineConfig({
  plugins: [privateLikeness(), bakedParts(fighters)],
  server: { port: 5274, strictPort: true },
  preview: { port: 5274, strictPort: true },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
  test: { maxWorkers: WORKERS },
});
