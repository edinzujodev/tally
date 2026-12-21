import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// While developing, the Tally server (Rust, port 5180) stores the data; Vite forwards /api to it.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  optimizeDeps: { include: ['html2canvas', 'jspdf', 'react-day-picker', 'date-fns/locale/bs', 'date-fns/locale/en-GB', 'date-fns/locale/de', 'date-fns/locale/fr', 'date-fns/locale/es'] },
  // globals: works around a Windows quirk (lowercase drive letter) that breaks "describe" otherwise
  test: { globals: true, include: ['src/**/*.test.ts'] },
  server: { port: 5173, open: true, proxy: { '/api': 'http://127.0.0.1:5180' } },
});
