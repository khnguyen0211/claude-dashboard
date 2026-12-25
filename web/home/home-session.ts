// What the home page of "Lighthouse" knows about the session (plan 12): it decides what is on the page. Nothing about an account is
// asked for or shown before `open`.
import { Store } from '../shared/store.ts';

export type LockState = 'checking' | 'locked' | 'asking' | 'open';

export interface HomeSession {
  /** `asking` = the Windows Hello window is up. */
  readonly lock: LockState;
}

export const createHomeSession = (): Store<HomeSession> => new Store<HomeSession>({ lock: 'checking' });
