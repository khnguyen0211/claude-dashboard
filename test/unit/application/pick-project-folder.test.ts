// PickProjectFolder: one dialog at a time, starts in an existing folder only, failures become one domain error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PickProjectFolder } from '../../../src/application/projects/pick-project-folder.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';

function setup(answer: () => Promise<string | null>) {
  const starts: (string | null)[] = [];
  const pick = new PickProjectFolder({
    picker: {
      pick: (start) => {
        starts.push(start);
        return answer();
      },
    },
    folders: { exists: (p) => p === 'C:/work' },
  });
  return { pick, starts };
}

test('returns the chosen folder or null; starts only in a folder that exists', async () => {
  const { pick, starts } = setup(async () => 'C:/work/app');
  assert.deepEqual(await pick.execute('C:/work'), { path: 'C:/work/app' });
  assert.deepEqual(await pick.execute('C:/gone'), { path: 'C:/work/app' });
  assert.deepEqual(await pick.execute(undefined), { path: 'C:/work/app' });
  assert.deepEqual(starts, ['C:/work', null, null]);
  assert.deepEqual(await setup(async () => null).pick.execute(undefined), { path: null });
});

test('a second click while the dialog is open is refused; afterwards it opens again', async () => {
  let close: (path: string | null) => void = () => {};
  const { pick } = setup(() => new Promise((r) => (close = r)));
  const first = pick.execute(undefined);
  await assert.rejects(pick.execute(undefined), (e) => DomainError.is(e, 'FOLDER_PICKER_OPEN'));
  close('C:/work/a');
  assert.deepEqual(await first, { path: 'C:/work/a' });
  const again = pick.execute(undefined);
  close(null);
  assert.deepEqual(await again, { path: null });
});

test('a dialog that cannot be shown is FOLDER_PICKER_FAILED (the owner pastes the path instead)', async () => {
  const { pick } = setup(async () => {
    throw new Error('powershell missing');
  });
  await assert.rejects(pick.execute(undefined), (e) => DomainError.is(e, 'FOLDER_PICKER_FAILED'));
});
