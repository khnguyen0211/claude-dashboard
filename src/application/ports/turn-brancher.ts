// A turn branch (plans/09-conversation-branch.md): a NEW conversation holding a conversation's turns from the first up
// to the end of a chosen turn, the original left untouched. Who makes it (and how) is the adapter's business: the
// application only names the conversation and the point (TranscriptPage.branchPoints) it is cut after.
import type { ClaudeConfigTarget } from './claude-cli.ts';

/**
 * ok = the engine is there and its version was checked with real Claude Code; unverified = there but not checked (it
 * still runs, the doctor warns); unavailable = missing or changed: the action is not offered.
 */
export interface TurnBranchSupport {
  readonly state: 'ok' | 'unverified' | 'unavailable';
  /** What makes branches (recorded with each branch, for tracking). */
  readonly engine: string;
  readonly engineVersion: string | null;
}

export interface TurnBranchRequest {
  readonly sessionId: string;
  readonly point: string;
}

export interface TurnBranchCreated {
  /** The new conversation. */
  readonly sessionId: string;
  readonly ms: number;
  readonly engine: string;
  readonly engineVersion: string | null;
}

export interface TurnBrancher {
  available(): TurnBranchSupport;
  /** TURN_BRANCH_UNAVAILABLE / TURN_BRANCH_POINT_NOT_FOUND / TURN_BRANCH_FAILED; the original is never changed. */
  branch(target: ClaudeConfigTarget, request: TurnBranchRequest): Promise<TurnBranchCreated>;
}
