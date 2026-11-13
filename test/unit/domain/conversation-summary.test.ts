// The conversation domain: excerpts, folding facts (incremental = one pass, for ANY split), the title and
// visibility rules mirrored from Claude Code (decision 48), and what may be done in each state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptySummary } from '../../../src/domain/conversation/conversation-summary.ts';
import { conversationTitle, isListed } from '../../../src/domain/conversation/conversation-rules.ts';
import {
  allowedConversationActions,
  assertConversationAllowed,
  conversationState,
  openAs,
  type ConversationState,
  type IfRunning,
} from '../../../src/domain/conversation/conversation-policy.ts';
import { excerpt } from '../../../src/domain/conversation/excerpt.ts';
import { foldFacts, searchText } from '../../../src/domain/conversation/fold-facts.ts';
import type { TranscriptFact } from '../../../src/domain/conversation/transcript-fact.ts';

const meta = (at: string, extra: Partial<Extract<TranscriptFact, { kind: 'meta' }>> = {}): TranscriptFact => ({
  kind: 'meta',
  at,
  cwd: 'C:\\work\\app',
  branch: 'main',
  version: '2.1.304',
  startedFrom: 'terminal',
  ...extra,
});
const usage = (key: string, output: number): TranscriptFact => ({
  kind: 'usage',
  key,
  model: 'claude-haiku',
  input: 10,
  output,
  cacheWrite: 1,
  cacheRead: 2,
});

/** A conversation with every kind of fact, including one message whose usage repeats on 3 lines. */
const FACTS: TranscriptFact[] = [
  meta('2026-10-20T10:00:00Z'),
  { kind: 'prompt', at: '2026-10-20T10:00:00Z', text: 'Sửa lỗi   đăng nhập\n\ntrên trang chủ' },
  meta('2026-10-20T10:00:05Z', { branch: 'fix-login' }),
  { kind: 'reply', at: '2026-10-20T10:00:05Z', messageId: 'm1', text: 'Tôi xem' },
  usage('m1:r1', 5),
  { kind: 'tool', at: '2026-10-20T10:00:06Z', messageId: 'm1', name: 'Read', brief: 'src/login.ts' },
  usage('m1:r1', 7),
  usage('m1:r1', 9),
  { kind: 'aiTitle', text: 'Fix login' },
  { kind: 'command', at: '2026-10-20T10:01:00Z', name: '/usage' },
  { kind: 'prompt', at: '2026-10-20T10:02:00Z', text: 'Chạy test' },
  usage('m2:r2', 3),
  { kind: 'compact', at: '2026-10-20T10:03:00Z' },
  { kind: 'aiTitle', text: 'Fix the login page' },
  meta('2026-10-20T10:04:00Z', { cwd: 'C:\\work\\app\\sub', branch: 'fix-login', version: '2.1.305' }),
];

test('excerpt: one line, controls removed, cut by code points with …, empty -> null', () => {
  assert.equal(excerpt('  a\n\tb\u0007  c '), 'a b c');
  assert.equal(excerpt(' \n '), null);
  assert.equal(excerpt('x'.repeat(301)), `${'x'.repeat(299)}…`);
  assert.equal(excerpt('😀'.repeat(5), 3), '😀😀…'); // never half a surrogate pair
});

test('fold: first / last values, counts, replies, and a usage repeated on consecutive lines counted once (last wins)', () => {
  const s = foldFacts(emptySummary('sid'), FACTS);
  assert.equal(s.homeCwd, 'C:\\work\\app');
  assert.equal(s.branch, 'fix-login');
  assert.equal(s.ccVersion, '2.1.305');
  assert.equal(s.startedAt, '2026-10-20T10:00:00Z');
  assert.equal(s.lastActivityAt, '2026-10-20T10:04:00Z');
  assert.equal(s.firstPrompt, 'Sửa lỗi đăng nhập trên trang chủ');
  assert.equal(s.lastPrompt, 'Chạy test');
  assert.equal(s.prompts, 2);
  assert.equal(s.hasReply, true);
  assert.equal(s.firstCommand, null, 'a command after the first prompt does not open the session');
  assert.equal(s.aiTitle, 'Fix the login page');
  assert.deepEqual(s.tokens, { input: 20, output: 12, cacheWrite: 2, cacheRead: 4 });
  assert.deepEqual(s.models, ['claude-haiku']);
});

test('fold: incremental = one pass, whatever the split (two pieces, then one fact at a time)', () => {
  const once = foldFacts(emptySummary('sid'), FACTS);
  for (let cut = 0; cut <= FACTS.length; cut++) {
    const twice = foldFacts(foldFacts(emptySummary('sid'), FACTS.slice(0, cut)), FACTS.slice(cut));
    assert.deepEqual(twice, once, `split at ${cut}`);
  }
  assert.deepEqual(
    FACTS.reduce((s, f) => foldFacts(s, [f]), emptySummary('sid')),
    once,
  );
});

