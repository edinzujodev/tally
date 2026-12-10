import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ['html2canvas', 'jspdf', 'react-day-picker', 'date-fns/locale/bs', 'date-fns/locale/en-GB'] },
  server: { port: 5180, open: true },
});
