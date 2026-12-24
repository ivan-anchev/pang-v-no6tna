import { defineConfig } from 'vite';
import { bakedParts, privateLikeness } from './tooling/vite-plugins.ts';

export default defineConfig({
  plugins: [privateLikeness(), bakedParts()],
  server: { port: 5274, strictPort: true },
  preview: { port: 5274, strictPort: true },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
});
