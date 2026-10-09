import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../../support/sandbox.js';
import { ClaudeCliRunner } from '../../../src/infrastructure/claude-code/claude-cli-runner.ts';
import {
  CompatibilityProbe,
  VERIFIED_UP_TO,
  assertSwitchSupported,
  compareVersions,
  findBlockingIssues,
} from '../../../src/infrastructure/claude-code/compatibility-probe.ts';
import { describeCompatibilityIssue } from '../../../src/i18n/compatibility-messages-vi.ts';

const sandbox = new Sandbox();
after(() => sandbox.dispose());

function creds(name: string, content: unknown) {
  const file = path.join(sandbox.root, name);
  fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return { credentialsFile: file };
}

test('versions compare numerically', () => {
  assert.equal(compareVersions('2.1.295', '2.1.295'), 0);
  assert.equal(compareVersions('2.1.300', '2.1.295'), 1);
  assert.equal(compareVersions('2.10.0', '2.9.9'), 1);
  assert.equal(compareVersions('1.0.0', '2.1.295'), -1);
});

test('blocking: macOS keychain, or a credentials file without claudeAiOauth; logged-out or empty files are fine', () => {
  const ok = creds('ok.json', { claudeAiOauth: { refreshToken: 'x' } });
  const empty = creds('empty.json', {});
  const missing = { credentialsFile: path.join(sandbox.root, 'nope.json') };
  assert.deepEqual(findBlockingIssues([ok, empty, missing], 'win32'), []);
  assert.deepEqual(findBlockingIssues([ok], 'darwin'), [{ check: 'credentials-in-keychain', blocking: true, subject: null }]);
  const changed = creds('changed.json', { oauthV2: { token: 'x' } });
  assert.deepEqual(findBlockingIssues([ok, changed], 'win32'), [
    { check: 'credentials-format-changed', blocking: true, subject: changed.credentialsFile },
  ]);
  assert.throws(() => assertSwitchSupported([changed], 'win32'), {
    code: 'SWITCH_BLOCKED_INCOMPATIBLE',
    params: { check: 'credentials-format-changed', subject: changed.credentialsFile },
  });
  assert.doesNotThrow(() => assertSwitchSupported([ok], 'win32'));
});

test('report: version from `claude --version`; newer than verified -> warning only', async () => {
  const ok = creds('ok2.json', { claudeAiOauth: { refreshToken: 'x' } });
  const probe = (version: string) =>
    new CompatibilityProbe({
      cli: new ClaudeCliRunner({ baseEnv: () => ({ ...sandbox.env(), FAKE_CLAUDE_VERSION: version }) }),
      locations: () => [ok],
    });
  const current = await probe(`${VERIFIED_UP_TO} (Claude Code)`).report();
  assert.deepEqual([current.claudeVersion, current.switchAllowed, current.issues], [VERIFIED_UP_TO, true, []]);
  const newer = await probe('9.0.0 (Claude Code)').report();
  assert.deepEqual([newer.switchAllowed, newer.issues], [true, [{ check: 'version-not-verified', blocking: false, subject: '9.0.0' }]]);
  const [issue] = newer.issues;
  assert.ok(issue);
  assert.match(describeCompatibilityIssue(issue, newer.verifiedUpTo), /9\.0\.0 mới hơn bản dashboard đã kiểm chứng/);
  const garbage = await probe('something else').report();
  assert.deepEqual(garbage.issues, [{ check: 'version-unreadable', blocking: false, subject: 'something else' }]);
});

test('report: claude not installed is a warning (the switch itself does not need it)', async () => {
  const probe = new CompatibilityProbe({ cli: new ClaudeCliRunner({ findExecutable: () => null }), locations: () => [] });
  const report = await probe.report();
  assert.deepEqual([report.claudeVersion, report.switchAllowed, report.issues.map((i) => i.check)], [null, true, ['claude-not-found']]);
});
