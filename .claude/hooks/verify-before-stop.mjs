// Stop hook (registered in `.claude/settings.json`): Definition of Done made deterministic. When the turn
// that is ending edited code, run `npm run check:fast` (typecheck, lint, format, layers, unit tests; ~15 s);
// if it is red, block the stop and hand the failure back to the agent. UI tests are not run here (minutes,
// real browser) — they stay in the written Definition of Done. Fails open on unreadable input, and lets the
// agent stop on the second attempt (`stop_hook_active`) so a check it cannot fix never loops forever.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { codeEditedThisTurn, failureTail } from './stop-check-rules.mjs';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  if (event.stop_hook_active) process.exit(0);
  let transcript = '';
  try {
    transcript = fs.readFileSync(event.transcript_path, 'utf8');
  } catch {
    process.exit(0);
  }
  const edited = codeEditedThisTurn(transcript);
  if (edited.length === 0) process.exit(0);

  const cwd = process.env.CLAUDE_PROJECT_DIR || event.cwd || process.cwd();
  const run = spawnSync('npm run -s check:fast', { cwd, shell: true, encoding: 'utf8', timeout: 240_000 });
  if (run.status === 0) process.exit(0);
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`;
  process.stdout.write(
    JSON.stringify({
      decision: 'block',
      reason:
        `Definition of Done (AGENTS.md): you edited ${edited.length} code file(s) this turn and ` +
        '`npm run check:fast` is red. Fix it (never by weakening a test), or tell the owner plainly that it is red and why.\n\n' +
        failureTail(output),
    }),
  );
  process.exit(0);
});
