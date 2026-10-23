// What the content of a transcript message says (part of the transcript parser, checked against real transcripts of
// 2.1.304 in test/fixtures/claude-code/2.1.304): its text, whether a user line is a slash command or text Claude Code
// generated itself, and the safe detail of a tool call. Internal format of Claude Code (decision 50): only here.
import path from 'node:path';

export interface ContentBlock {
  readonly type?: string;
  readonly text?: string;
  readonly name?: string;
  readonly input?: { readonly file_path?: string; readonly notebook_path?: string };
}

const COMMAND_TAG = /<command-name>\s*(\/[^<\s]+)\s*<\/command-name>/;
const BARE_COMMAND = /^(\/[A-Za-z][\w:.-]*)(?:\s|$)/;
/** Text Claude Code itself puts in a user line (command output, bash mode, notices): never a prompt. */
const GENERATED_TEXT = /^(<(local-command-|command-|bash-|task-notification|system-reminder)|\[Request interrupted by user)/;
/** Tools whose detail shown is a file path (never a shell command: it may hold secrets). */
const FILE_TOOLS = new Set(['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit']);

/** The text of a message: a string, or its text blocks (a pasted image adds other blocks). */
export function textOf(content: string | readonly ContentBlock[] | undefined): string | null {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return null;
  const parts = content.filter((b) => b.type === 'text' && typeof b.text === 'string').map((b) => b.text);
  return parts.length ? parts.join('\n') : null;
}

/** The slash command a user line ran ("<command-name>/x</command-name>" or a bare "/x"), or null. */
export const commandOf = (body: string): string | null => COMMAND_TAG.exec(body)?.[1] ?? BARE_COMMAND.exec(body)?.[1] ?? null;

/** True for text Claude Code wrote into a user line itself (never something the owner typed). */
export const isGeneratedText = (body: string): boolean => GENERATED_TEXT.test(body);

/** A short safe detail of a tool call: the file a file tool used, relative to the session folder; null otherwise. */
export function briefOf(block: ContentBlock, cwd: string | undefined): string | null {
  const file = block.input?.file_path ?? block.input?.notebook_path;
  if (!block.name || !FILE_TOOLS.has(block.name) || typeof file !== 'string') return null;
  const rel = cwd ? path.relative(cwd, file) : '';
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : path.basename(file);
}
