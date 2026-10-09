// ActivationRepository in <data>/session-activations.json ({ [accountId]: Activation }).
// Best effort on read: a lost or broken file only hides "last started" timestamps.
import type { Activation, ActivationRepository } from '../../application/ports/activation-repository.ts';
import { readJsonOrNull, writeJsonAtomic } from './json-file.ts';

type ActivationMap = Record<string, Activation>;

export class JsonActivationRepository implements ActivationRepository {
  readonly #file: string;

  constructor(file: string) {
    this.#file = file;
  }

  get(accountId: string): Activation | null {
    return this.#readAll()[accountId] ?? null;
  }

  record(accountId: string, activation: Activation): void {
    writeJsonAtomic(this.#file, { ...this.#readAll(), [accountId]: activation });
  }

  forget(accountId: string): void {
    const all = this.#readAll();
    if (!(accountId in all)) return;
    delete all[accountId];
    writeJsonAtomic(this.#file, all);
  }

  #readAll(): ActivationMap {
    const data = readJsonOrNull(this.#file);
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as ActivationMap) : {};
  }
}
