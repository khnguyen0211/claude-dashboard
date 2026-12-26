// The Harness tab (removed mockup project-detail-v4): what Claude Code reads in the project, read-only, from data
// the page already has — the root listing's ClaudeSetup (CLAUDE.md / AGENTS.md… and the counts of .claude/rules,
// skills, agents, commands, settings) and the folder listings of the Source tab (a folder opened here is opened
// there too, the file shown is the same). Pure: no DOM, no Lit, unit-tested (test/unit/web/harness-rows.test.ts).
import type { ClaudeSetup, ProjectEntryView } from '../../shared/api-types.ts';
import { formatSize, type DirLoad } from '../tree-rows.ts';
import { tr } from '../../shared/i18n.ts';

export type HarnessRow =
  | { readonly kind: 'group'; readonly label: string }
  | {
      readonly kind: 'item';
      /** Relative to the project, forward slashes; null = nothing there yet (shown faded). */
      readonly path: string | null;
      readonly name: string;
      readonly meta: string;
      readonly dir: boolean;
      readonly depth: number;
      readonly expanded: boolean;
    }
  | { readonly kind: 'note'; readonly text: string };

const entriesOf = (dirs: ReadonlyMap<string, DirLoad>, dir: string): readonly ProjectEntryView[] => {
  const load = dirs.get(dir);
  return load?.status === 'ok' ? load.entries : [];
};
const find = (entries: readonly ProjectEntryView[], name: string) => entries.find((e) => e.name.toLowerCase() === name.toLowerCase());

const size = (bytes: number | null | undefined) => (bytes === null || bytes === undefined ? '' : formatSize(bytes));

/** Claude Code's own folder in the project (the server says which one it is), or null without one. */
export const claudeDir = (dirs: ReadonlyMap<string, DirLoad>): string | null =>
  entriesOf(dirs, '').find((e) => e.kind === 'dir' && e.ai === 'claude')?.name ?? null;

const isPart = (key: string): key is Exclude<keyof NonNullable<ClaudeSetup['folder']>, 'settings'> => key !== 'settings';

export function harnessRows(claude: ClaudeSetup | null, dirs: ReadonlyMap<string, DirLoad>, expanded: ReadonlySet<string>): HarnessRow[] {
  if (!claude) return [];
  const root = entriesOf(dirs, '');
  const rows: HarnessRow[] = [];
  if (claude.files.length) rows.push({ kind: 'group', label: tr('Instructions', 'Hướng dẫn') });
  for (const name of claude.files) {
    rows.push({ kind: 'item', path: name, name, meta: size(find(root, name)?.size), dir: false, depth: 0, expanded: false });
  }
  const dir = claudeDir(dirs);
  if (!claude.folder || !dir) {
    if (!rows.length)
      rows.push({
        kind: 'note',
        text: tr(
          'This project has no instructions of its own for Claude Code (CLAUDE.md, .claude/).',
          'Project này chưa có hướng dẫn riêng cho Claude Code (CLAUDE.md, .claude/).',
        ),
      });
    return rows;
  }
  rows.push({ kind: 'group', label: tr('.claude folder', 'Thư mục .claude') });
  const inside = entriesOf(dirs, dir);
  for (const part of Object.keys(claude.folder).filter(isPart)) {
    const count = claude.folder[part];
    const entry = find(inside, part);
    const path = count > 0 ? `${dir}/${entry?.name ?? part}` : null;
    const open = path !== null && expanded.has(path);
    rows.push({
      kind: 'item',
      path,
      name: part,
      meta: count > 0 ? `${count} ${part}` : tr('none yet', 'chưa có'),
      dir: true,
      depth: 0,
      expanded: open,
    });
    if (open && path) {
      for (const e of entriesOf(dirs, path)) {
        const child = `${path}/${e.name}`;
        rows.push({
          kind: 'item',
          path: child,
          name: e.name,
          meta: e.kind === 'dir' ? '' : size(e.size),
          dir: e.kind === 'dir',
          depth: 1,
          expanded: false,
        });
      }
    }
  }
  for (const e of inside.filter((x) => claude.settingsFiles.includes(x.name))) {
    rows.push({ kind: 'item', path: `${dir}/${e.name}`, name: e.name, meta: size(e.size), dir: false, depth: 0, expanded: false });
  }
  return rows;
}
