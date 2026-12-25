// A stand-in for a full-screen terminal program: started with windowsHide (its own hidden console), it switches that console to
// raw mode like Claude Code does (`raw`) or leaves it alone (`cooked`), writes <out> when ready, then waits to be stopped.
import fs from 'node:fs';
import tty from 'node:tty';

const [mode, out] = process.argv.slice(2);
const input = new tty.ReadStream(fs.openSync('\\\\.\\CONIN$', 'r+'));
if (mode === 'raw') input.setRawMode(true);
fs.writeFileSync(out, 'ready');
setTimeout(() => process.exit(0), 60_000);
