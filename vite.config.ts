import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from /<repo-name>/.
export default defineConfig({
  base: '/renewable-energy-investment-dashboard/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1600 },
});
