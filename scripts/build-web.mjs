// Bundles the browser code in web/ (TypeScript + Lit) into dashboard/dist/ with esbuild (plan 02 D2).
//   node scripts/build-web.mjs           one build (npm start / test:ui run it first)
//   node scripts/build-web.mjs --watch   rebuild on every change (npm run dev)
// dashboard/dist/ is generated: never edit it, never commit it.
import path from 'node:path';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');

/** @type {import('esbuild').BuildOptions} */
export const BUILD_OPTIONS = {
  absWorkingDir: ROOT,
  entryPoints: { dashboard: 'web/dashboard/main.ts', handbook: 'web/handbook/main.ts' },
  outdir: 'dashboard/dist',
  bundle: true,
  splitting: true, // handbook widgets load on demand (own chunks)
  chunkNames: 'chunks/[name]-[hash]',
  format: 'esm',
  target: 'es2022',
  sourcemap: 'linked',
  legalComments: 'none',
  logLevel: 'warning',
};

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  if (process.argv.includes('--watch')) {
    const ctx = await esbuild.context({ ...BUILD_OPTIONS, logLevel: 'info' });
    await ctx.watch();
  } else {
    await esbuild.build(BUILD_OPTIONS);
  }
}
