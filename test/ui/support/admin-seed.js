// What the UI tests of "Hải đăng" (plan 11) show: accounts in every state, projects with conversations (running, starred, long
// titles, one without its folder), and limit readings of the past days. All sample data (decision 66).
import fs from 'node:fs';
import path from 'node:path';
import { SqliteUsageLimitHistory } from '../../../src/infrastructure/persistence/sqlite/sqlite-usage-limit-history.ts';
import { sessionId, writeTranscript } from './transcript-writer.js';

export const USAGE = [
  'Current session: 48% used · 2h 10m of 5h · resets 1:50pm (Asia/Ho_Chi_Minh)',
  'Current week (all models): 91% used · day 6 of 7 · resets Jan 3, 9am (Asia/Ho_Chi_Minh)',
  'Current week (Opus): 12% used · day 6 of 7 · resets Jan 3, 9am (Asia/Ho_Chi_Minh)',
  '',
  "What's contributing to your usage?",
  'Approximate · sessions on this machine only · shares overlap',
  '',
  'Last 24h · 100 requests · 2 sessions',
  '  80%  Start fresh when you switch tasks · run /clear',
  '  Top MCP servers: playwright 4%',
  '',
  'Last 7d · 9977 requests · 70 sessions',
  '  81%  Start fresh when you switch tasks · run /clear',
  String.raw`  21%  Trim ~\work\a-project-with-a-rather-long-folder-name\sample-app\AGENTS.md · 5k tokens per request`,
  '  Top skills: /ui-ux-pro-max 4%, /new-plan 3%',
  '  Top MCP servers: a-server-with-a-really-long-name-to-check-wrapping 1%',
].join('\n');

export const ACCOUNTS = {
  active: { id: 'a', uuid: 'uuid-a', email: 'work.demo@example.com', active: true },
  ready: { id: 'b', uuid: 'uuid-b', email: 'personal.demo@example.com' },
  long: { id: 'c', uuid: 'uuid-c-with-a-very-long-display-name-that-keeps-going-and-going', email: 'a.very.long.email.address.for.testing.layout@a-really-long-company-domain.example.com' },
  disconnected: { id: 'd', uuid: 'uuid-d', email: 'side.demo@example.com', loggedIn: false },
  mismatch: { id: 'e', uuid: 'uuid-e', email: 'lab.demo@example.com', loginAs: 'uuid-z', loginEmail: 'someone.else@example.com' },
};

const HOUR = 3600_000;
const ago = (hours) => new Date(Date.now() - hours * HOUR);
export const S = (n) => sessionId(n);

/** Limit readings of an account: two session windows today, the week filling up. */
export function seedHistory(sandbox, id) {
  const history = new SqliteUsageLimitHistory(sandbox.db());
  const read = (hoursAgo, session, sessionReset, week) =>
    history.record(id, {
      fetchedAt: ago(hoursAgo).toISOString(),
      limits: [
        { label: 'Current session', kind: 'session', scope: null, percent: session, resetsText: null, resetsAt: ago(sessionReset).toISOString() },
        { label: 'Current week (all models)', kind: 'week', scope: 'all models', percent: week, resetsText: null, resetsAt: ago(-30).toISOString() },
      ],
    });
  [[110, 20, 108, 12], [90, 60, 88, 30], [60, 35, 57, 48], [20, 15, 17, 61], [18, 70, 17, 74], [3, 10, -2, 80], [1, 48, -2, 91]].forEach((r) => read(...r));
}

/**
 * Three projects: "sample-app" (12 conversations), "landing-site" (1), "old-site" (its folder is gone).
 * Returns their ids by name.
 */
export async function seedProjects(app, sandbox) {
  const ids = {};
  const add = async (name) => {
    const dir = path.join(sandbox.home, 'work', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `# ${name}\n`);
    const res = await app.post('/api/projects', { path: dir, name });
    if (res.status !== 200) throw new Error(`seed ${name}: ${res.status} ${JSON.stringify(res.body)}`);
    ids[name] = res.body.id;
    return dir;
  };
  const live = sandbox.live.dir;
  const sample = await add('sample-app');
  const turn = (h, prompt, more = {}) => ({ at: ago(h), prompt, ...more });
  writeTranscript(live, sample, S(1), [turn(3, 'Thêm bảng'), turn(0.3, 'Sắp xếp theo cột', { answer: 'Xong.\n\n## Đã đổi\n- `table.ts`\n\n```ts\nsort(rows);\n```', tools: ['Read', 'Edit'] })], { title: 'Bảng conversation: lọc và sắp xếp', branch: 'develop' });
  writeTranscript(live, sample, S(2), [turn(5, 'x')], { title: 'Một tiêu đề rất dài để xem dòng có bị cắt gọn bằng dấu ba chấm hay không, kể cả trên điện thoại', branch: 'feature/a-very-long-branch-name-to-cut' });
  writeTranscript(live, sample, S(3), [turn(26, 'Sửa lỗi')], { title: 'Sửa lỗi đăng nhập', entrypoint: 'claude-vscode' });
  for (let i = 4; i <= 12; i++) writeTranscript(live, sample, S(i), [turn(24 * i, 'việc')], { title: `Việc cũ số ${i}` });
  const landing = await add('landing-site');
  writeTranscript(live, landing, S(20), [turn(9, 'Trang chủ')], { title: 'Trang chủ mới', branch: 'main' });
  const old = await add('old-site');
  for (const id of [ids['sample-app'], ids['landing-site']]) {
    for (let i = 0; i < 60; i++) {
      const list = (await app.get(`/api/projects/${id}/conversations`)).body;
      if (!list.indexing && list.items.length) break;
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  await app.post(`/api/projects/${ids['sample-app']}/conversations/${S(3)}/mark`, { starred: true });
  fs.rmSync(old, { recursive: true, force: true });
  return ids;
}

/** Accounts, projects and readings of an ordinary day. */
export async function seedDay(app, sandbox, accounts = [ACCOUNTS.active, ACCOUNTS.ready, ACCOUNTS.long, ACCOUNTS.disconnected, ACCOUNTS.mismatch]) {
  sandbox.seed(accounts);
  const ids = await seedProjects(app, sandbox);
  for (const id of ['a', 'b']) if (accounts.some((x) => x.id === id)) seedHistory(sandbox, id);
  return ids;
}
