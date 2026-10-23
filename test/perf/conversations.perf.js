// Manual (plans/05 §10, step 8.1): the conversation index and turn reader against their budgets, with the real
// adapters (file reader, parser, SQLite) on a throwaway folder — never the owner's state, never a real Claude.
//   node --disable-warning=ExperimentalWarning test/perf/conversations.perf.js
// Builds a 54 MB transcript (tool results of 40 KB, like real ones) + 299 copies of a real 2.1.304 transcript, then
// measures: first index (and how long other work waits meanwhile), a re-scan of unchanged files, the list of 300
// rows, the first / next page of turns of the 54 MB file, extra memory. Exit code 1 when a budget is exceeded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConversationIndexer } from '../../src/application/conversations/conversation-indexer.ts';
import { ConversationQueries } from '../../src/application/conversations/conversation-queries.ts';
import { Project } from '../../src/domain/project/project.ts';
import { ClaudeConfigLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectSlug } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { FsTranscriptStore } from '../../src/infrastructure/claude-code/conversations/fs-transcript-store.ts';
import { TranscriptLineParser } from '../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { FsProjectFolders } from '../../src/infrastructure/claude-code/fs-project-folders.ts';
import { MIGRATIONS } from '../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteConversationIndex } from '../../src/infrastructure/persistence/sqlite/sqlite-conversation-index.ts';
import { SqliteConversationMarks } from '../../src/infrastructure/persistence/sqlite/sqlite-conversation-marks.ts';
import { SqliteDatabase } from '../../src/infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteLaunchLog } from '../../src/infrastructure/persistence/sqlite/sqlite-launch-log.ts';
import { SqliteProjectRepository } from '../../src/infrastructure/persistence/sqlite/sqlite-project-repository.ts';

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'claude-code', '2.1.304');
const BIG_MB = 54;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-perf-'));
const home = path.join(tmp, 'home');
const project = path.join(tmp, 'work', 'app');
const projectsDir = path.join(home, '.claude', 'projects');
const slugDir = path.join(projectsDir, projectSlug(project));
fs.mkdirSync(project, { recursive: true });
fs.mkdirSync(slugDir, { recursive: true });

/** A transcript of `mb` MB shaped like real ones: prompt, tool call, a 40 KB tool result, an answer; one tree. */
function writeBig(sid, mb) {
  const base = { isSidechain: false, cwd: project, sessionId: sid, version: '2.1.304', gitBranch: 'main', entrypoint: 'cli' };
  const out = fs.openSync(path.join(slugDir, `${sid}.jsonl`), 'w');
  const output = 'x'.repeat(40_000);
  let parentUuid = null;
  let bytes = 0;
  for (let i = 0; bytes < mb * 1024 * 1024; i++) {
    const at = new Date(Date.UTC(2026, 9, 1) + i * 60_000).toISOString();
    const usage = { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    const lines = [
      { ...base, parentUuid, type: 'user', uuid: `p${i}`, timestamp: at, origin: { kind: 'human' }, promptSource: 'typed', message: { role: 'user', content: `Bước ${i}: sửa tiếp` } },
      { ...base, parentUuid: `p${i}`, type: 'assistant', uuid: `t${i}`, timestamp: at, requestId: `r${i}`, message: { id: `m${i}`, model: 'claude-haiku-5-5', content: [{ type: 'tool_use', id: `u${i}`, name: 'Bash', input: { command: 'npm test' } }], usage } },
      { ...base, parentUuid: `t${i}`, type: 'user', uuid: `r${i}`, timestamp: at, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: `u${i}`, content: output }] }, toolUseResult: { stdout: output } },
      { ...base, parentUuid: `r${i}`, type: 'assistant', uuid: `a${i}`, timestamp: at, requestId: `ra${i}`, message: { id: `ma${i}`, model: 'claude-haiku-5-5', content: [{ type: 'text', text: `Xong bước ${i}. ${'Giải thích. '.repeat(60)}` }], usage } },
    ];
    parentUuid = `a${i}`;
    const text = `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`;
    fs.writeSync(out, text);
    bytes += Buffer.byteLength(text);
  }
  fs.closeSync(out);
}

