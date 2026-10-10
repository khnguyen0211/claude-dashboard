// In-memory ports for unit tests of the account use cases: no disk, no Claude, no processes.
import { AccountReader } from '../../src/application/accounts/account-reader.ts';
import type { AccountRepository } from '../../src/application/ports/account-repository.ts';
import type { Activation, ActivationRepository } from '../../src/application/ports/activation-repository.ts';
import type { ClaudeConfigLocation, ClaudeIdentity } from '../../src/application/ports/claude-config-location.ts';
import type { ClaudeConfigs, ConfigReport } from '../../src/application/ports/claude-configs.ts';
import type { DomainEvent, EventPublisher } from '../../src/application/ports/event-bus.ts';
import { Account, type ProfileSnapshot } from '../../src/domain/account/account.ts';

export const LIVE_DIR = '/home/.claude';

export const profile = (uuid: string): ProfileSnapshot => ({
  accountUuid: uuid,
  email: `${uuid}@x.com`,
  displayName: `Name ${uuid}`,
  organizationName: null,
  subscriptionType: 'pro',
  rateLimitTier: null,
});

export const account = (id: string, uuid: string | null, { draft = false } = {}) =>
  new Account({ id, vaultDir: `/home/.claude-${id}`, draft, profile: uuid ? profile(uuid) : null });

export class MemoryAccounts implements AccountRepository {
  readonly items: Account[];
  constructor(items: Account[] = []) {
    this.items = items;
  }
  findAll() {
    return [...this.items];
  }
  findById(id: string) {
    return this.items.find((a) => a.id === id) ?? null;
  }
  save(a: Account) {
    const i = this.items.findIndex((x) => x.id === a.id);
    if (i < 0) this.items.push(a);
    else this.items[i] = a;
  }
  remove(id: string) {
    const i = this.items.findIndex((x) => x.id === id);
    if (i >= 0) this.items.splice(i, 1);
  }
}

export class MemoryActivations implements ActivationRepository {
  readonly records = new Map<string, Activation>();
  get(id: string) {
    return this.records.get(id) ?? null;
  }
  record(id: string, a: Activation) {
    this.records.set(id, a);
  }
  forget(id: string) {
    this.records.delete(id);
  }
}

/** Configs keyed by dir: who is logged in where. `logIn(dir, uuid)`, `logOut(dir)`. */
export class FakeConfigs implements ClaudeConfigs {
  readonly #loggedIn = new Map<string, string>(); // dir -> account uuid
  logIn(dir: string, uuid: string) {
    this.#loggedIn.set(dir, uuid);
    return this;
  }
  logOut(dir: string) {
    this.#loggedIn.delete(dir);
    return this;
  }
  /** Account uuid logged in to `dir`, or null. */
  who(dir: string): string | null {
    return this.#loggedIn.get(dir) ?? null;
  }
  /** Every dir -> uuid (snapshots of the fake token vault). */
  all(): Map<string, string> {
    return new Map(this.#loggedIn);
  }
  restore(state: Map<string, string>) {
    this.#loggedIn.clear();
    for (const [dir, uuid] of state) this.#loggedIn.set(dir, uuid);
  }
  live(): ClaudeConfigLocation {
    return this.#location(LIVE_DIR, null);
  }
  vault(dir: string): ClaudeConfigLocation {
    return this.#location(dir, dir);
  }
  defaultVaultDir(id: string) {
    return `/home/.claude-${id}`;
  }
  liveIdentity(): ClaudeIdentity | null {
    const uuid = this.#loggedIn.get(LIVE_DIR);
    return uuid ? { accountUuid: uuid, email: `${uuid}@x.com` } : null;
  }
  report(location: ClaudeConfigLocation): ConfigReport {
    const uuid = this.#loggedIn.get(location.dir);
    const p = uuid ? profile(uuid) : null;
    return {
      loggedIn: Boolean(uuid),
      profile: p && { accountUuid: p.accountUuid, email: p.email, displayName: p.displayName, organizationName: null },
      subscriptionType: uuid ? 'max' : null,
      rateLimitTier: null,
      dirExists: true,
    };
  }
  #location(dir: string, envConfigDir: string | null): ClaudeConfigLocation {
    return {
      dir,
      envConfigDir,
      stateFile: `${dir}/.claude.json`,
      credentialsFile: `${dir}/.credentials.json`,
      projectsDir: `${dir}/projects`,
    };
  }
}

export class RecordingEvents implements EventPublisher {
  readonly events: DomainEvent[] = [];
  publish(e: DomainEvent) {
    this.events.push(e);
  }
}

/** Accounts a (active in ~/.claude) and b (ready in its vault), plus the reader over them. */
export function twoAccounts() {
  const accounts = new MemoryAccounts([account('a', 'u-a'), account('b', 'u-b')]);
  const configs = new FakeConfigs().logIn(LIVE_DIR, 'u-a').logIn('/home/.claude-b', 'u-b');
  const activations = new MemoryActivations();
  const reader = new AccountReader({ accounts, configs, activations });
  return { accounts, configs, activations, reader, events: new RecordingEvents() };
}
