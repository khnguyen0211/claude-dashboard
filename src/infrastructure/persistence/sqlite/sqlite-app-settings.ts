// AppSettings in app.db (table `app_settings`, one JSON value per key). Missing or no-longer-valid values
// read back as the default; writes are checked again here (defense in depth, the domain checks first).
import type { AppSettings } from '../../../application/ports/app-settings.ts';
import {
  DEFAULT_SETTINGS,
  assertSettingValue,
  isSettingKey,
  settingOrDefault,
  type SettingKey,
  type Settings,
} from '../../../domain/settings/app-settings.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // a broken value falls back to the default
  }
}

export class SqliteAppSettings implements AppSettings {
  readonly #db: SqliteDatabase;
  readonly #now: () => Date;

  constructor(db: SqliteDatabase, now: () => Date = () => new Date()) {
    this.#db = db;
    this.#now = now;
  }

  all(): Settings {
    const stored = new Map(
      this.#db.all<{ key: string; value: string }>('SELECT key, value FROM app_settings').map((r) => [r.key, r.value]),
    );
    const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      const text = stored.get(key);
      if (isSettingKey(key) && text !== undefined) settings[key] = settingOrDefault(key, parse(text));
    }
    return settings as unknown as Settings;
  }

  set<K extends SettingKey>(key: K, value: Settings[K]): void {
    assertSettingValue(key, value);
    this.#db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ($key, $value, $at)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      { key, value: JSON.stringify(value), at: this.#now().toISOString() },
    );
  }
}
