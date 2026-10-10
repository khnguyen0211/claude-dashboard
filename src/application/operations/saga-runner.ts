// Runs the steps of a multi-file operation in order (plan 02 §3.6). Each completed step is noted in
// the journal; when a step fails, the completed steps are compensated in reverse order and the
// original failure is rethrown (a compensation failure is reported through `onCompensationFailure`,
// which decides the error to throw). The journal entry is completed either way: the files are
// consistent again (done, or restored).

export interface SagaStep<C> {
  readonly name: string;
  execute(ctx: C): void | Promise<void>;
  /** Undo this step's changes; omitted when there is nothing to undo. */
  compensate?(ctx: C): void | Promise<void>;
}

export interface SagaJournal {
  step(id: string, step: string): void;
  complete(id: string): void;
}

export interface SagaFailureHandlers {
  /** All compensations succeeded: the error to throw. */
  readonly onRolledBack: (cause: unknown) => Error;
  /** A compensation failed too: the error to throw (files may be inconsistent; keep the journal). */
  readonly onCompensationFailure: (cause: unknown, compensationError: unknown) => Error;
}

export async function runSaga<C>(
  id: string,
  steps: readonly SagaStep<C>[],
  ctx: C,
  journal: SagaJournal,
  failure: SagaFailureHandlers,
): Promise<void> {
  const done: SagaStep<C>[] = [];
  try {
    for (const step of steps) {
      await step.execute(ctx);
      done.push(step);
      journal.step(id, step.name);
    }
  } catch (cause) {
    try {
      for (const step of [...done].reverse()) await step.compensate?.(ctx);
    } catch (compensationError) {
      throw failure.onCompensationFailure(cause, compensationError); // journal kept: recovery looks at it
    }
    journal.complete(id);
    throw failure.onRolledBack(cause);
  }
  journal.complete(id);
}
