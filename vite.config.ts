import { defineConfig } from 'vitest/config';
import { bakedParts, privateLikeness } from './tooling/vite-plugins.ts';
import { FIGHTERS } from './tooling/fighters.ts';
import { WORKERS } from './tooling/workers.ts';

export default defineConfig({
  plugins: [privateLikeness(FIGHTERS), bakedParts(FIGHTERS)],
  server: { port: 5274, strictPort: true },
  preview: { port: 5274, strictPort: true },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
  test: { maxWorkers: WORKERS },
});
