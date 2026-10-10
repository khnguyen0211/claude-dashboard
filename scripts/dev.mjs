// `npm run dev`: rebuilds the browser bundle on every change in web/ (esbuild watch) and runs the server
// under `node --watch` (restarts on server code changes; pages live-reload when dashboard/ changes,
// which includes the rebuilt bundle). One command, one terminal, on every OS (no shell `&`).
import { spawn } from 'node:child_process';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { BUILD_OPTIONS } from './build-web.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

const ctx = await esbuild.context({ ...BUILD_OPTIONS, logLevel: 'info' });
await ctx.watch(); // first build finishes before the server serves anything

const server = spawn(
  process.execPath,
  [
    '--watch-path=server.js',
    '--watch-path=src',
    '--watch-preserve-output',
    '--disable-warning=ExperimentalWarning',
    'server.js',
    '--dev',
  ],
  { cwd: ROOT, stdio: 'inherit' },
);
const stop = () => {
  server.kill();
  void ctx.dispose();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
server.on('exit', (code) => {
  void ctx.dispose();
  process.exit(code ?? 0);
});
