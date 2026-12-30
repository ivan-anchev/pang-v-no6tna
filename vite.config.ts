import { defineConfig } from 'vitest/config';
import { bakedParts } from './tooling/vite-plugins.ts';
import { exactPowers } from './tooling/exact-powers.ts';
import { nameOfAsset, newBuild, onlineFiles } from './tooling/online-files.ts';
import { FIGHTERS } from './tooling/fighters.ts';
import { WORKERS } from './tooling/workers.ts';

const BUILD = newBuild();

export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [bakedParts(FIGHTERS), exactPowers(), onlineFiles(BUILD)],
  server: { port: 5274, strictPort: true },
  preview: { port: 5274, strictPort: true },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200, rolldownOptions: { output: { assetFileNames: nameOfAsset } } },
  // A test may play many rounds, and on a busy machine that takes a while. Nothing here waits for a clock.
  // A file that keeps a core busy for more than 30 seconds says `@module-tag slow`, or the build in Cloudflare would run out of time.
  test: { tags: [{ name: 'slow', description: 'Takes more than 30 seconds. `pnpm build-online` leaves it out' }], maxWorkers: WORKERS, testTimeout: 30_000, setupFiles: ['src/exact/index.ts'], expect: { poll: { timeout: 5000 } } },
});
