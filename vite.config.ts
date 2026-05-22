import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The base path is read from an env var so the same code works locally
// (`/`) and on GitHub Pages (`/<repo-name>/`).
// Set VITE_BASE=/your-repo-name/ before `npm run build` for GitHub Pages,
// or change the default below to match your repository name.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? (process.env.VITE_BASE ?? '/pdf-tool/') : '/',
  // pdf.js v4 ships ES modules that use top-level await, so target a
  // modern baseline. This matches pdf.js's own browser support.
  build: {
    target: 'esnext',
  },
  // pdfjs-dist ships an ESM worker; we don't need to optimize it.
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
  worker: {
    format: 'es',
  },
}));
