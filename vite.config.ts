/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The Quantus version of the submodule, for the footer. */
const quantusVersion = /^version\s*=\s*"([^"]+)"/m.exec(readFileSync(here('./quantus/Cargo.toml'), 'utf8'))?.[1] ?? '';

/** The fonts are served with the site, so their licences (SIL OFL) are too. */
const fontLicences = (): Plugin => ({
  name: 'font-licences',
  generateBundle() {
    for (const font of ['barlow', 'barlow-semi-condensed'])
      this.emitFile({ type: 'asset', fileName: `licenses/${font}-OFL.txt`, source: readFileSync(here(`./node_modules/@fontsource/${font}/LICENSE`)) });
  },
});

// The Quantus frontend is used from the submodule as it is: its calls to Tauri go to the engine
// compiled to WebAssembly instead (src/engine), and the desktop-only plugins are never called.
export default defineConfig({
  // Served at the root of learn.tobifrosch.dev.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), fontLicences()],
  define: { __QUANTUS_VERSION__: JSON.stringify(quantusVersion) },
  resolve: {
    alias: {
      '@quantus': here('./quantus/desktop/src'),
      '@quantus-root': here('./quantus'),
      '@tauri-apps/api/core': here('./src/engine/tauri-core.ts'),
      '@tauri-apps/api/event': here('./src/engine/tauri-stubs.ts'),
      '@tauri-apps/plugin-clipboard-manager': here('./src/engine/tauri-stubs.ts'),
      '@tauri-apps/plugin-dialog': here('./src/engine/tauri-stubs.ts'),
    },
    // The submodule's own node_modules, if installed, must not bring a second React.
    dedupe: ['react', 'react-dom', 'katex', 'mathlive'],
  },
  server: { fs: { allow: ['.'] } },
  build: { outDir: 'dist', emptyOutDir: true },
  // The app's tests only; the submodule runs its own.
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
});
