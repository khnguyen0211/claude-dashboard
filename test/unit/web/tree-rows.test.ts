// The "Cấu trúc" tab's pure decisions: rows of the opened folders, sizes, the breadcrumb, the first file shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectEntryView } from '../../../src/application/projects/browse-project.ts';
import { crumbs, defaultFile, formatSize, treeRows, type DirLoad } from '../../../web/project-detail/tree-rows.ts';

const dir = (name: string): ProjectEntryView => ({ name, kind: 'dir', size: null, modifiedAt: '2026-10-20T00:00:00Z', ai: null });
const file = (name: string, size = 10): ProjectEntryView => ({ name, kind: 'file', size, modifiedAt: '2026-10-20T00:00:00Z', ai: null });
const ok = (entries: ProjectEntryView[], truncated = 0): DirLoad => ({ status: 'ok', entries, truncated });

test('rows: opened folders show their children below them, with their count; closed ones do not', () => {
  const dirs = new Map<string, DirLoad>([
    ['', ok([dir('src'), dir('web'), file('README.md')])],
    ['src', ok([dir('app'), file('main.ts')], 2)],
    ['src/app', ok([])],
    ['web', ok([file('x.ts')])],
  ]);
  const rows = treeRows(dirs, new Set(['src', 'src/app']));
  assert.deepEqual(
    rows.map((r) => (r.kind === 'entry' ? `${r.depth}:${r.path}${r.expanded ? `(${r.count})` : ''}` : `${r.depth}:${r.text}`)),
    [
      '0:src(4)',
      '1:src/app(0)',
      '2:Thư mục trống',
      '1:src/main.ts',
      '1:… và 2 mục nữa (mở trong Explorer để xem hết)',
      '0:web',
      '0:README.md',
    ],
  );
});

test('rows: a folder being listed says so; one that failed shows the reason in place', () => {
  const dirs = new Map<string, DirLoad>([
    ['', ok([dir('a'), dir('b')])],
    ['a', { status: 'loading' }],
    ['b', { status: 'error', message: 'Không đọc được' }],
  ]);
  const rows = treeRows(dirs, new Set(['a', 'b']));
  assert.deepEqual(
    rows.map((r) => (r.kind === 'entry' ? [r.path, r.loading] : [r.text, r.error])),
    [
      ['a', true],
      ['b', false],
      ['Không đọc được', true],
    ],
  );
  assert.deepEqual(treeRows(new Map(), new Set()), [], 'root not listed yet: no rows (the panel shows faded shapes)');
});

test('sizes with a Vietnamese decimal comma; breadcrumb; README first, then CLAUDE.md', () => {
  assert.deepEqual([830, 1736, 41200, 3.2 * 1024 * 1024].map(formatSize), ['830 B', '1,7 KB', '40 KB', '3,2 MB']);
  assert.deepEqual(crumbs('src/app/main.ts'), ['src', 'app', 'main.ts']);
  assert.equal(defaultFile([dir('readme.md'), file('CLAUDE.md'), file('Readme.MD')]), 'Readme.MD');
  const read = (name: string): ProjectEntryView => ({ ...file(name), ai: 'claude' });
  assert.equal(defaultFile([read('.mcp.json'), read('CLAUDE.local.md'), read('CLAUDE.md')]), 'CLAUDE.md');
  assert.equal(defaultFile([file('a.ts')]), null);
});
