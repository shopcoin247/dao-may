import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { join } from 'node:path';
const root = join(import.meta.dirname, 'client'), api = `http://127.0.0.1:${process.env.PORT ?? 8800}`;
export default defineConfig({
  root, plugins: [preact()], server: { port: 5180, proxy: { '/api': api, '/ws': { target: api, ws: true } }, fs: { allow: [import.meta.dirname] } },
  build: { outDir: process.env.GAME_DIST ?? '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 700, rollupOptions: { input: { main: join(root, 'index.html'), admin: join(root, 'admin.html') }, output: { manualChunks: (id: string) => (id.includes('node_modules/three') || id.includes('node_modules\\three') ? 'three' : undefined) } } }
});
