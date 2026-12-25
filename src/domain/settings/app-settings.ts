// The owner's settings of the dashboard and what values each accepts. A new setting = one line in
// DEFAULT_SETTINGS + one validator (Open/Closed); storage never sees an unchecked value.
import { DomainError } from '../shared/domain-error.ts';

/** Which terminal the dashboard opens Claude Code in. */
export type TerminalApp = 'powershell' | 'windows-terminal';

/** Which complete UI every page uses: "Bầu trời" (glass, sky), "Bàn điều khiển" (console) (plan 08) or "Hải đăng" / Lighthouse (admin, plans 11-12). */
export type UiTheme = 'sky' | 'console' | 'admin';

/** Light or dark: following Windows, or forced. */
export type ColorMode = 'system' | 'light' | 'dark';

/** Language of the pages and of the error messages they show (plan 12). */
export type Language = 'en' | 'vi';

export interface Settings {
  readonly terminal: TerminalApp;
  readonly ui: UiTheme;
  readonly mode: ColorMode;
  readonly language: Language;
}

export type SettingKey = keyof Settings;

export const DEFAULT_SETTINGS: Settings = { terminal: 'powershell', ui: 'admin', mode: 'system', language: 'en' };

const VALID: { readonly [K in SettingKey]: (value: unknown) => value is Settings[K] } = {
  terminal: (value): value is TerminalApp => value === 'powershell' || value === 'windows-terminal',
  ui: (value): value is UiTheme => value === 'sky' || value === 'console' || value === 'admin',
  mode: (value): value is ColorMode => value === 'system' || value === 'light' || value === 'dark',
  language: (value): value is Language => value === 'en' || value === 'vi',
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