function writeCopies(n) {
  const template = fs.readFileSync(path.join(FIXTURES, fs.readdirSync(FIXTURES).find((f) => f.startsWith('root-tools-'))), 'utf8');
  const esc = (p) => JSON.stringify(p).slice(1, -1);
  const text = template.split(esc('C:\\fixture\\project')).join(esc(project));
  for (let i = 0; i < n; i++) fs.writeFileSync(path.join(slugDir, `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111.jsonl`), text);
}

const BIG = 'b1b1b1b1-0000-4000-8000-000000000054';
writeBig(BIG, BIG_MB);
writeCopies(299);

const db = SqliteDatabase.open(path.join(tmp, 'app.db'), MIGRATIONS);
const projects = new SqliteProjectRepository(db);
const at = new Date().toISOString();
projects.save(new Project({ id: 'p-0000feed', name: 'perf', path: project, color: '#c96442', pinned: false, createdAt: at, updatedAt: at }));
const folders = new FsProjectFolders(() => new ClaudeConfigLayout(home));
const transcripts = new FsTranscriptStore(() => projectsDir, TranscriptLineParser.load());
const index = new SqliteConversationIndex(db);
const marks = new SqliteConversationMarks(db);
const indexer = new ConversationIndexer({ projects, folders, transcripts, index, marks });
const running = { bySessionId: async () => new Map() };
const accounts = { findById: () => null };
const queries = new ConversationQueries({ projects, folders, index, marks, running, launches: new SqliteLaunchLog(db), accounts, indexer, transcripts });

const ms = async (fn) => {
  const start = performance.now();
  await fn();
  return performance.now() - start;
};
/** The longest time a 10 ms timer waited while `fn` ran: how long another request would have waited. */
async function withLag(fn) {
  let worst = 0;
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    worst = Math.max(worst, now - last - 10);
    last = now;
  }, 10);
  const took = await ms(fn);
  clearInterval(timer);
  return { took, lag: worst };
}

global.gc?.();
const memBefore = process.memoryUsage().rss;
const heapBefore = process.memoryUsage().heapUsed;
const first = await withLag(() => indexer.refresh('p-0000feed'));
const rescan = await ms(() => indexer.refresh('p-0000feed'));
const list = await ms(() => queries.list('p-0000feed'));
const rows = (await queries.list('p-0000feed')).items.length;
const firstPage = await withLag(() => queries.read('p-0000feed', BIG));
const nextPage = await ms(() => queries.read('p-0000feed', BIG));
global.gc?.();
const extraMb = (process.memoryUsage().rss - memBefore) / 1024 / 1024;
const keptMb = (process.memoryUsage().heapUsed - heapBefore) / 1024 / 1024; // what the caches really keep
const bigMb = fs.statSync(path.join(slugDir, `${BIG}.jsonl`)).size / 1024 / 1024;

const results = [
  ['Index lần đầu (54 MB + 299 file)', first.took, 1500, 'ms'],
  ['  request khác phải chờ tối đa', first.lag, 50, 'ms'],
  ['Quét lại 300 file không đổi', rescan, 100, 'ms'],
  [`GET …/conversations (${rows} dòng)`, list, 200, 'ms'],
  ['Trang lượt đầu, file 54 MB', firstPage.took, 1000, 'ms'],
  ['  request khác phải chờ tối đa', firstPage.lag, 50, 'ms'],
  ['Trang lượt lần sau', nextPage, 100, 'ms'],
  ['Bộ nhớ thêm (RSS)', extraMb, 30, 'MB'],
  ['  trong đó heap còn giữ (sau GC)', keptMb, 30, 'MB'],
];
console.log(`File lớn: ${bigMb.toFixed(1)} MB · Node ${process.version}`);
for (const [what, value, budget, unit] of results)
  console.log(`${value <= budget ? 'OK  ' : 'OVER'} ${what.padEnd(36)} ${value.toFixed(1).padStart(8)} ${unit}  (≤ ${budget} ${unit})`);
db.close();
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
process.exitCode = results.every(([, value, budget]) => value <= budget) ? 0 : 1;
