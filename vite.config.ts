import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works from any static host path (hash routing, no server rewrites).
  base: './',
  server: { port: 5181, strictPort: true },
});
