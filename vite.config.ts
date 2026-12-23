import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5274, strictPort: true },
  preview: { port: 5274, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
});
