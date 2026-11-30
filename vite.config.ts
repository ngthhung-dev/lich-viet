import { defineConfig } from 'vite';

// base './' để file index.html chạy được qua file:// trong Electron và WebView của Capacitor.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2020' },
  server: { port: 5178, strictPort: true },
});
