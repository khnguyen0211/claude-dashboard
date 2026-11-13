// The turn-branch part of LaunchProject (plans/09 §3.1), kept apart for size: check the point is the end of a turn on the
// conversation's active branch, make the branch (TurnBrancher), record EVERY attempt (turn_branches + an audited event + one
// console line), and let the caller report whether its terminal opened. The original conversation is never written.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { ClaudeConfigTarget } from '../ports/claude-cli.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { TranscriptStore } from '../ports/transcript-store.ts';
import type { TurnBranchLog } from '../ports/turn-branch-log.ts';
import type { TurnBrancher } from '../ports/turn-brancher.ts';

export interface TurnBranchDeps {
  readonly brancher: Pick<TurnBrancher, 'branch' | 'available'>;
  readonly transcripts: Pick<TranscriptStore, 'turnOfBranchPoint'>;
  readonly branches: Pick<TurnBranchLog, 'record' | 'finish'>;
  readonly events: EventPublisher;
  /** Tracking line on the server console; tests pass a no-op. */
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

export interface TurnBranchRequest {
  readonly projectId: string;
  readonly accountId: string | null;
  readonly target: ClaudeConfigTarget;
  readonly sourceSessionId: string;
  /** The original's transcript (from the index: never from a request). */
  readonly file: string;
  readonly point: string;
  /** The coding tool's version that last wrote the original (tracking); null = unknown. */
  readonly toolVersion: string | null;
}

export interface MadeTurnBranch {
  readonly sessionId: string;
  readonly turn: number;
  /** How its terminal went: recorded on the attempt. */
  finish(opened: boolean, errorCode?: string): void;
}

const short = (id: string) => id.slice(0, 8);

export async function makeTurnBranch(d: TurnBranchDeps, r: TurnBranchRequest): Promise<MadeTurnBranch> {
  const log = d.log ?? (() => undefined);
  const at = (d.now?.() ?? new Date()).toISOString();
  const support = d.brancher.available();
  if (support.state === 'unavailable') throw new DomainError('TURN_BRANCH_UNAVAILABLE');
  const where = await d.transcripts.turnOfBranchPoint(r.file, r.point);
  if (!where) throw new DomainError('TURN_BRANCH_POINT_NOT_FOUND');

  const base = {
    projectId: r.projectId,
    accountId: r.accountId,
    sourceSessionId: r.sourceSessionId,
    sourceTurn: where.turn,
    sourceTurns: where.turns,
    branchPoint: r.point,
    engine: support.engine,
    toolVersion: r.toolVersion,
    createdAt: at,
  };
  try {
    const made = await d.brancher.branch(r.target, { sessionId: r.sourceSessionId, point: r.point });
    const id = d.branches.record({
      ...base,
      branchSessionId: made.sessionId,
      status: 'created',
      errorCode: null,
      engineVersion: made.engineVersion,
      durationMs: made.ms,
    });
    d.events.publish({
      type: 'ConversationTurnBranched',
      projectId: r.projectId,
      sourceSessionId: r.sourceSessionId,
      turn: where.turn,
      branchSessionId: made.sessionId,
      ms: made.ms,
    });
    log(
      `[turn-branch] ${short(r.sourceSessionId)}@${where.turn} -> ${short(made.sessionId)} ${made.ms}ms ${made.engine} ${made.engineVersion ?? '?'}`,
    );
    return {
      sessionId: made.sessionId,
      turn: where.turn,
      finish: (opened, errorCode) => d.branches.finish(id, opened ? 'opened' : 'open-failed', opened ? null : (errorCode ?? null)),
    };
  } catch (err) {
    const code = DomainError.is(err) ? err.code : 'INTERNAL';
    d.branches.record({
      ...base,
      branchSessionId: null,
      status: 'failed',
      errorCode: code,
      engineVersion: support.engineVersion,
      durationMs: null,
    });
    d.events.publish({
      type: 'ConversationTurnBranchFailed',
      projectId: r.projectId,
      sourceSessionId: r.sourceSessionId,
      turn: where.turn,
      code,
    });
    log(`[turn-branch] ${short(r.sourceSessionId)}@${where.turn} failed ${code}`);
    throw err;
  }
}
