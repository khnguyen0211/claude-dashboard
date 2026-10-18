// ProjectMemory use case over in-memory ports: step-up bound to the project, registry and events,
// known projects deduplicated by project id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProjectMemory } from '../../../src/application/memory/project-memory.ts';
import type { ConfigOwner, ProjectMemoryFiles, ProjectMemoryStatus } from '../../../src/application/ports/project-memory.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { RecordingEvents } from '../../support/account-fakes.ts';

/** Folders under C:/work/<project>[/sub]; root = C:/work/<project>; "C:/gone" no longer exists. */
class FakeMemoryFiles implements ProjectMemoryFiles {
  readonly enabledRoots = new Set<string>();
  launched: string[] = [];
  locate(dir: string) {
    const m = /^(C:[\\/]work[\\/][^\\/]+)/i.exec(dir);
    if (!m) throw new DomainError('PROJECT_DIR_NOT_FOUND', { dir });
    return m[1] as string;
  }
  status(root: string, owner: ConfigOwner): ProjectMemoryStatus {
    return {
      id: `id-${root.toLowerCase().split(/[\\/]/).pop()}`, // like the real id (hash of the normalized root)
      root,
      isGitRepo: true,
      enabled: this.enabledRoots.has(root),
      otherDirConfigured: null,
      sharedMemoryDir: `${root}/.claude/memory`,
      sharedMemoryFiles: 0,
      settingsFile: `${root}/.claude/settings.local.json`,
      accounts: [{ ...owner, trusted: true, privateMemoryDir: null, privateMemoryFiles: 0 }],
    };
  }
  enable(root: string) {
    this.enabledRoots.add(root);
    return { merge: { copied: [], skippedIdentical: [], keptBoth: [], indexLinesAdded: 0 }, gitExcludeUpdated: true };
  }
  disable(root: string) {
    this.enabledRoots.delete(root);
  }
  launchedFolders() {
    return this.launched;
  }
}

function setup() {
  const files = new FakeMemoryFiles();
  const registered = new Set<string>();
  const purposes: string[] = [];
  const events = new RecordingEvents();
  let refuse = false;
  const memory = new ProjectMemory({
    files,
    registry: { list: () => [...registered], add: (r) => void registered.add(r), remove: (r) => void registered.delete(r) },
    owner: () => ({ id: 'a', email: 'a@x.com' }),
    stepUp: {
      verify: async (_assertion, purpose) => {
        purposes.push(purpose);
        if (refuse) throw new DomainError('STEP_UP_REQUIRED');
      },
    },
    events,
  });
  return { files, registered, purposes, events, memory, refuse: () => (refuse = true) };
}

test('enable / disable: Windows Hello for that project, registry and events follow', async () => {
  const t = setup();
  const on = await t.memory.enable('C:/work/p/src', {});
  assert.deepEqual([on.root, on.enabled, on.gitExcludeUpdated], ['C:/work/p', true, true]);
  assert.deepEqual([...t.registered], ['C:/work/p']);
  const off = await t.memory.disable('C:/work/p', {});
  assert.equal(off.enabled, false);
  assert.deepEqual(t.purposes, ['memory-enable:id-p', 'memory-disable:id-p']);
  assert.deepEqual(t.registered.size, 0);
  assert.deepEqual(t.events.events, [
    { type: 'ProjectMemoryChanged', projectRoot: 'C:/work/p', enabled: true },
    { type: 'ProjectMemoryChanged', projectRoot: 'C:/work/p', enabled: false },
  ]);
});

test('nothing changes without Windows Hello; disabling a project that is off is refused before asking', async () => {
  const t = setup();
  await assert.rejects(t.memory.disable('C:/work/p', {}), { code: 'PROJECT_MEMORY_NOT_ENABLED' });
  assert.deepEqual(t.purposes, []);
  t.refuse();
  await assert.rejects(t.memory.enable('C:/work/p', {}), { code: 'STEP_UP_REQUIRED' });
  assert.deepEqual([t.files.enabledRoots.size, t.registered.size, t.events.events], [0, 0, []]);
  await assert.rejects(t.memory.enable('D:/nowhere', {}), { code: 'PROJECT_DIR_NOT_FOUND' });
});

test('listKnown: registry + launched folders, one entry per root, missing folders skipped, sorted', async () => {
  const t = setup();
  await t.memory.enable('C:/work/b', {});
  t.files.launched = ['C:\\work\\b\\sub', 'C:/work/c', 'C:/work/a/x', 'C:/gone', 'c:/work/c'];
  const known = t.memory.listKnown();
  assert.deepEqual(
    known.enabled.map((s) => s.root),
    ['C:/work/b'],
  );
  assert.deepEqual(known.suggestions, ['C:/work/a', 'C:/work/c']);
});
