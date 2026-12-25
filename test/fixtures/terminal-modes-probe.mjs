// Run INSIDE a terminal: asks it which modes are on and appends the answer as one JSON line: node … <out file> <label>.
// kitty = keyboard protocol flags (0 = plain keys: Ctrl+C is Ctrl+C), paste = bracketed paste, alt = alternate screen.
import fs from 'node:fs';

const ESC = String.fromCharCode(27);
const [out, label] = process.argv.slice(2);
const MODES = { paste: 2004, alt: 1049, mouse: 1003 };
let got = '';
process.stdin.setRawMode(true);
process.stdin.on('data', (d) => (got += d.toString('latin1')));
process.stdout.write('\x1b[?u' + Object.values(MODES).map((m) => `\x1b[?${m}$p`).join(''));
setTimeout(() => {
  process.stdin.setRawMode(false);
  const on = (mode) => /^[13]$/.test(new RegExp(`${ESC}\\[\\?${mode};(\\d)\\$y`).exec(got)?.[1] ?? '');
  const state = Object.fromEntries(Object.entries(MODES).map(([name, mode]) => [name, on(mode)]));
  fs.appendFileSync(out, `${JSON.stringify({ label, kitty: Number(new RegExp(`${ESC}\\[\\?(\\d+)u`).exec(got)?.[1] ?? -1), ...state })}\n`);
  process.exit(0);
}, 700);
