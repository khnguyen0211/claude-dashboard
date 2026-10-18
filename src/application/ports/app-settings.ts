// Where the owner's settings are kept (app.db). Values are checked by the domain before they get here.
import type { SettingKey, Settings } from '../../domain/settings/app-settings.ts';

export interface AppSettings {
  /** Every setting, defaults filled in. */
  all(): Settings;
  set<K extends SettingKey>(key: K, value: Settings[K]): void;
}
