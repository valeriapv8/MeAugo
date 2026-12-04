import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/admin/' : '/',
  plugins: [react(), tailwind()],
  server: { proxy: { '/api': 'http://127.0.0.1:3000', '/media': 'http://127.0.0.1:3001' } },
  build: {
    rollupOptions: { output: { manualChunks: { formularios: ['zod', 'react-hook-form', '@hookform/resolvers/zod'] } } },
  },
}));
