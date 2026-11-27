// Builds the extension in two passes:
// 1. Pages and the background worker (ES modules sharing chunks), plus manifest.json.
// 2. The two page scripts as self-contained classic scripts. Chrome injects content scripts
//    as classic scripts, so they cannot import shared chunks.
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { SCRIPT_FILES } from '../src/messages.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const watch = process.argv.includes('--watch') ? {} : null;

await build({ root, configFile: `${root}/vite.config.ts`, build: { watch } });

for (const [name, file] of Object.entries(SCRIPT_FILES)) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      copyPublicDir: false,
      watch,
      lib: { entry: `src/capture/${name}.entry.ts`, formats: ['iife'], name: `netsift_${name}`, fileName: () => file },
    },
  });
}
console.log('Built extension into packages/extension/dist');
