// Use case "⚡ Bắt đầu phiên": start a waiting account's usage window now (so the owner can rotate
// accounts) and remember when it was done. Only for a ready account (the active one's window runs
// anyway); one run per account at a time.
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { Activation, ActivationRepository } from '../ports/activation-repository.ts';
import type { ClaudeCli } from '../ports/claude-cli.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { AccountReader } from './account-reader.ts';

export interface StartUsageWindowDeps {
  readonly reader: AccountReader;
  readonly cli: Pick<ClaudeCli, 'startUsageWindow'>;
  readonly activations: ActivationRepository;
  readonly events: EventPublisher;
  readonly now?: () => Date;
}

export class StartUsageWindow {
  readonly #deps: StartUsageWindowDeps;
  readonly #now: () => Date;
  readonly #running = new Set<string>(); // account ids with a run in flight

  constructor(deps: StartUsageWindowDeps) {
    this.#deps = deps;
    this.#now = deps.now ?? (() => new Date());
  }

  async execute(accountId: string): Promise<Activation> {
    const { state, location } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'startUsageWindow');
    if (this.#running.has(accountId)) throw new DomainError('ACTIVATION_RUNNING');
    this.#running.add(accountId);
    let succeeded = false;
    try {
      const { model, reply } = await this.#deps.cli.startUsageWindow(location);
      const activation: Activation = { at: this.#now().toISOString(), model, reply };
      this.#deps.activations.record(accountId, activation);
      succeeded = true;
      return activation;
    } finally {
      this.#running.delete(accountId);
      this.#deps.events.publish({ type: 'UsageWindowStarted', accountId, succeeded });
    }
  }
}
