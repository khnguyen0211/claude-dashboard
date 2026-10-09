// Runs as a SessionStart hook of a real `claude` started by test/real-claude/*.real.js, so that
// Claude Code session is an ANCESTOR of this process (like the dashboard started from inside Claude).
// Uses the production inventory + plan + executor to stop that session, then reports whether this
// process survived. Only the session whose command line carries the test marker is ever targeted.
import fs from 'node:fs';
import { listClaudeCodeSessions } from '../../src/infrastructure/claude-code/claude-session-inventory.ts';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { planTermination } from '../../src/infrastructure/os/termination-plan.ts';
import { terminateProcesses } from '../../src/infrastructure/os/process-terminator.ts';

const [outFile, marker] = process.argv.slice(2);
const isAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const report = (data) => fs.writeFileSync(outFile, JSON.stringify(data));

try {
  const { sessions, processes } = await listClaudeCodeSessions(new ClaudeCliRunner());
  const targets = sessions.filter((s) => s.isAncestor && s.commandLine.includes(marker));
  if (targets.length !== 1) {
    report({ error: `expected exactly 1 marked ancestor session, found ${targets.length}` });
  } else {
    const [target] = targets;
    const steps = planTermination(processes, [target.pid], process.pid);
    report({ phase: 'before-stop', target: target.pid, steps }); // overwritten below if we survive
    await terminateProcesses(steps);
    report({ target: target.pid, steps, targetAlive: isAlive(target.pid), probeSurvived: true });
  }
} catch (err) {
  report({ error: err.message });
}
