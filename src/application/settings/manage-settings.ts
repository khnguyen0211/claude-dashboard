// Use case: read and change the owner's dashboard settings. Unknown keys or values are refused
// (SETTING_INVALID) by the domain's table of settings before anything is stored.
import { assertSettingValue, isSettingKey, type Settings } from '../../domain/settings/app-settings.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AppSettings } from '../ports/app-settings.ts';

export class ManageSettings {
  readonly #settings: AppSettings;

  constructor({ settings }: { settings: AppSettings }) {
    this.#settings = settings;
  }

  get(): Settings {
    return this.#settings.all();
  }

  /** Applies every key of `changes` (all checked first: nothing is stored if one is invalid). */
  update(changes: Readonly<Record<string, unknown>>): Settings {
    const entries = Object.entries(changes);
    for (const [key, value] of entries) {
      if (!isSettingKey(key)) throw new DomainError('SETTING_INVALID', { key });
      assertSettingValue(key, value);
    }
    for (const [key, value] of entries) this.#settings.set(key as keyof Settings, value as Settings[keyof Settings]);
    return this.#settings.all();
  }
}
