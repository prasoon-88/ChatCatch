import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { buildManifest } from './src/manifest.ts';
import { PAGES, SCRIPTS } from './src/paths.ts';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Emits manifest.json, generated from the constants package. */
function manifestPlugin(): Plugin {
  return {
    name: 'netsift-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: `${JSON.stringify(buildManifest(), null, 2)}\n`,
      });
    },
  };
}

export default defineConfig({
  root: fromHere('.'),
  base: '/',
  // Brand images live once, in the repo's assets folder, and keep their relative paths.
  publicDir: fromHere('../../assets'),
  plugins: [preact(), manifestPlugin()],
  build: {
    outDir: fromHere('dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        devtools: fromHere(PAGES.devtools),
        panel: fromHere(PAGES.panel),
        popup: fromHere(PAGES.popup),
        window: fromHere(PAGES.window),
        background: fromHere('src/background/index.ts'),
      },
      output: {
        // The manifest points at background.js by name; everything else is content-hashed.
        entryFileNames: (chunk) => (chunk.name === 'background' ? SCRIPTS.background : 'assets/[name]-[hash].js'),
      },
    },
  },
});
