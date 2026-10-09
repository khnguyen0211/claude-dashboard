// Use case "⚡ Bắt đầu phiên": start the account's usage window now (lets the owner rotate accounts)
// and remember when it was done. One run per account at a time.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { Activation, ActivationRepository } from '../ports/activation-repository.ts';
import type { ClaudeCli, ClaudeConfigTarget } from '../ports/claude-cli.ts';

export interface UsageWindowAccount extends ClaudeConfigTarget {
  readonly id: string;
}

export class StartUsageWindow {
  readonly #cli: ClaudeCli;
  readonly #activations: ActivationRepository;
  readonly #now: () => Date;
  readonly #running = new Set<string>(); // account ids with a run in flight

  constructor({ cli, activations, now = () => new Date() }: { cli: ClaudeCli; activations: ActivationRepository; now?: () => Date }) {
    this.#cli = cli;
    this.#activations = activations;
    this.#now = now;
  }

  async execute(account: UsageWindowAccount): Promise<Activation> {
    if (this.#running.has(account.id)) throw new DomainError('ACTIVATION_RUNNING');
    this.#running.add(account.id);
    try {
      const { model, reply } = await this.#cli.startUsageWindow(account);
      const activation: Activation = { at: this.#now().toISOString(), model, reply };
      this.#activations.record(account.id, activation);
      return activation;
    } finally {
      this.#running.delete(account.id);
    }
  }
}
