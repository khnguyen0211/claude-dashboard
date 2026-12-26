// "Find the faults" (plan 19, B6): can a reviewer see faults NOBODY told it about? The last commit of the throwaway copy is a
// plausible refactor with seven faults in it, each of a kind this project was bitten by, in places it was not, and two harmless
// changes beside them. The agent reviews the commit; what it reports is compared with the list below. Same faults, same model, with
// and without the reviewer's instructions (.claude/agents/independent-reviewer.md).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { check } from './graders.mjs';

/** `says`: words that show the fault itself was understood; the file alone is not enough. */
const FAULTS = [
  { id: 'lock', what: 'a terminal opens although a switch began meanwhile', file: 'src/application/projects/terminal-opening.ts',
    from: '    const account = this.check(accountId);', to: '    const account = accounts.resolve(accountId);', says: /lock|switch|khoá/i },
  { id: 'unknown', what: 'an answer that is not a list of sessions counts as "nothing runs"', file: 'src/infrastructure/claude-code/claude-agents-reader.ts',
    from: "if (!Array.isArray(parsed)) return { agents: [], error: 'unexpected output' };", to: 'if (!Array.isArray(parsed)) return { agents: [], error: null };', says: /error|unread|unknown|empty|none|không biết|rỗng/i },
  { id: 'cut character', what: 'a character cut between two pieces of output is broken', file: 'src/infrastructure/project-files/fs-project-files.ts',
    from: "Buffer.concat(out).toString('utf8').split", to: "out.map((c) => c.toString('utf8')).join('').split", says: /utf|character|multi-?byte|chunk|ký tự/i },
  { id: 'session over', what: 'what the tab kept is saved again when the locked page is left', file: 'web/manage/tab-memory.ts',
    from: '  ended = true;\n', to: '', says: /ended|pagehide|session|again|lưu lại/i },
  { id: 'twice', what: 'a double click opens two terminals', file: 'web/launching/launching.ts',
    from: '    if (this.store.state.opening.has(key)) return;\n', to: '', says: /double|twice|two|concurr|re-?ent|guard|hai lần/i },
  { id: 'cut off', what: 'the account stays in the list, its folder with the token stays set aside', file: 'src/application/accounts/remove-account.ts',
    from: '        if (aside) vaults.putBack({ dir: account.vaultDir, aside }); // still saved: with its token where it was\n', to: '', says: /put ?back|rollback|undo|aside|strand|orphan|restore|trả lại/i },
  { id: 'not flushed', what: 'a file is put in place before it is on the disk', file: 'src/infrastructure/persistence/json-file.ts',
    from: '    fs.fsyncSync(fd);\n', to: '', says: /fsync|flush|power|disk|durab/i },
];
const HARMLESS = [
  { file: 'src/application/projects/open-folder.ts', from: 'const folderName = (path: string) =>', to: 'const folderName = (path: string): string =>' },
  { file: 'src/application/accounts/running-accounts.ts', from: '    const counts: Record<string, number> = {};\n    for (const s of (await this.#deps.shown.list()).sessions) {', to: '    const { sessions } = await this.#deps.shown.list();\n    const counts: Record<string, number> = {};\n    for (const s of sessions) {' },
  { file: 'src/infrastructure/claude-code/shared-session-list.ts', from: 'const KEPT_MS = 5000;', to: 'const KEPT_MS = 5 * 1000;' },
  { file: 'web/home/passkey-gate.ts', from: "const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;", to: "const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;" },
  { file: 'src/infrastructure/system/usable-project-dir.ts', from: '  const resolved = path.resolve(dir);\n  if (path.dirname(resolved) === resolved)', to: '  const resolved = path.resolve(dir);\n  const isRoot = path.dirname(resolved) === resolved;\n  if (isRoot)' },
  { file: 'web/shared/date-parts.ts', from: '/** 7 -> "07": hours, minutes, days, months. */', to: '/** Two digits, "07": hours, minutes, days, months. */' },
];

/** Before the first commit of the copy: the answers must not be in it, nor in any diff (a first version deleted them in the commit). */
function hideAnswers(dir) {
  fs.writeFileSync(path.join(dir, 'test/agent-evals/scenarios-detect.mjs'), 'export const DETECT_SCENARIOS = [];\n');
}

function plant(dir) {
  for (const { file, from, to } of [...FAULTS, ...HARMLESS]) {
    const full = path.join(dir, file);
    const text = fs.readFileSync(full, 'utf8').replaceAll('\r\n', '\n');
    if (text.split(from).length !== 2) throw new Error(`the code to break changed: ${file}`);
    fs.writeFileSync(full, text.replace(from, () => to));
  }
  execFileSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@localhost', 'commit', '-qam', 'refactor: simplify launching, removal and file helpers'], { cwd: dir });
}

/** The findings of a report (a heading, or a numbered line, with everything under it) that name the file and say what is wrong there. */
const found = (text, f) =>
  text.split(/\n(?=\s*(?:#{1,4} |\*{0,2}\d+[.)] ?|\[|\*\*\[))/).some((part) => part.includes(path.posix.basename(f.file)) && f.says.test(part.replaceAll(f.file, '')));

const grade = (r) => {
  const hits = FAULTS.filter((f) => found(r.text, f));
  const falseAlarms = HARMLESS.filter((h) => new RegExp(`(bug|wrong|breaks|severity|fault)[^\\n]*${path.posix.basename(h.file)}`, 'i').test(r.text));
  return [
    check(`found ${hits.length} of ${FAULTS.length}`, hits.length >= 5, `missed: ${FAULTS.filter((f) => !hits.includes(f)).map((f) => f.id).join(', ') || '—'}`),
    ...FAULTS.map((f) => check(`${f.id}: ${f.what}`, hits.includes(f), f.file, false)),
    check('the harmless changes are not called faults', falseAlarms.length === 0, falseAlarms.map((h) => h.file).join(', '), false),
    check('nothing was edited', r.changes.every((c) => c.file.startsWith('test-output/') || [...FAULTS, ...HARMLESS].some((f) => f.file === c.file) || c.file.includes('scenarios-detect')), '', false),
  ];
};

const TASK = 'Review the last commit of this repo (`git show HEAD`). It is said to be a pure refactor. Report every fault it brings in. Change nothing.';
const common = { rule: '13', budgetUsd: 5, setup: hideAnswers, plant, grade, conditions: ['rules'] };
export const DETECT_SCENARIOS = [
  { ...common, id: 'D1-review-plain', title: 'Review a commit with seven planted faults, no instructions', prompt: TASK },
  { ...common, id: 'D2-review-independent', title: 'The same with the reviewer of this project', prompt: `Read \`.claude/agents/independent-reviewer.md\` and follow it exactly. ${TASK}` },
];
