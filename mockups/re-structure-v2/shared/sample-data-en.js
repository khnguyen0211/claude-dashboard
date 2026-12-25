// English sample data for v9–v13 of this round (owner, 22/11/2026: mockups in English, shared memory dropped).
// The shape render-helpers.js expects; exposes window.CAD. Every field maps to
// something the app really has (decision 66: @example.com, C:\Users\owner, generic projects). Figures are invented
// for the mockup only: account state + /usage limits (label, percent, resets), token usage from transcripts,
// projects (name, path, git branch, last opened, running sessions), conversations (title, last activity, turns,
// branch, source, running, starred, branchedFrom), turns (prompt, tools, Markdown answer), Source tree, Harness
// entries, running Claude Code processes (switch dialog). Not-yet-built features: `upcoming` (no figures).
window.CAD = {
  today: 'Sun, 22 Nov 2026',
  clock: '14:28',
  fetchedAt: '14:28',
  staleAt: '13:02',
  verifiedClaudeCode: '2.1.330',
  machine: 'C:\\Users\\owner\\.claude',

  accounts: [
    {
      id: 'work', name: 'Work', email: 'work@example.com', plan: 'Max 5x', state: 'active',
      session: { percent: 38, resets: '15:40', left: '1h 12m' },
      week: { percent: 61, resets: 'Thu 26 Nov · 09:00', left: '3d 18h' },
      extra: [{ label: 'Week · Opus', percent: 44, resets: 'Thu 26 Nov · 09:00' }],
      vault: 'C:\\Users\\owner\\.claude',
    },
    {
      id: 'personal', name: 'Personal', email: 'me@example.com', plan: 'Max 20x', state: 'ready',
      session: { percent: 91, resets: '15:05', left: '37m' },
      week: { percent: 88, resets: 'Mon 23 Nov · 21:00', left: '1d 6h' },
      extra: [{ label: 'Week · Opus', percent: 79, resets: 'Mon 23 Nov · 21:00' }],
      vault: 'C:\\Users\\owner\\.claude-personal',
    },
    {
      id: 'team', name: 'Team', email: 'team@example.com', plan: 'Team', state: 'ready',
      session: { percent: 64, resets: '16:10', left: '1h 42m' },
      week: { percent: 35, resets: 'Wed 25 Nov · 07:00', left: '2d 16h' },
      extra: [],
      vault: 'C:\\Users\\owner\\.claude-team',
    },
    {
      id: 'side', name: 'Side', email: 'side@example.com', plan: 'Pro', state: 'ready',
      session: null, // no 5-hour window started yet: "Start session" is offered
      week: { percent: 12, resets: 'Wed 25 Nov · 07:00', left: '2d 16h' },
      extra: [],
      vault: 'C:\\Users\\owner\\.claude-side',
    },
    {
      id: 'lab', name: 'Lab', email: 'lab@example.com', plan: 'Pro', state: 'disconnected',
      session: null, week: null, extra: [],
      vault: 'C:\\Users\\owner\\.claude-lab',
    },
  ],

  stateLabel: { active: 'Active', ready: 'Ready', disconnected: 'Disconnected', mismatch: 'Wrong account' },

  usage: {
    windows: [
      { key: 'today', label: 'Today', total: '2.41M', sessions: 7, responses: '642' },
      { key: '7d', label: '7 days', total: '18.6M', sessions: 41, responses: '4,380' },
      { key: '30d', label: '30 days', total: '52.3M', sessions: 163, responses: '15,912' },
    ],
    todayParts: [
      { label: 'Input', value: '182K' },
      { label: 'Output', value: '412K' },
      { label: 'Cache write', value: '1.82M' },
      { label: 'Cache read', value: '38.6M' },
    ],
    // Last 14 days, tokens excluding cache reads, in millions (0 = no activity that day)
    daily: [
      { d: '09/11', v: 3.1 }, { d: '10/11', v: 4.8 }, { d: '11/11', v: 0 }, { d: '12/11', v: 2.2 },
      { d: '13/11', v: 5.6 }, { d: '14/11', v: 6.1 }, { d: '15/11', v: 1.4 }, { d: '16/11', v: 0 },
      { d: '17/11', v: 3.9 }, { d: '18/11', v: 4.4 }, { d: '19/11', v: 2.7 }, { d: '20/11', v: 3.3 },
      { d: '21/11', v: 1.9 }, { d: '22/11', v: 2.41 },
    ],
    byModel: [
      { model: 'claude-opus-5-5', value: '11.2M', share: 60 },
      { model: 'claude-sonnet-5-5', value: '6.6M', share: 36 },
      { model: 'claude-haiku-5-5', value: '0.8M', share: 4 },
    ],
  },

  projects: [
    { id: 'sample-app', name: 'sample-app', path: 'C:\\Users\\owner\\code\\sample-app', branch: 'develop', pinned: true, last: 'Today 14:02', running: 2, color: 'clay' },
    { id: 'landing-site', name: 'landing-site', path: 'C:\\Users\\owner\\code\\landing-site', branch: 'main', pinned: true, last: 'Today 11:20', running: 1, color: 'moss' },
    { id: 'data-pipeline', name: 'data-pipeline', path: 'C:\\Users\\owner\\code\\data-pipeline', branch: 'feat/etl-retry', pinned: false, last: 'Yesterday 22:15', running: 0, color: 'sea' },
    { id: 'mobile-shop', name: 'mobile-shop', path: 'C:\\Users\\owner\\code\\mobile-shop', branch: 'develop', pinned: false, last: 'Fri 20 Nov', running: 0, color: 'sand' },
    { id: 'infra-scripts', name: 'infra-scripts', path: 'D:\\work\\infra-scripts', branch: null, pinned: false, last: 'Wed 18 Nov', running: 0, color: 'stone', missing: true },
    { id: 'notes-vault', name: 'notes-vault', path: 'C:\\Users\\owner\\Documents\\notes-vault', branch: 'main', pinned: false, last: '09 Nov', running: 0, color: 'sea' },
  ],

  // Recent conversations across projects, by last activity (never "guessed": decision 53)
  conversations: [
    { id: 'c1', project: 'sample-app', title: 'Fix expired refresh token after an account switch', at: '14:02', day: 'Today', turns: 18, branch: 'develop', source: 'Terminal', running: true, starred: true, via: 'work@example.com' },
    { id: 'c2', project: 'sample-app', title: 'Add a monthly revenue report page', at: '11:47', day: 'Today', turns: 9, branch: 'develop', source: 'VS Code', running: true, starred: false, via: 'work@example.com' },
    { id: 'c9', project: 'landing-site', title: 'Rebuild the hero and pricing table', at: '11:20', day: 'Today', turns: 12, branch: 'main', source: 'Terminal', running: true, starred: false, via: 'work@example.com' },
    { id: 'c3', project: 'sample-app', title: 'Write tests for the wallet checkout flow', at: '09:15', day: 'Today', turns: 23, branch: 'develop', source: 'Terminal', running: false, starred: false, via: 'me@example.com' },
    { id: 'c11', project: 'data-pipeline', title: 'Retry the S3 download step', at: '22:15', day: 'Yesterday', turns: 15, branch: 'feat/etl-retry', source: 'Terminal', running: false, starred: false, via: 'me@example.com' },
    { id: 'c4', project: 'sample-app', title: 'Refactor the orders module to ports & adapters', at: '21:40', day: 'Yesterday', turns: 41, branch: 'develop', source: 'Terminal', running: false, starred: true, via: 'me@example.com' },
    { id: 'c5', project: 'sample-app', title: 'Review PR #142: catalog cache layer', at: '16:05', day: 'Yesterday', turns: 6, branch: 'feat/catalog-cache', source: 'VS Code', running: false, starred: false, via: 'team@example.com' },
    { id: 'c6', project: 'sample-app', title: 'Fix the N+1 query on the orders list', at: '17:30', day: 'Fri 20 Nov', turns: 14, branch: 'develop', source: 'Terminal', running: false, starred: false, via: 'me@example.com', branchedFrom: { title: 'Refactor the orders module to ports & adapters', turn: 12 } },
    { id: 'c12', project: 'mobile-shop', title: 'Cart screen: shipping fee by region', at: '15:10', day: 'Fri 20 Nov', turns: 20, branch: 'develop', source: 'Terminal', running: false, starred: false, via: 'team@example.com' },
    { id: 'c10', project: 'landing-site', title: 'Contact form fails on Safari', at: '10:02', day: 'Fri 20 Nov', turns: 5, branch: 'main', source: 'Terminal', running: false, starred: false, via: 'side@example.com' },
    { id: 'c7', project: 'sample-app', title: 'Update the README deploy section', at: '08:44', day: 'Thu 19 Nov', turns: 3, branch: 'develop', source: 'Desktop', running: false, starred: false, via: 'work@example.com' },
    { id: 'c13', project: 'data-pipeline', title: 'Write the weekly report DAG', at: '20:12', day: 'Thu 19 Nov', turns: 9, branch: 'main', source: 'VS Code', running: false, starred: false, via: 'me@example.com' },
    { id: 'c8', project: 'sample-app', title: 'Debug the build on Node 24', at: '13:20', day: 'Tue 17 Nov', turns: 11, branch: 'develop', source: 'Terminal', running: false, starred: false, via: 'work@example.com' },
  ],

  // The open conversation (c1): its last turns, oldest first (18 turns, 3 shown)
  openConversation: 'c1',
  olderTurns: 15,
  turns: [
    {
      n: 16,
      at: '13:41',
      prompt: 'After switching accounts while a session runs, the next turn returns 401. Find the cause.',
      tools: [
        { kind: 'Read', target: 'src/auth/token-store.ts' },
        { kind: 'Grep', target: '"refreshToken" in src/' },
        { kind: 'Read', target: 'src/auth/session-client.ts' },
      ],
      answer: [
        { p: 'Cause: `SessionClient` reads the **refresh token** once at startup and keeps it in memory. After a switch the token on disk changes, but the client still sends the old one, so the server returns 401.' },
        { list: ['Option 1: restart the client after every switch (simple, loses state).', 'Option 2: re-read the token on 401 and retry exactly once.'] },
        { p: 'I suggest option 2: it does not interrupt the running turn.' },
      ],
    },
    {
      n: 17,
      at: '13:52',
      prompt: 'Go with option 2 and add a test for a token that changes mid-session.',
      tools: [
        { kind: 'Edit', target: 'src/auth/session-client.ts', diff: '+18 −6' },
        { kind: 'Write', target: 'test/auth/session-client.test.ts', diff: '+64' },
        { kind: 'Bash', target: 'npm test -- test/auth', result: '12 passed' },
      ],
      answer: [
        { p: 'Updated `SessionClient.request()`: on 401 it re-reads the token from disk and retries **once**; a second 401 fails as before.' },
        { code: 'ts', text: "if (res.status === 401 && !retried) {\n  this.#token = await this.#store.read();\n  return this.request(req, { retried: true });\n}" },
      ],
    },
    {
      n: 18,
      at: '14:02',
      prompt: 'Run the whole test suite and summarise.',
      tools: [{ kind: 'Bash', target: 'npm test', result: '214 passed · 0 failed' }],
      answer: [
        { table: { head: ['Suite', 'Result', 'Time'], rows: [['Unit', '182 passed', '6.1 s'], ['Characterization', '32 passed', '11.4 s']] } },
        { p: 'All green. `session-client.ts` and the new test file are ready to commit.' },
      ],
    },
  ],

  // Source tab of sample-app: the visible part of the tree + the open file
  tree: [
    { name: '.claude', type: 'dir', depth: 0, tag: 'Harness' },
    { name: 'docs', type: 'dir', depth: 0 },
    { name: 'src', type: 'dir', depth: 0, open: true },
    { name: 'auth', type: 'dir', depth: 1, open: true },
    { name: 'session-client.ts', type: 'file', depth: 2, selected: true },
    { name: 'token-store.ts', type: 'file', depth: 2 },
    { name: 'orders', type: 'dir', depth: 1 },
    { name: 'payments', type: 'dir', depth: 1 },
    { name: 'app.ts', type: 'file', depth: 1 },
    { name: 'test', type: 'dir', depth: 0 },
    { name: 'CLAUDE.md', type: 'file', depth: 0, tag: 'Harness' },
    { name: 'package.json', type: 'file', depth: 0 },
    { name: 'README.md', type: 'file', depth: 0 },
    { name: 'tsconfig.json', type: 'file', depth: 0 },
  ],
  openFile: {
    path: 'src/auth/session-client.ts',
    size: '3.2 KB',
    lines: [
      "// Sends API requests with the machine's current token; re-reads it once on 401.",
      "import type { TokenStore } from './token-store.ts';",
      '',
      'export class SessionClient {',
      '  readonly #store: TokenStore;',
      '  #token: string | null = null;',
      '',
      '  constructor(store: TokenStore) {',
      '    this.#store = store;',
      '  }',
      '',
      '  async request(req: Request, { retried = false } = {}): Promise<Response> {',
      '    this.#token ??= await this.#store.read();',
      "    const res = await fetch(req, { headers: { authorization: `Bearer ${this.#token}` } });",
      '    if (res.status === 401 && !retried) {',
      '      this.#token = await this.#store.read();',
      '      return this.request(req, { retried: true });',
      '    }',
      '    return res;',
      '  }',
      '}',
    ],
  },

  // Harness tab of sample-app (what Claude Code loads for this project)
  harness: [
    { group: 'Instructions', items: [{ name: 'CLAUDE.md', meta: '42 lines' }, { name: 'AGENTS.md', meta: '118 lines' }] },
    { group: 'Rules', items: [{ name: 'frontend.md', meta: 'web/**' }, { name: 'tests.md', meta: 'test/**' }, { name: 'payments.md', meta: 'src/payments/**' }] },
    { group: 'Skills', items: [{ name: 'release-notes', meta: 'SKILL.md' }, { name: 'db-migration', meta: 'SKILL.md' }] },
    { group: 'Agents', items: [{ name: 'code-reviewer', meta: 'opus' }, { name: 'test-writer', meta: 'sonnet' }] },
    { group: 'Commands', items: [{ name: '/deploy-preview', meta: '1 arg' }, { name: '/changelog', meta: '' }] },
    { group: 'Settings', items: [{ name: 'settings.json', meta: '2 hooks · 14 permissions' }, { name: 'settings.local.json', meta: 'local overrides' }] },
  ],
  harnessPreview: {
    name: 'CLAUDE.md',
    lines: [
      '# sample-app',
      '',
      'Shop backend (Node 24, TypeScript). Read README.md first.',
      '',
      '## Rules',
      '- Never log payment tokens.',
      '- Tests first for bugs: `npm test -- <file>`.',
      '- Payments go through `src/payments/gateway.ts` only.',
    ],
  },

  // Claude Code processes a switch will close (the owner sees the list first: AGENTS.md rule 4)
  running: [
    { pid: 14820, kind: 'Terminal', label: 'claude', since: '10:42' },
    { pid: 9312, kind: 'VS Code', label: 'Claude Code extension', since: '11:47' },
    { pid: 21644, kind: 'Terminal', label: 'claude', since: '11:20' },
  ],

  // The real switch steps (saga with journal), for any view that shows the switch happening
  switchSteps: [
    'Close 3 Claude Code processes',
    'Journal: snapshot ~/.claude',
    'Move Work token → vault .claude-work',
    'Move Personal token → ~/.claude',
    'Verify identity: me@example.com',
  ],

  // Features on the roadmap (no figures: only their place in the structure)
  upcoming: [
    { id: 'terminal', label: 'Terminal', note: 'Claude Code running inside the page' },
    { id: 'handbook', label: 'Handbook', note: 'New Claude Code handbook' },
    { id: 'backup', label: 'Backup', note: 'Back up vaults and app data' },
  ],
};
