// ConversationIndex in app.db (table `conversations`): one row per Claude Code transcript, a rebuildable
// cache. search_text is stored so the search is a LIKE over a few hundred rows (no full-text index needed).
import type { ConversationIndex, IndexedConversation } from '../../../application/ports/conversation-index.ts';
import type { ConversationSummary } from '../../../domain/conversation/conversation-summary.ts';
import { searchText } from '../../../domain/conversation/fold-facts.ts';
import type { SessionOrigin, UsageFact } from '../../../domain/conversation/transcript-fact.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface ConversationRow {
  readonly session_id: string;
  readonly file_path: string;
  readonly home_cwd: string | null;
  readonly home_cwd_key: string | null;
  readonly started_from: string | null;
  readonly first_command: string | null;
  readonly file_size: number;
  readonly file_mtime: number;
  readonly indexed_bytes: number;
  readonly last_usage: string | null;
  readonly format: string;
  readonly cc_version: string | null;
  readonly git_branch: string | null;
  readonly custom_title: string | null;
  readonly ai_title: string | null;
  readonly legacy_summary: string | null;
  readonly first_prompt: string | null;
  readonly last_prompt: string | null;
  readonly started_at: string | null;
  readonly last_activity_at: string | null;
  readonly prompts: number;
  readonly has_reply: number;
  readonly input_tokens: number;
  readonly output_tokens: number;
  readonly cache_write_tokens: number;
  readonly cache_read_tokens: number;
  readonly models: string;
  readonly reader_version: number;
}

const toSummary = (r: ConversationRow): ConversationSummary => ({
  sessionId: r.session_id,
  homeCwd: r.home_cwd,
  startedFrom: r.started_from as SessionOrigin | null,
  firstCommand: r.first_command,
  ccVersion: r.cc_version,
  branch: r.git_branch,
  customTitle: r.custom_title,
  aiTitle: r.ai_title,
  legacySummary: r.legacy_summary,
  firstPrompt: r.first_prompt,
  lastPrompt: r.last_prompt,
  startedAt: r.started_at,
  lastActivityAt: r.last_activity_at,
  prompts: r.prompts,
  hasReply: r.has_reply === 1,
  tokens: { input: r.input_tokens, output: r.output_tokens, cacheWrite: r.cache_write_tokens, cacheRead: r.cache_read_tokens },
  models: JSON.parse(r.models) as string[],
  lastUsage: r.last_usage ? (JSON.parse(r.last_usage) as UsageFact) : null,
});

const toIndexed = (r: ConversationRow): IndexedConversation => ({
  summary: toSummary(r),
  homeCwdKey: r.home_cwd_key,
  file: r.file_path,
  size: r.file_size,
  mtimeMs: r.file_mtime,
  indexedBytes: r.indexed_bytes,
  readable: r.format === 'known',
  readerVersion: r.reader_version,
});

/** LIKE pattern matching `text` literally (`\` escapes the wildcards). */
const literal = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

const UNDER = `
SELECT * FROM conversations
WHERE (home_cwd_key = $key OR home_cwd_key LIKE $below ESCAPE '\\') AND search_text LIKE $search ESCAPE '\\'
ORDER BY last_activity_at DESC, session_id`;

const SAVE = `
INSERT INTO conversations (session_id, file_path, home_cwd, home_cwd_key, started_from, first_command, file_size, file_mtime,
  indexed_bytes, last_usage, format, cc_version, git_branch, custom_title, ai_title, legacy_summary, first_prompt, last_prompt,
  search_text, started_at, last_activity_at, prompts, has_reply, input_tokens, output_tokens, cache_write_tokens,
  cache_read_tokens, models, reader_version)
VALUES ($sid, $file, $cwd, $cwdKey, $startedFrom, $firstCommand, $size, $mtime, $bytes, $lastUsage, $format, $version, $branch,
  $customTitle, $aiTitle, $legacySummary, $firstPrompt, $lastPrompt, $search, $startedAt, $lastActivityAt, $prompts, $hasReply,
  $input, $output, $cacheWrite, $cacheRead, $models, $readerVersion)
ON CONFLICT(session_id) DO UPDATE SET file_path = excluded.file_path, home_cwd = excluded.home_cwd,
  home_cwd_key = excluded.home_cwd_key, started_from = excluded.started_from, first_command = excluded.first_command,
  file_size = excluded.file_size, file_mtime = excluded.file_mtime, indexed_bytes = excluded.indexed_bytes,
  last_usage = excluded.last_usage, format = excluded.format, cc_version = excluded.cc_version,
  git_branch = excluded.git_branch, custom_title = excluded.custom_title, ai_title = excluded.ai_title,
  legacy_summary = excluded.legacy_summary, first_prompt = excluded.first_prompt, last_prompt = excluded.last_prompt,
  search_text = excluded.search_text, started_at = excluded.started_at, last_activity_at = excluded.last_activity_at,
  prompts = excluded.prompts, has_reply = excluded.has_reply, input_tokens = excluded.input_tokens,
  output_tokens = excluded.output_tokens, cache_write_tokens = excluded.cache_write_tokens,
  cache_read_tokens = excluded.cache_read_tokens, models = excluded.models, reader_version = excluded.reader_version`;

export class SqliteConversationIndex implements ConversationIndex {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  get(sessionId: string): IndexedConversation | null {
    const row = this.#db.get<ConversationRow>('SELECT * FROM conversations WHERE session_id = $sid', { sid: sessionId });
    return row ? toIndexed(row) : null;
  }

  under(folderKey: string, search = ''): IndexedConversation[] {
    const params = { key: folderKey, below: `${literal(folderKey)}/%`, search: `%${literal(search)}%` };
    return this.#db.all<ConversationRow>(UNDER, params).map(toIndexed);
  }

  files(): { sessionId: string; file: string }[] {
    return this.#db.all('SELECT session_id AS sessionId, file_path AS file FROM conversations');
  }

  save(c: IndexedConversation): void {
    const s = c.summary;
    this.#db.run(SAVE, {
      sid: s.sessionId,
      file: c.file,
      cwd: s.homeCwd,
      cwdKey: c.homeCwdKey,
      startedFrom: s.startedFrom,
      firstCommand: s.firstCommand,
      size: c.size,
      mtime: c.mtimeMs,
      bytes: c.indexedBytes,
      lastUsage: s.lastUsage ? JSON.stringify(s.lastUsage) : null,
      format: c.readable ? 'known' : 'unknown',
      version: s.ccVersion,
      branch: s.branch,
      customTitle: s.customTitle,
      aiTitle: s.aiTitle,
      legacySummary: s.legacySummary,
      firstPrompt: s.firstPrompt,
      lastPrompt: s.lastPrompt,
      search: searchText(s),
      startedAt: s.startedAt,
      lastActivityAt: s.lastActivityAt,
      prompts: s.prompts,
      hasReply: s.hasReply ? 1 : 0,
      input: s.tokens.input,
      output: s.tokens.output,
      cacheWrite: s.tokens.cacheWrite,
      cacheRead: s.tokens.cacheRead,
      models: JSON.stringify(s.models),
      readerVersion: c.readerVersion,
    });
  }

  remove(sessionIds: readonly string[]): void {
    if (sessionIds.length === 0) return;
    this.#db.run(`DELETE FROM conversations WHERE session_id IN (SELECT value FROM json_each($ids))`, { ids: JSON.stringify(sessionIds) });
  }
}
