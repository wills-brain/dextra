import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built page works from any folder (Vercel root, a sub-path, or a static host).
// Only index.html is built; dev-*.html are previews for single scenes.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { rollupOptions: { input: 'index.html' }, chunkSizeWarningLimit: 2000 },
});
