// Plans 08 and 12: the look settings (colour mode, language) — accepted values, defaults, stale values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, assertSettingValue, isSettingKey, settingOrDefault } from '../../../src/domain/settings/app-settings.ts';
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

test('look: English, following Windows, until the owner chooses (decision 74); there is one UI, nothing to choose (79)', () => {
  assert.equal(DEFAULT_SETTINGS.mode, 'system');
  assert.equal(DEFAULT_SETTINGS.language, 'en');
  assert.equal(DEFAULT_SETTINGS.scenery, 'auto');
  assert.equal(isSettingKey('ui'), false);
});

test('look: the three modes and the two languages are accepted, anything else is SETTING_INVALID', () => {
  for (const mode of ['system', 'light', 'dark']) assert.doesNotThrow(() => assertSettingValue('mode', mode));
  for (const language of ['en', 'vi']) assert.doesNotThrow(() => assertSettingValue('language', language));
  for (const [key, value] of [
    ['mode', 'auto'],
    ['mode', true],
    ['language', 'fr'],
    ['language', ''],
  ] as const) {
    assert.throws(() => assertSettingValue(key, value), { code: 'SETTING_INVALID', params: { key } }, `${key}=${String(value)}`);
  }
});

test('look: a stored value that is no longer valid reads back as the default', () => {
  assert.equal(settingOrDefault('mode', 'auto'), 'system');
  assert.equal(settingOrDefault('language', 'fr'), 'en');
  assert.equal(settingOrDefault('language', 'vi'), 'vi');
});

test('look: one bad value refuses the whole change (nothing saved), a removed setting too', () => {
  const settings = new ManageSettings({ settings: memorySettings() });
  assert.throws(() => settings.update({ language: 'vi', mode: 'sepia' }), { code: 'SETTING_INVALID' });
  assert.throws(() => settings.update({ ui: 'sky' }), { code: 'SETTING_INVALID' });
  assert.deepEqual([settings.get().language, settings.get().mode], ['en', 'system']);
  assert.deepEqual(settings.update({ language: 'vi', mode: 'dark' }), {
    terminal: 'powershell',
    mode: 'dark',
    language: 'vi',
    scenery: 'auto',
  });
});
