// Things that happened to accounts, for whoever needs to react (refresh cached limits, audit log…)
// without the use case knowing them (plan 02 §3.5, Observer).

export type DomainEvent =
  | { readonly type: 'AccountSwitched'; readonly from: string | null; readonly to: string; readonly stoppedSessions: number }
  | { readonly type: 'AccountConnected'; readonly accountId: string }
  | { readonly type: 'AccountLoggedOut'; readonly accountId: string }
  | { readonly type: 'AccountRemoved'; readonly accountId: string; readonly deletedVault: boolean }
  /** Also published when the run failed: Claude may still have started the window. */
  | { readonly type: 'UsageWindowStarted'; readonly accountId: string; readonly succeeded: boolean }
  | { readonly type: 'ProjectMemoryChanged'; readonly projectRoot: string; readonly enabled: boolean }
  | { readonly type: 'ProjectAdded'; readonly projectId: string; readonly path: string }
  | { readonly type: 'ProjectUpdated'; readonly projectId: string }
  | { readonly type: 'ProjectRemoved'; readonly projectId: string }
  /** A terminal with Claude Code was opened. Not audited: the launches table already records every launch. */
  | {
      readonly type: 'ProjectLaunched';
      /** null = a folder that is not a project. */ readonly projectId: string | null;
      /** null = the owner picks one in Claude Code's own list. */ readonly sessionId: string | null;
      readonly mode: string;
      /** The conversation it was copied from, whole or up to a turn. */ readonly copyOf: string | null;
    }
  /** Audited (plans/09 §4.4b): a turn branch was made (its terminal may still fail: turn_branches has the end). */
  | {
      readonly type: 'ConversationTurnBranched';
      readonly projectId: string;
      readonly sourceSessionId: string;
      readonly turn: number;
      readonly branchSessionId: string;
      readonly ms: number;
    }
  | {
      readonly type: 'ConversationTurnBranchFailed';
      readonly projectId: string;
      readonly sourceSessionId: string;
      readonly turn: number;
      readonly code: string;
    };

export type DomainEventType = DomainEvent['type'];
export type EventOf<T extends DomainEventType> = Extract<DomainEvent, { type: T }>;

export interface EventPublisher {
  publish(event: DomainEvent): void;
}

export interface EventBus extends EventPublisher {
  subscribe<T extends DomainEventType>(type: T, handler: (event: EventOf<T>) => void): void;
  /** Every event (audit log). */
  subscribeAll(handler: (event: DomainEvent) => void): void;
}