test('title follows /resume: name > AI title > summary > first prompt; null when nothing', () => {
  const base = foldFacts(emptySummary('sid'), [{ kind: 'prompt', at: null, text: 'first' }]);
  assert.equal(conversationTitle(base), 'first');
  assert.equal(conversationTitle({ ...base, legacySummary: 'summary' }), 'summary');
  assert.equal(conversationTitle({ ...base, legacySummary: 'summary', aiTitle: 'ai' }), 'ai');
  assert.equal(conversationTitle({ ...base, aiTitle: 'ai', customTitle: 'mine' }), 'mine');
  assert.equal(conversationTitle(emptySummary('sid')), null);
});

test('listed like /resume: claude -p / SDK sessions and sessions opened with /loop are left out', () => {
  const opened = (facts: TranscriptFact[]) => foldFacts(emptySummary('sid'), facts);
  assert.equal(isListed(opened([meta('t'), { kind: 'prompt', at: 't', text: 'hi' }])), true);
  assert.equal(isListed(opened([meta('t', { startedFrom: 'vscode' }), { kind: 'prompt', at: 't', text: 'hi' }])), true);
  assert.equal(isListed(opened([meta('t', { startedFrom: 'script' })])), false);
  assert.equal(
    isListed(
      opened([
        { kind: 'command', at: 't', name: '/loop' },
        { kind: 'prompt', at: 't', text: 'x' },
      ]),
    ),
    false,
  );
  assert.equal(
    isListed(
      opened([
        { kind: 'prompt', at: 't', text: 'x' },
        { kind: 'command', at: 't', name: '/loop' },
      ]),
    ),
    true,
  );
});

test('nothing to name it by (no name, AI title, summary or prompt) = left out (decision 53), unless the format is unknown', () => {
  const opened = (facts: TranscriptFact[]) => foldFacts(emptySummary('sid'), facts);
  const onlyUsage = opened([meta('t'), { kind: 'command', at: 't', name: '/usage' }]);
  assert.equal(isListed(onlyUsage), false);
  assert.equal(isListed(opened([meta('t'), { kind: 'customTitle', text: 'đặt tên' }, { kind: 'command', at: 't', name: '/clear' }])), true);
  assert.equal(isListed(opened([meta('t')]), false), true, 'unreadable: still listed, it can be resumed (decision 50)');
});

test('search text: titles and prompts, lower case, without diacritics', () => {
  assert.equal(searchText(foldFacts(emptySummary('sid'), FACTS)), 'fix the login page sua loi dang nhap tren trang chu chay test');
});

test('policy: state from reply / running / format; resume never blocked by an unknown format (decision 50)', () => {
  const answered = foldFacts(emptySummary('sid'), FACTS);
  const silent = emptySummary('sid');
  assert.equal(conversationState(answered, true, null), 'ready');
  assert.equal(conversationState(silent, true, null), 'no-reply');
  assert.equal(conversationState(answered, false, null), 'unreadable');
  assert.equal(conversationState(answered, true, 'interactive'), 'running');
  assert.equal(conversationState(answered, true, 'background'), 'running-background');
  assert.deepEqual(allowedConversationActions('unreadable'), ['resume', 'fork', 'star', 'hide']); // no turns to branch after
  assert.deepEqual(allowedConversationActions('running-background'), ['fork', 'turnBranch', 'star', 'hide']);
  // plans/09 §4.3: a turn branch writes a NEW file, so a running (even background) one can be branched; no-reply cannot
  assert.deepEqual(allowedConversationActions('ready'), ['resume', 'fork', 'turnBranch', 'star', 'hide']);
  assert.deepEqual(allowedConversationActions('running'), ['resume', 'fork', 'turnBranch', 'star', 'hide']);
  assert.throws(() => assertConversationAllowed('no-reply', 'turnBranch'), { code: 'CONVERSATION_ACTION_NOT_ALLOWED' });
  assert.throws(() => assertConversationAllowed('unreadable', 'turnBranch'), { code: 'CONVERSATION_ACTION_NOT_ALLOWED' });
  assert.throws(() => assertConversationAllowed('no-reply', 'resume'), { code: 'CONVERSATION_ACTION_NOT_ALLOWED' });
  assertConversationAllowed('ready', 'star');
});

test('opening (decision 38): a running one asks before a resume, a background one only copies, no-reply opens nothing', () => {
  const opens = (state: ConversationState, requested: 'resume' | 'fork', ifRunning: IfRunning | null = null) => {
    try {
      return openAs(state, requested, ifRunning);
    } catch (err) {
      return (err as { code: string }).code;
    }
  };
  assert.deepEqual(
    [opens('ready', 'resume'), opens('ready', 'fork'), opens('unreadable', 'resume'), opens('ready', 'resume', 'fork')],
    ['resume', 'fork', 'resume', 'resume'],
    'not running: the answer to the question is ignored',
  );
  assert.deepEqual(
    [opens('running', 'resume'), opens('running', 'resume', 'open'), opens('running', 'resume', 'fork'), opens('running', 'fork')],
    ['CONVERSATION_RUNNING', 'resume', 'fork', 'fork'],
  );
  assert.deepEqual(
    [opens('running-background', 'resume', 'open'), opens('running-background', 'fork')],
    ['CONVERSATION_RUNNING_BACKGROUND', 'fork'],
  );
  assert.deepEqual(
    [opens('no-reply', 'resume'), opens('no-reply', 'fork')],
    ['CONVERSATION_ACTION_NOT_ALLOWED', 'CONVERSATION_ACTION_NOT_ALLOWED'],
  );
});
