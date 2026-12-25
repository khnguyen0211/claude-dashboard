// Bundles the browser code in web/ (TypeScript + Lit) with esbuild (plan 02 D2): the Accounts and Projects pages into
// dashboard/dist/ (served under /manage/, session only), the home pages into public/dist/ (public).
//   node scripts/build-web.mjs           one build (npm start / test:ui run it first)
//   node scripts/build-web.mjs --watch   rebuild on every change (npm run dev)
// dashboard/dist/ and public/dist/ are generated: never edit them, never commit them.
import path from 'node:path';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');

/** @type {import('esbuild').BuildOptions} */
const COMMON = {
  absWorkingDir: ROOT,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  sourcemap: 'linked',
  legalComments: 'none',
  logLevel: 'warning',
};

/** One build per output folder: a page's bundle must be served from where its HTML is allowed. */
export const BUILDS = [
  { ...COMMON, entryPoints: { dashboard: 'web/dashboard/main.ts', projects: 'web/projects/main.ts', 'project-detail': 'web/project-detail/main.ts', admin: 'web/admin/main.ts', 'admin-project': 'web/admin/project-page.ts' }, outdir: 'dashboard/dist' },
  { ...COMMON, entryPoints: { home: 'web/home/main.ts', 'admin-home': 'web/admin-home/main.ts' }, outdir: 'public/dist' },
  // Classic (non-module) script loaded first in <head> of every page: light / dark before the first paint (plan 08)
  { ...COMMON, format: 'iife', entryPoints: { 'appearance-boot': 'web/appearance-boot.ts' }, outdir: 'public/dist' },
];

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  if (process.argv.includes('--watch')) {
    for (const options of BUILDS) await (await esbuild.context({ ...options, logLevel: 'info' })).watch();
  } else {
    await Promise.all(BUILDS.map((options) => esbuild.build(options)));
  }
}
