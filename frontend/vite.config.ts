import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative asset paths, so the build works from any folder on a static host
  // (e.g. GitHub Pages at https://<user>.github.io/UofT-PrereqTree/), not just at the site root.
  base: './',
  plugins: [react(), tailwindcss()],
});
