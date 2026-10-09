// Test fixture: a small real process tree.
//   node process-tree.mjs parent <out.json>  -> starts "child" and "sibling", writes their pids, idles
//   node process-tree.mjs idle               -> idles until killed
// Children are `detached`: Node (libuv) otherwise puts them in a kill-on-close job object, so they
// would die with this parent. The native claude.exe does not do that (verified with a real session),
// and that is the parent this fixture stands in for.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const [mode, outFile] = process.argv.slice(2);
const self = fileURLToPath(import.meta.url);

if (mode === 'parent') {
  const start = () => spawn(process.execPath, [self, 'idle'], { stdio: 'ignore', windowsHide: true, detached: true });
  const child = start();
  const sibling = start();
  fs.writeFileSync(outFile, JSON.stringify({ parent: process.pid, child: child.pid, sibling: sibling.pid }));
}
setInterval(() => {}, 1 << 30);
