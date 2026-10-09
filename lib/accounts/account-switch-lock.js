// The one lock that guards Claude tokens on this machine. Held for the whole account switch, by
// the dashboard and by the `claude-switch` CLI alike. While it is held nothing else may start a
// `claude` process that can refresh a token (usage limits, "Bắt đầu phiên"): such a process could
// write a token back after it has been moved. ClaudeCliRunner calls the check (src/infrastructure/claude-code).
import path from 'node:path';
import { DATA_DIR } from '../app-paths.js';
import { MachineLock } from '../../src/infrastructure/system/machine-lock.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

export const accountSwitchLock = new MachineLock(path.join(DATA_DIR, 'account-switch.lock'));

/** Throws SWITCH_IN_PROGRESS while a switch runs (in this or another process). Synchronous on purpose. */
export function assertNoSwitchInProgress() {
  if (accountSwitchLock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
}
