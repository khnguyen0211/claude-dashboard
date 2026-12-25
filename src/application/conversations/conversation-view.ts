// What the API returns about conversations (re-exported to the web through web/shared/api-types.ts). Real
// facts only: Claude Code's own title rule, the owner's marks, the dashboard's launches; the UI renders
// buttons from `allowedActions` and never re-derives a rule (AGENTS.md rule 6).
import type { ConversationAction, ConversationState } from '../../domain/conversation/conversation-policy.ts';
import type { Turn } from '../../domain/conversation/conversation-turns.ts';
import type { SessionOrigin } from '../../domain/conversation/transcript-fact.ts';
import type { IndexProgress } from './conversation-indexer.ts';

export interface ConversationView {
  readonly sessionId: string;
  /** Claude Code's title rule (decision 48); null = nothing to name it by. */
  readonly title: string | null;
  readonly lastActivityAt: string | null;
  /** Prompts the owner sent ("N turns"). */
  readonly turns: number;
  readonly branch: string | null;
  /** Sub-folder it was started in, relative to the project ("" = the project folder itself). */
  readonly cwdRel: string;
  /** Where it was started (the UI labels VS Code / the desktop app); null = unknown. */
  readonly source: SessionOrigin | null;
  readonly running: boolean;
  readonly starred: boolean;
  readonly hidden: boolean;
  readonly state: ConversationState;
  readonly allowedActions: readonly ConversationAction[];
  /** The dashboard's latest launch of it (time, the machine's account then). */
  readonly lastLaunch: { readonly at: string; readonly accountEmail: string | null } | null;
  /**
   * The dashboard made it as a turn branch (plans/09 §4.4): of which conversation (its title now; null = gone or no
   * title), after which turn (0 = the first). null = not a branch the dashboard made.
   */
  readonly branchedFrom: { readonly sessionId: string; readonly title: string | null; readonly turn: number } | null;
}

/** A turn as the API returns it: `branchPoint` is what "⑂ Branch from here" sends; null = no branch after this turn. */
export type TurnView = Turn & { readonly branchPoint: string | null };

export interface ConversationListView {
  readonly items: readonly ConversationView[];
  /** Transcripts are still being read for the first time (the list grows): "Reading…". */
  readonly indexing: IndexProgress | null;
}

/** A page of a conversation's turns (its active branch: rewound branches are not the conversation). */
export interface TurnPageView {
  /** Oldest first; `turns[0].index` is what "Show earlier turns" sends as `before`. */
  readonly turns: readonly TurnView[];
  /** Turns on the branch. */
  readonly total: number;
  /** Older turns exist before this page. */
  readonly hasMore: boolean;
}

export interface ConversationFilter {
  /** Free text; starting with "hidden:" lists the hidden conversations instead (decision 51). */
  readonly q?: string;
  readonly starred?: boolean;
  readonly running?: boolean;
}
