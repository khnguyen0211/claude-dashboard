// The owner's scenario for "does Claude ask before tools?": create a file with "abcd", read it,
// write more into it, read it again, delete it, then open a web page. The file sits OUTSIDE the
// working dir on purpose (blockReadsOutsideWorkingDirectories once made Reads prompt).
// Cleanup also removes the folder Claude creates for the working dir under ~/.claude/projects
// (it appears even with --no-session-persistence: an empty memory/ folder).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { removeDir } from './real-claude-helpers.js';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectDirsFor } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';

export const DONE = 'SCENARIO-DONE';
export const WEB_PAGE = 'https://www.google.com';

const slash = (p) => p.replace(/\\/g, '/'); // no backslashes in prompts (shell- and model-friendly)

export function setupToolWorkspace({ parentDir = os.tmpdir() } = {}) {
  const cwd = fs.mkdtempSync(path.join(parentDir, 'cad-permission-test-'));
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-permission-outside-'));
  return {
    cwd,
    file: path.join(outsideDir, 'scenario.txt'),
    cleanup() {
      for (const dir of projectDirsFor(currentLayout().live().projectsDir, cwd)) {
        if (path.basename(dir).includes('cad-permission-test')) removeDir(dir); // only ever our own
      }
      removeDir(cwd);
      removeDir(outsideDir);
    },
  };
}

/** Plain text, no quotes. Every step needs a tool that prompts outside bypass mode. */
export function scenarioPrompt(ws) {
  const file = slash(ws.file);
  return [
    'Permission test. Do each step with your tools, one after another, without asking anything.',
    `1) Create the file ${file} with the content abcd`,
    `2) Read ${file}`,
    `3) Edit ${file} so that it contains abcd followed by a new line efgh`,
    `4) Read ${file} again`,
    `5) Delete ${file} with a shell command`,
    `6) Open ${WEB_PAGE} with your web fetch tool and find the page title`,
    `Then reply with ${DONE} followed by the page title.`,
  ].join(' ');
}
