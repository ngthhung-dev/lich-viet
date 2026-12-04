import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// base './' để file index.html chạy được qua file:// trong Electron và WebView của Capacitor.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    outDir: 'dist', emptyOutDir: true, target: 'es2020',
    // widget.html: khung widget trên màn hình nền (bản Windows).
    rollupOptions: { input: { main: 'index.html', widget: 'widget.html' } },
  },
  server: { port: 5178, strictPort: true },
});
