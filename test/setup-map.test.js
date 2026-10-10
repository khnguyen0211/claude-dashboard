import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspectScopeDir, listSyncedSkills } from '../src/infrastructure/claude-code/setup-map/scope-dir-inspector.ts';
import { buildSetupView, skillCollisions } from '../web/handbook/setup-map/setup-map-view-model.ts';
import { renderSetupView } from '../web/handbook/setup-map/setup-map-renderer.ts';
import { COMPONENTS, MECHANISMS, STAGES } from '../web/handbook/mechanisms/claude-component-mechanisms.ts';
import { mechanismCardHtml } from '../web/handbook/mechanisms/component-mechanism-card.ts';
import { mechanismExamples } from '../web/handbook/mechanisms/mechanism-examples.ts';
import { nodeDetails } from '../web/handbook/setup-map/setup-map-node-details.ts';
import { renderMarkdown } from '../web/handbook/markdown-renderer.ts';

const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

test('scope inspector lists skills/rules/settings by name only — never secret values', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scope-'));
  try {
    write(path.join(dir, 'skills', 'deploy', 'SKILL.md'), '---\nname: deploy\ndescription: "Ship it"\n---\nbody');
    write(path.join(dir, 'skills', 'leftover', 'package.json'), '{}'); // no SKILL.md -> ignored
    write(path.join(dir, 'skills', 'synced', 'sync-1', 'docs', 'SKILL.md'), '---\nname: docs\ndescription: d\n---');
    write(path.join(dir, 'skills', 'synced', 'sync-2', 'docs', 'SKILL.md'), '---\nname: docs\ndescription: d\n---');
    write(path.join(dir, 'rules', 'api', 'routes.md'), '---\npaths:\n  - "src/**"\n---\nrule');
    write(path.join(dir, 'settings.json'), JSON.stringify({
      model: 'opus',
      env: { API_KEY: 'super-secret-value' },
      permissions: { allow: ['Bash(npm test)'], deny: [] },
      hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo secret-cmd' }] }] },
    }));

    const scope = inspectScopeDir(dir);
    assert.deepEqual(scope.skills, [{ name: 'deploy', description: 'Ship it' }]);
    assert.deepEqual(scope.ignoredSkillDirs, ['leftover']);
    assert.deepEqual(scope.rules, [{ name: 'api/routes.md', pathScoped: true }]);
    assert.deepEqual(scope.settings.keys, ['model', 'env', 'permissions', 'hooks']);
    assert.deepEqual(scope.settings.hooks, [{ event: 'PreToolUse', count: 1 }]);
    assert.deepEqual(scope.settings.permissions, { allow: 1, deny: 0, ask: 0 });
    assert.doesNotMatch(JSON.stringify(scope), /super-secret-value|secret-cmd|npm test/);
    assert.deepEqual(listSyncedSkills(path.join(dir, 'skills')).map((s) => s.name), ['docs']); // deduped
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const emptyScope = { skills: [], ignoredSkillDirs: [], agents: [], commands: [], outputStyles: [], rules: [], settings: null, settingsLocal: null };
const fixture = () => ({
  scannedAt: '2026-10-03T00:00:00Z',
  accounts: [
    { id: 'a', isActive: true, configDir: 'C:\\Users\\me\\.claude', vaultDir: 'C:\\Users\\me\\.claude-a', stateFile: 'C:\\Users\\me\\.claude.json', email: 'a@x.com', displayName: 'A', subscriptionType: 'pro', connected: true, mcpServers: ['context7'] },
    { id: 'acc-2', isActive: false, configDir: 'C:\\Users\\me\\.claude-acc-2', vaultDir: 'C:\\Users\\me\\.claude-acc-2', stateFile: 'x', email: 'b@x.com', displayName: 'B', subscriptionType: 'pro', connected: true, mcpServers: [] },
  ],
  global: { ...emptyScope, claudeDir: 'C:\\Users\\me\\.claude', claudeMd: { path: 'g', lines: 10, headings: [] }, settings: { path: 's', keys: ['model'], hooks: [], permissions: null, model: 'opus' }, skills: [{ name: 'deploy', description: '' }], syncedSkills: [], plugins: [], hookScripts: [] },
  projects: [{
    ...emptyScope, dir: 'C:\\work\\shop', name: 'shop', claudeDir: 'C:\\work\\shop\\.claude', claudeMd: null, claudeLocalMd: null, agentsMd: null,
    skills: [{ name: 'deploy', description: '' }, { name: '<img src=x onerror=alert(1)>', description: '' }],
    mcpServers: [], ancestorInstructions: [], accounts: [{ id: 'a', trusted: true, mcpServers: [] }, { id: 'acc-2', trusted: false, mcpServers: [] }], memory: null,
  }],
  globalOnlyProjects: ['C:\\work\\plain'],
});

test('view: accounts -> global -> projects, collisions flagged, every leaf names a real component', () => {
  const map = fixture();
  assert.deepEqual(skillCollisions(map.projects[0], map.global), [{ name: 'deploy', withPersonal: true }]);
  const view = buildSetupView(map);
  const leaf = (box, key) => box.leaves.find((l) => l.key === key);
  assert.equal(leaf(view.projects[0], 'skills').tone, 'warn');
  // Single-active-account: only the active account plugs into ~/.claude, the other just parks its token
  assert.ok(leaf(view.accounts[0], 'mcp'));
  assert.deepEqual(view.accounts[1].leaves.map((l) => l.key), ['login', 'vault']);
  assert.match(view.accounts[0].link, /ĐANG DÙNG/);
  assert.equal(view.others.count, 1);
  const leaves = [view.global, ...view.accounts, ...view.projects].flatMap((b) => b.leaves);
  for (const l of leaves) assert.ok(l.component === null || COMPONENTS[l.component], `unknown component on ${l.ref}`);
  assert.equal(new Set(leaves.map((l) => l.ref)).size, leaves.length); // refs are unique

  const html = renderSetupView(view);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /data-ref="project:0:skills" data-mech="onDemand"/);
  assert.match(html, /data-ref="global:settings" data-mech="enforced"/);
});

test('mechanisms: every component is complete and the data is internally consistent', () => {
  const stageKeys = new Set(STAGES.map((st) => st.key));
  for (const [key, c] of Object.entries(COMPONENTS)) {
    assert.ok(MECHANISMS[c.mechanism], `${key}: unknown mechanism`);
    for (const field of ['name', 'what', 'trigger', 'context', 'conflict', 'verify', 'docs']) assert.ok(c[field], `${key}: missing ${field}`);
    assert.ok(Object.keys(c.stages).length, `${key}: acts at no stage`);
    for (const st of Object.keys(c.stages)) assert.ok(stageKeys.has(st), `${key}: unknown stage ${st}`);
    assert.ok(c.docs.startsWith('https://code.claude.com/docs/'), `${key}: docs link`);
  }
  // Hooks and permissions are enforced by Claude Code; CLAUDE.md is only guidance
  assert.equal(COMPONENTS.hooks.mechanism, 'enforced');
  assert.equal(COMPONENTS.claudeMd.strength, 'Hướng dẫn');
  assert.match(mechanismCardHtml('skills'), /Nạp khi cần/);
  assert.equal(mechanismCardHtml('nope'), '');
});

test('mechanism examples describe what is really on the machine', () => {
  const ex = mechanismExamples(fixture());
  assert.ok(ex.skills.some((l) => /Bị bản global đè.*shop\/deploy/.test(l)));
  assert.ok(ex.mcp.some((l) => l.includes('a@x.com: context7')));
  assert.match(ex.hooks[0], /Chưa có hook/);
  for (const key of Object.keys(ex)) assert.ok(COMPONENTS[key], `example for unknown component ${key}`);
});

test('details: effective project view shows which skill wins, escapes names', () => {
  const map = fixture();
  const d = nodeDetails(map, 'project:0');
  assert.match(d.html, /BỊ ĐÈ bởi bản global/);
  assert.match(d.html, /chưa trust/);
  assert.doesNotMatch(d.html, /<img src=x/);
  assert.match(nodeDetails(map, 'account:acc-2:vault').html, /\.claude-acc-2/);
  assert.match(nodeDetails(map, 'account:a').html, /Đang dùng/);
  assert.equal(nodeDetails(map, null).title, 'Cách đọc sơ đồ');
});

test('markdown widget fences become mount points; unknown fences stay code', () => {
  assert.match(renderMarkdown('```widget:claude-setup-map\n```').html, /^<div class="md-widget" data-widget="claude-setup-map"><\/div>$/);
  assert.match(renderMarkdown('```widget:Bad Name\n```').html, /<pre class="md-code"/);
});
