// Characterization (Phase 3): the FULL JSON of GET /api/handbook/setup-map for a fixed machine,
// compared with a committed golden file, so the setup-map refactor cannot change what the
// overview diagram receives. Regenerate on purpose with UPDATE_GOLDEN=1 (and review the diff).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sandbox } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
const GOLDEN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'setup-map.golden.json');
let app;

before(async () => { app = await startTestServer(); });
after(async () => { await app.close(); sandbox.dispose(); });

const md = (name, description, body = '') => `---\nname: ${name}\ndescription: ${description}\n---\n${body}`;

/** A machine with a bit of everything the setup map reports. */
function buildMachine() {
  const live = sandbox.live.dir;
  const w = (rel, data) => sandbox.writeFile(path.join(live, rel), data);
  w('CLAUDE.md', '# Global\n## Rules\n## Style\n');
  w('skills/deploy/SKILL.md', md('deploy', 'Ship it'));
  w('skills/leftover/notes.txt', 'no SKILL.md');
  w('skills/synced/s1/docs/SKILL.md', md('docs', 'Synced docs'));
  w('agents/reviewer.md', md('reviewer', 'Reviews code'));
  w('commands/ship.md', md('ship', 'Ship command'));
  w('output-styles/terse.md', md('terse', 'Short answers'));
  w('rules/api/routes.md', '---\npaths:\n  - "src/**"\n---\nrule');
  w('rules/general.md', 'always');
  w('settings.json', { model: 'opus', env: { SECRET: 'x' }, permissions: { allow: ['Bash(npm test)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'x' }] }] } });
  w('hooks/notify.ps1', 'Write-Host hi');
  w('plugins/installed_plugins.json', { plugins: { 'tools@market': [{ version: '1.2.0', scope: 'user' }] } });

  const projA = path.join(sandbox.root, 'projA');
  const projB = path.join(sandbox.root, 'projB');
  sandbox.writeFile(path.join(projA, 'CLAUDE.md'), '# A\n## Build\n');
  sandbox.writeFile(path.join(projA, '.claude', 'skills', 'deploy', 'SKILL.md'), md('deploy', 'Project deploy'));
  sandbox.writeFile(path.join(projA, '.claude', 'settings.local.json'), { autoMemoryDirectory: 'x' });
  sandbox.writeFile(path.join(projA, '.mcp.json'), { mcpServers: { db: {} } });
  fs.mkdirSync(projB, { recursive: true });
  return { projA, projB };
}

/** Machine-independent JSON: sandbox paths and time replaced. */
function normalize(map) {
  const root = sandbox.root.replace(/\\/g, '/');
  const text = JSON.stringify({ ...map, scannedAt: '<time>' }).replace(/\\\\/g, '/');
  return JSON.parse(text.split(root).join('<root>'));
}

test('setup map JSON is unchanged (golden file)', async () => {
  const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };
  const B = { id: 'b', uuid: 'uuid-b', email: 'b@x.com' };
  sandbox.seed([A, B]);
  const { projA, projB } = buildMachine();
  const state = JSON.parse(fs.readFileSync(sandbox.live.stateFile, 'utf8'));
  state.projects = { [projA]: { hasTrustDialogAccepted: true, mcpServers: { local: {} } }, [projB]: {}, [sandbox.home]: {} };
  state.mcpServers = { github: {} };
  sandbox.writeFile(sandbox.live.stateFile, state);

  const res = await app.get('/api/handbook/setup-map');
  assert.equal(res.status, 200);
  const actual = normalize(res.body);
  if (process.env.UPDATE_GOLDEN === '1') fs.writeFileSync(GOLDEN, `${JSON.stringify(actual, null, 2)}\n`);
  assert.deepEqual(actual, JSON.parse(fs.readFileSync(GOLDEN, 'utf8')));
});
