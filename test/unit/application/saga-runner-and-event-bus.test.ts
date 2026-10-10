// The two generic application building blocks: runSaga (compensation order, journal) and the
// in-process EventBus (a failing subscriber never breaks the publisher or the others).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InProcessEventBus } from '../../../src/application/events/in-process-event-bus.ts';
import { runSaga, type SagaStep } from '../../../src/application/operations/saga-runner.ts';
import type { DomainEvent } from '../../../src/application/ports/event-bus.ts';

function harness(failAt: string | null, { compensationFails = false } = {}) {
  const trace: string[] = [];
  const step = (name: string, undo = true): SagaStep<string[]> => ({
    name,
    execute: (ctx) => {
      if (name === failAt) throw new Error(`${name} failed`);
      ctx.push(`do ${name}`);
    },
    ...(undo
      ? {
          compensate: (ctx: string[]) => {
            if (compensationFails) throw new Error(`undo ${name} failed`);
            ctx.push(`undo ${name}`);
          },
        }
      : {}),
  });
  const journal = {
    step: (_id: string, s: string) => void trace.push(`journal ${s}`),
    complete: (id: string) => void trace.push(`complete ${id}`),
  };
  const run = () =>
    runSaga('op', [step('one'), step('two', false), step('three')], trace, journal, {
      onRolledBack: (cause) => new Error(`rolled back: ${(cause as Error).message}`),
      onCompensationFailure: (cause, undo) => new Error(`NOT restored: ${(cause as Error).message} / ${(undo as Error).message}`),
    });
  return { trace, run };
}

test('runSaga: runs every step in order, notes each in the journal, then completes', async () => {
  const h = harness(null);
  await h.run();
  assert.deepEqual(h.trace, ['do one', 'journal one', 'do two', 'journal two', 'do three', 'journal three', 'complete op']);
});

test('runSaga: a failing step undoes the completed ones in reverse order and rethrows the cause', async () => {
  const h = harness('three');
  await assert.rejects(h.run(), /rolled back: three failed/);
  assert.deepEqual(h.trace, ['do one', 'journal one', 'do two', 'journal two', 'undo one', 'complete op']);
});

test('runSaga: a failing compensation keeps the journal for recovery', async () => {
  const h = harness('two', { compensationFails: true });
  await assert.rejects(h.run(), /NOT restored: two failed \/ undo one failed/);
  assert.equal(h.trace.includes('complete op'), false);
});

test('EventBus: typed subscribers, then subscribe-all ones; a failing handler is reported, not thrown', () => {
  const errors: string[] = [];
  const bus = new InProcessEventBus({ onHandlerError: (err, e) => errors.push(`${e.type}: ${(err as Error).message}`) });
  const seen: string[] = [];
  bus.subscribe('AccountSwitched', (e) => {
    seen.push(`switched to ${e.to}`);
    throw new Error('boom');
  });
  bus.subscribe('AccountSwitched', () => void seen.push('second'));
  bus.subscribeAll((e: DomainEvent) => void seen.push(`all ${e.type}`));

  bus.publish({ type: 'AccountSwitched', from: 'a', to: 'b', stoppedSessions: 0 });
  bus.publish({ type: 'AccountConnected', accountId: 'c' });
  assert.deepEqual(seen, ['switched to b', 'second', 'all AccountSwitched', 'all AccountConnected']);
  assert.deepEqual(errors, ['AccountSwitched: boom']);
});
