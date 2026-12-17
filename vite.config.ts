/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { worldCode } from './scripts/world-code.mjs';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The Quantus version of the submodule, for the footer. */
const quantusVersion = /^version\s*=\s*"([^"]+)"/m.exec(readFileSync(here('./quantus/Cargo.toml'), 'utf8'))?.[1] ?? '';
/** This app's own version (package.json), for the footer. */
const learningVersion: string = JSON.parse(readFileSync(here('./package.json'), 'utf8')).version;
/** The code worlds are drawn with: a pack's baked world (world.json) is used only if drawn by the same. */
const worldCodeHash = worldCode(here('.'));

/** The fonts are served with the site, so their licences (SIL OFL) are too. */
const fontLicences = (): Plugin => ({
  name: 'font-licences',
  generateBundle() {
    for (const font of ['barlow', 'barlow-semi-condensed'])
      this.emitFile({ type: 'asset', fileName: `licenses/${font}-OFL.txt`, source: readFileSync(here(`./node_modules/@fontsource/${font}/LICENSE`)) });
  },
});

/**
 * THIRD-PARTY-LICENSES.md (`npm run licenses`) goes with the site, as text a browser shows, and
 * the footer links it.
 */
const thirdPartyLicenses = (): Plugin => {
  const file = here('./THIRD-PARTY-LICENSES.md');
  return {
    name: 'third-party-licenses',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.endsWith('/licenses/THIRD-PARTY-LICENSES.txt')) return next();
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
        response.end(readFileSync(file));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'licenses/THIRD-PARTY-LICENSES.txt', source: readFileSync(file) });
    },
  };
};

/**
 * MathLive (the equation input) fetches its fonts by URL from `fonts/` next to the page: served
 * from its package in development, copied into the build.
 */
const mathliveFonts = (): Plugin => {
  const dir = here('./node_modules/mathlive/fonts');
  return {
    name: 'mathlive-fonts',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = /\/fonts\/([\w.-]+\.woff2)$/.exec(request.url ?? '')?.[1];
        if (!name || !readdirSync(dir).includes(name)) return next();
        response.setHeader('Content-Type', 'font/woff2');
        response.end(readFileSync(`${dir}/${name}`));
      });
    },
    generateBundle() {
      for (const name of readdirSync(dir)) this.emitFile({ type: 'asset', fileName: `fonts/${name}`, source: readFileSync(`${dir}/${name}`) });
    },
  };
};

/**
 * Quantus's `api.ts` calls `invoke` only inside its desktop shell and the engine server over HTTP
 * otherwise (its web dev mode). Here every call goes to `invoke`, which is the WebAssembly engine;
 * `shell.ts` still sees no shell, so the desktop-only plugins stay uncalled.
 */
const engineInBrowser = (): Plugin => {
  const api = here('./quantus/desktop/src/api.ts');
  const shellCheck = "const inShell = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;";
  return {
    name: 'engine-in-browser',
    enforce: 'pre',
    transform(code, id) {
      if (id.split('?')[0] !== api) return;
      if (!code.includes(shellCheck)) throw new Error(`quantus/desktop/src/api.ts no longer has the line this build rewrites:\n  ${shellCheck}`);
      return code.replace(shellCheck, 'const inShell = true;');
    },
  };
};

// The Quantus frontend is used from the submodule as it is: its calls to Tauri go to the engine
// compiled to WebAssembly instead (src/engine), and the desktop-only plugins are never called.
export default defineConfig({
  // Relative to the page, so one build works at any path: the root of learn.tobifrosch.dev, a
  // folder of another server, a container. The routes are in the hash, so the page never moves.
  base: './',
  plugins: [engineInBrowser(), react(), fontLicences(), thirdPartyLicenses(), mathliveFonts()],
  define: { __QUANTUS_VERSION__: JSON.stringify(quantusVersion), __LEARNING_VERSION__: JSON.stringify(learningVersion), __WORLD_CODE__: JSON.stringify(worldCodeHash) },
  resolve: {
    alias: {
      '@quantus': here('./quantus/desktop/src'),
      '@quantus-root': here('./quantus'),
      '@sdk': here('./sdk'),
      // Only the tests of content/ reach into the app.
      '@app': here('./src'),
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
  test: { environment: 'jsdom', include: ['{src,sdk,content,spec}/**/*.test.{ts,tsx}'] },
});
