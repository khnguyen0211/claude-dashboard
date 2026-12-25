// Plans 08 (rows 1-2) and 12 (row 1): the appearance settings (which UI, colour mode, language) — accepted values, defaults, stale values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, assertSettingValue, settingOrDefault } from '../../../src/domain/settings/app-settings.ts';
import { ManageSettings } from '../../../src/application/settings/manage-settings.ts';
import type { AppSettings } from '../../../src/application/ports/app-settings.ts';
import type { Settings } from '../../../src/domain/settings/app-settings.ts';

/** In-memory settings port (the SQLite one has its own contract test). */
function memorySettings(): AppSettings {
  const saved: Partial<Record<keyof Settings, unknown>> = {};
  return {
    all: () => ({ ...DEFAULT_SETTINGS, ...saved }) as Settings,
    set: (key, value) => {
      saved[key] = value;
    },
  } as AppSettings;
}

test('appearance: "Hải đăng" in English, following Windows, until the owner chooses (decisions 72-74)', () => {
  assert.equal(DEFAULT_SETTINGS.ui, 'admin');
  assert.equal(DEFAULT_SETTINGS.mode, 'system');
  assert.equal(DEFAULT_SETTINGS.language, 'en');
});

test('appearance: every UI, the three modes and the two languages are accepted, anything else is SETTING_INVALID', () => {
  for (const ui of ['sky', 'console', 'admin']) assert.doesNotThrow(() => assertSettingValue('ui', ui));
  for (const mode of ['system', 'light', 'dark']) assert.doesNotThrow(() => assertSettingValue('mode', mode));
  for (const language of ['en', 'vi']) assert.doesNotThrow(() => assertSettingValue('language', language));
  for (const [key, value] of [
    ['ui', 'neon'],
    ['ui', ''],
    ['mode', 'auto'],
    ['mode', true],
    ['language', 'fr'],
    ['language', ''],
  ] as const) {
    assert.throws(() => assertSettingValue(key, value), { code: 'SETTING_INVALID', params: { key } }, `${key}=${String(value)}`);
  }
});

test('appearance: a stored value that is no longer valid reads back as the default', () => {
  assert.equal(settingOrDefault('ui', 'retro'), 'admin');
  assert.equal(settingOrDefault('mode', 'auto'), 'system');
  assert.equal(settingOrDefault('language', 'fr'), 'en');
  assert.equal(settingOrDefault('language', 'vi'), 'vi');
  assert.equal(settingOrDefault('ui', 'console'), 'console');
});

test('appearance: one bad value refuses the whole change (nothing saved)', () => {
  const settings = new ManageSettings({ settings: memorySettings() });
  assert.throws(() => settings.update({ ui: 'console', mode: 'sepia' }), { code: 'SETTING_INVALID' });
  assert.deepEqual([settings.get().ui, settings.get().mode], ['admin', 'system']);
  assert.deepEqual(settings.update({ ui: 'console', mode: 'dark' }), {
    terminal: 'powershell',
    ui: 'console',
    mode: 'dark',
    language: 'en',
  });
});
