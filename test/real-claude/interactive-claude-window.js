// Drives REAL interactive Claude Code sessions for the transcript fixtures: a new console window (the
// app's own `openConsoleWindow`, so Claude gets a real terminal and writes `entrypoint: "cli"`), then
// waits on the transcript Claude writes, then closes ONLY that window's process tree (found by a marker
// in the window's PowerShell command line). Interactive prompts are single-quoted PowerShell strings:
// callers pass plain text without quotes, `"` or `%`.
import fs from 'node:fs';
import path from 'node:path';
import { openConsoleWindow } from '../../src/infrastructure/os/open-console-window.ts';
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { claudeEnvFor } from '../../src/infrastructure/claude-code/claude-cli-env.ts';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectDirsFor } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { SKIP_PERMISSIONS_FLAG } from '../../src/infrastructure/claude-code/claude-launch-flags.ts';
import { findWindowShell, killTree, waitFor } from './real-claude-helpers.js';

const SETTLE_MS = 3000;

/** Parsed lines of a transcript (a line still being written is skipped). */
export function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line) => {
      try {
        return line ? [JSON.parse(line)] : [];
      } catch {
        return [];
      }
    });
}

/** Every transcript Claude Code keeps for `cwd` (its slug folder under the live ~/.claude/projects). */
export function transcriptsOf(cwd) {
  return projectDirsFor(currentLayout().live().projectsDir, cwd).flatMap((dir) =>
    fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.jsonl'))
      .map((name) => path.join(dir, name)),
  );
}

/** True once the turn started by the last prompt is over: Claude writes `system/turn_duration` at the end of a turn. */
export const turnEnded = (lines) => {
  const lastUser = lines.findLastIndex((l) => l.type === 'user' && !l.toolUseResult);
  return lastUser >= 0 && lines.slice(lastUser).some((l) => l.type === 'system' && l.subtype === 'turn_duration');
};

/**
 * Opens `claude --dangerously-skip-permissions --model haiku <args>` in `cwd`, waits until `done()` is
 * truthy (then a short settle so Claude finishes writing), and closes the window. `marker` must be unique.
 * `envConfigDir`: another account's own config folder (plans/16); null = the machine's account.
 */
export async function runInteractive({ cwd, args, marker, done, timeoutMs = 120_000, envConfigDir = null }) {
  const command = [`$Host.UI.RawUI.WindowTitle = '${marker}'`, `claude ${SKIP_PERMISSIONS_FLAG} --model haiku ${args}`].join('; ');
  openConsoleWindow({ title: marker, command, cwd, env: claudeEnvFor({ envConfigDir }), noProfile: true });
  try {
    await waitFor(done, timeoutMs, `${marker}: ${args}`);
    await new Promise((r) => setTimeout(r, SETTLE_MS));
  } finally {
    const shell = findWindowShell(await listAllProcesses(), marker);
    if (shell) killTree(shell.ProcessId);
  }
}
