// Use case: the owner stars / hides a conversation (the dashboard's own data; Claude Code's transcript is
// never touched). Order: the conversation is one of the project's (CONVERSATION_NOT_FOUND otherwise) ->
// its state allows the action -> store the mark -> the updated view.
import { assertConversationAllowed } from '../../domain/conversation/conversation-policy.ts';
import type { ConversationMarks } from '../ports/conversation-marks.ts';
import type { ConversationQueries } from './conversation-queries.ts';
import type { ConversationView } from './conversation-view.ts';

export interface MarkChange {
  readonly starred?: boolean;
  readonly hidden?: boolean;
}

export interface MarkConversationDeps {
  readonly conversations: Pick<ConversationQueries, 'get'>;
  readonly marks: Pick<ConversationMarks, 'set'>;
  readonly now?: () => Date;
}

export class MarkConversation {
  readonly #deps: MarkConversationDeps;

  constructor(deps: MarkConversationDeps) {
    this.#deps = deps;
  }

  async execute(projectId: string, sessionId: string, change: MarkChange): Promise<ConversationView> {
    const { conversations, marks, now } = this.#deps;
    const current = await conversations.get(projectId, sessionId);
    if (change.starred !== undefined) assertConversationAllowed(current.state, 'star');
    if (change.hidden !== undefined) assertConversationAllowed(current.state, 'hide');
    marks.set(current.sessionId, change, (now?.() ?? new Date()).toISOString());
    return conversations.get(projectId, sessionId);
  }
}
