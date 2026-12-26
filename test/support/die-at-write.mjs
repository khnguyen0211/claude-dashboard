// Preloaded into a real process of the app (`node --import`): kills it, the way a power cut or the Task Manager does, right
// before its Nth change of a file under DIE_UNDER. Nothing is caught, flushed or cleaned up. Without DIE_AT it only counts, and
// says at its end which changes there were (DIE_LOG): the test then dies at each of them in turn.
import fs from 'node:fs';
import path from 'node:path';

const { DIE_AT, DIE_UNDER = '-', DIE_LOG } = process.env;
const CHANGES = ['writeFileSync', 'appendFileSync', 'renameSync', 'rmSync', 'unlinkSync', 'copyFileSync', 'linkSync', 'symlinkSync', 'openSync'];
const under = path.resolve(DIE_UNDER).toLowerCase();
const write = fs.writeFileSync;
const seen = [];

for (const name of CHANGES) {
  const real = fs[name];
  fs[name] = function countedChange(target, ...rest) {
    const opensToRead = name === 'openSync' && !/[wa+]/.test(String(rest[0] ?? 'r'));
    if (typeof target === 'string' && !opensToRead && path.resolve(target).toLowerCase().startsWith(under)) {
      seen.push(`${name} ${path.relative(DIE_UNDER, target).replaceAll('\\', '/')}`);
      if (seen.length === Number(DIE_AT)) process.kill(process.pid, 'SIGKILL');
    }
    return real.call(this, target, ...rest);
  };
}
if (DIE_LOG) process.on('exit', () => write.call(fs, DIE_LOG, JSON.stringify(seen)));
