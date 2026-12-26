// Stop hook (registered in `.claude/settings.json`): Definition of Done made deterministic. When the code is not the one the
// checks last passed on, run `npm run check:fast`; red = the turn is handed back to the AGENT, with the failure. It never
// waits for a person and never hands back twice (`stop_hook_active`): the owner is often away (26/12/2026).
// Whether code changed is asked of the files themselves (scripts/checks/check-stamp.mjs), so an edit made by a shell command counts
// too. UI tests take minutes, so they are not run here: changed pages without a green UI run are only said, once.
// Anything unexpected (unreadable input, no git, a timeout) lets the agent stop.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { isGreen } from '../../scripts/checks/check-stamp.mjs';
import { failureTail, mayHaveChangedCode } from './stop-check-rules.mjs';

const handBack = (reason) => process.stdout.write(JSON.stringify({ decision: 'block', reason }));

/** Pages changed since the last commit. */
function changedPages(cwd) {
  const r = spawnSync('git', ['status', '--porcelain', '-uall', '--', 'web', 'dashboard', 'public', 'landing'], { cwd, encoding: 'utf8', timeout: 20_000 });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean).length : 0;
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  try {
    const event = JSON.parse(raw);
    if (event.stop_hook_active) process.exit(0);
    if (!mayHaveChangedCode(fs.readFileSync(event.transcript_path, 'utf8'))) process.exit(0);
    const cwd = process.env.CLAUDE_PROJECT_DIR || event.cwd || process.cwd();
    if (!isGreen('fast')) {
      const run = spawnSync('npm run -s check:fast', { cwd, shell: true, encoding: 'utf8', timeout: 240_000 });
      if (run.status === null) process.exit(0); // took too long: say nothing rather than hold the agent
      if (run.status !== 0) {
        handBack(
          'Definition of Done (AGENTS.md): `npm run check:fast` is red. Fix it (never by weakening a test), or tell the owner plainly ' +
            `that it is red and why.\n\n${failureTail(`${run.stdout ?? ''}\n${run.stderr ?? ''}`)}`,
        );
        process.exit(0);
      }
    }
    const pages = changedPages(cwd);
    if (pages && !isGreen('ui'))
      handBack(`${pages} page file(s) changed and the UI tests have not passed on this code. Run \`npm run test:ui -- --changed\`, or say in the report that they were not run.`);
  } catch {
    // a broken hook never holds anyone
  }
  process.exit(0);
});
