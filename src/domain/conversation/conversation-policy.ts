// What may be done with a conversation in its state (like ProjectPolicy / AccountPolicy): the API returns
// `allowedActions` with every conversation, the UI renders from them, use cases assert here.
//   ready              = Claude answered at least once
//   no-reply           = only local commands ran (/usage…): resuming it would open an empty session
//   running            = an interactive Claude Code process has it open: resuming asks first (decision 38)
//   running-background = a background session (`claude --bg`) runs it: resuming with our flags makes Claude
//                        Code exit with status 1 (docs "Manage sessions"), only a copy can be opened
//   unreadable         = the transcript format is unknown: no title / turns, but resume and fork only need
//                        the session id, so they stay allowed (decision 50)
// turnBranch (plans/09 §4.3) = a new conversation cut after one of its turns: it writes a NEW file, never the running one,
// so a running (even background) conversation can be branched; no-reply has no turn, unreadable shows none to choose.
// A refused action is CONVERSATION_ACTION_NOT_ALLOWED (e.g. resuming a no-reply one), the same for every action.
import { DomainError } from '../shared/domain-error.ts';
import type { ConversationSummary } from './conversation-summary.ts';

export type ConversationState = 'ready' | 'no-reply' | 'running' | 'running-background' | 'unreadable';
export type ConversationAction = 'resume' | 'fork' | 'turnBranch' | 'star' | 'hide';
/** How Claude Code runs the session right now, from `claude agents --json`; null = not running. */
export type RunningKind = 'interactive' | 'background' | null;

const ALLOWED: { readonly [S in ConversationState]: readonly ConversationAction[] } = {
  ready: ['resume', 'fork', 'turnBranch', 'star', 'hide'],
  running: ['resume', 'fork', 'turnBranch', 'star', 'hide'],
  'running-background': ['fork', 'turnBranch', 'star', 'hide'],
  'no-reply': ['star', 'hide'],
  unreadable: ['resume', 'fork', 'star', 'hide'],
};

export function conversationState(s: ConversationSummary, readable: boolean, running: RunningKind): ConversationState {
  if (running === 'background') return 'running-background';
  if (running === 'interactive') return 'running';
  if (!readable) return 'unreadable';
  return s.hasReply ? 'ready' : 'no-reply';
}

export const allowedConversationActions = (state: ConversationState): readonly ConversationAction[] => ALLOWED[state];

export function assertConversationAllowed(state: ConversationState, action: ConversationAction): void {
  if (!ALLOWED[state].includes(action)) throw new DomainError('CONVERSATION_ACTION_NOT_ALLOWED', { action, state });
}

/** The owner's answer when the conversation is open in another terminal: open it anyway, or open a copy. */
export type IfRunning = 'open' | 'fork';

/**
 * What opening a conversation in a terminal really does (decision 38), the one rule for every caller:
 *   fork   = a copy, whenever the state allows it
 *   resume = the conversation itself; one running in a terminal asks first (CONVERSATION_RUNNING, the owner answers
 *            with `ifRunning`: open anyway, or a copy), a background one can only be copied (CONVERSATION_RUNNING_BACKGROUND)
 */
export function openAs(state: ConversationState, requested: 'resume' | 'fork', ifRunning: IfRunning | null): 'resume' | 'fork' {
  if (requested === 'resume' && state === 'running-background') throw new DomainError('CONVERSATION_RUNNING_BACKGROUND');
  if (requested === 'resume' && state === 'running' && ifRunning === null) throw new DomainError('CONVERSATION_RUNNING');
  const action = requested === 'resume' && state === 'running' && ifRunning === 'fork' ? 'fork' : requested;
  assertConversationAllowed(state, action);
  return action;
}
