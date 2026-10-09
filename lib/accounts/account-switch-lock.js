// The one lock that guards Claude tokens on this machine. Held for the whole account switch, by
// the dashboard and by the `claude-switch` CLI alike. While it is held nothing else may start a
// `claude` process that can refresh a token (usage limits, "Bắt đầu phiên"): such a process could
// write a token back after it has been moved. See claude-print-runner.js for the check.
import path from 'node:path';
import { DATA_DIR } from '../app-paths.js';
import { MachineLock } from '../system/machine-lock.js';

export const accountSwitchLock = new MachineLock(path.join(DATA_DIR, 'account-switch.lock'));

export class SwitchInProgressError extends Error {
  constructor() {
    super('Đang chuyển account, thử lại sau vài giây.');
    this.name = 'SwitchInProgressError';
  }
}

/** Throws SwitchInProgressError while a switch runs (in this or another process). Synchronous on purpose. */
export function assertNoSwitchInProgress() {
  if (accountSwitchLock.holder()) throw new SwitchInProgressError();
}
