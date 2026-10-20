// What may be done with a conversation in its state (like ProjectPolicy / AccountPolicy): the API returns
// `allowedActions` with every conversation, the UI renders from them, use cases assert here.
//   ready              = Claude answered at least once
//   no-reply           = only local commands ran (/usage…): resuming it would open an empty session
//   running            = an interactive Claude Code process has it open: resuming asks first (decision 38)
//   running-background = a background session (`claude --bg`) runs it: resuming with our flags makes Claude
//                        Code exit with status 1 (docs "Manage sessions"), only a copy can be opened
//   unreadable         = the transcript format is unknown: no title / turns, but resume and fork only need
//                        the session id, so they stay allowed (decision 50)
import { DomainError } from '../shared/domain-error.ts';
import type { ConversationSummary } from './conversation-summary.ts';

export type ConversationState = 'ready' | 'no-reply' | 'running' | 'running-background' | 'unreadable';
export type ConversationAction = 'resume' | 'fork' | 'star' | 'hide';
/** How Claude Code runs the session right now, from `claude agents --json`; null = not running. */
export type RunningKind = 'interactive' | 'background' | null;

const ALLOWED: { readonly [S in ConversationState]: readonly ConversationAction[] } = {
  ready: ['resume', 'fork', 'star', 'hide'],
  running: ['resume', 'fork', 'star', 'hide'],
  'running-background': ['fork', 'star', 'hide'],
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
