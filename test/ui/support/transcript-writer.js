// Transcripts for UI tests, in the shape real Claude Code 2.1.304 writes (test/fixtures/claude-code/2.1.304): a typed
// prompt (origin human), Claude's reply with usage, an AI title. Written into the sandbox's live config the way
// Claude Code stores them (<config>/projects/<slug of the working folder>/<session id>.jsonl).
import fs from 'node:fs';
import path from 'node:path';
import { projectSlug } from '../../../src/infrastructure/claude-code/claude-project-dirs.ts';

/**
 * `turns`: [{ at: Date, prompt }]; `reply: false` = Claude never answered; `unknown: true` = a format the parser
 * does not know (Claude Code changed it).
 */
export function writeTranscript(liveDir, cwd, sessionId, turns, { title = null, branch = 'master', entrypoint = 'cli', reply = true, unknown = false } = {}) {
  const dir = path.join(liveDir, 'projects', projectSlug(cwd));
  fs.mkdirSync(dir, { recursive: true });
  const base = { cwd, gitBranch: branch, version: '2.1.304', entrypoint, sessionId, isSidechain: false };
  const lines = [];
  turns.forEach(({ at, prompt }, i) => {
    const ts = at.toISOString();
    if (unknown) {
      lines.push({ type: 'future-kind', timestamp: ts, sessionId });
      return;
    }
    lines.push({ ...base, type: 'user', uuid: `u${i}`, timestamp: ts, origin: { kind: 'human' }, promptSource: 'typed', message: { role: 'user', content: prompt } });
    if (reply) {
      const usage = { input_tokens: 10, output_tokens: 20, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
      lines.push({ ...base, type: 'assistant', uuid: `a${i}`, timestamp: ts, requestId: `r${i}`, message: { id: `m${i}`, model: 'claude-haiku-5-5', content: [{ type: 'text', text: 'ok' }], usage } });
    }
  });
  if (title) lines.push({ type: 'ai-title', aiTitle: title, sessionId });
  const file = path.join(dir, `${sessionId}.jsonl`);
  fs.writeFileSync(file, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const last = turns.at(-1)?.at ?? new Date();
  fs.utimesSync(file, last, last);
  return file;
}

/** A session id that sorts with `n` (any UUID is fine for Claude Code; readable ones help a failing test). */
export const sessionId = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
