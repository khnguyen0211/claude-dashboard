// The owner's settings of the dashboard and what values each accepts. A new setting = one line in
// DEFAULT_SETTINGS + one validator (Open/Closed); storage never sees an unchecked value.
import { DomainError } from '../shared/domain-error.ts';

/** Which terminal the dashboard opens Claude Code in. */
export type TerminalApp = 'powershell' | 'windows-terminal';

/** Light or dark: following Windows, or forced. */
export type ColorMode = 'system' | 'light' | 'dark';

/** Language of the pages and of the error messages they show (plan 12). */
export type Language = 'en' | 'vi';

/**
 * Scenery of the pages (plan 13): 'auto' = by today's date, 'off' = none, else the id of a pack. Which packs there are is the UI's
 * (web/scenery/registry.ts): a new one needs nothing here, and one that is gone counts as 'auto' there.
 */
export type SceneryChoice = string;
const SCENERY_ID = /^[a-z][a-z-]{1,29}$/;

export interface Settings {
  readonly terminal: TerminalApp;
  readonly mode: ColorMode;
  readonly language: Language;
  readonly scenery: SceneryChoice;
}

export type SettingKey = keyof Settings;

export const DEFAULT_SETTINGS: Settings = { terminal: 'powershell', mode: 'system', language: 'en', scenery: 'auto' };

const VALID: { readonly [K in SettingKey]: (value: unknown) => value is Settings[K] } = {
  terminal: (value): value is TerminalApp => value === 'powershell' || value === 'windows-terminal',
  mode: (value): value is ColorMode => value === 'system' || value === 'light' || value === 'dark',
  language: (value): value is Language => value === 'en' || value === 'vi',
  scenery: (value): value is SceneryChoice => typeof value === 'string' && SCENERY_ID.test(value),
};

export const isSettingKey = (key: unknown): key is SettingKey => typeof key === 'string' && Object.hasOwn(VALID, key);

/** Throws SETTING_INVALID for an unknown key or a value the setting does not accept. */
export function assertSettingValue<K extends SettingKey>(key: K, value: unknown): asserts value is Settings[K] {
  if (!isSettingKey(key) || !VALID[key](value)) throw new DomainError('SETTING_INVALID', { key: String(key) });
}

/** A stored value read back: the default when it is missing or no longer valid (e.g. an option was removed). */
export function settingOrDefault<K extends SettingKey>(key: K, stored: unknown): Settings[K] {
  return VALID[key](stored) ? stored : DEFAULT_SETTINGS[key];
}
