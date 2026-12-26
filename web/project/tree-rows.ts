// The "Source" tab's tree as rows to render, decided from what the server listed (one folder level per answer)
// and which folders the owner opened. Pure: no DOM, no Lit, unit-tested in Node (test/unit/web/tree-rows.test.ts).
import type { ProjectEntryView } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';

export type DirLoad =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ok'; readonly entries: readonly ProjectEntryView[]; readonly truncated: number };

export type TreeRow =
  | {
      readonly kind: 'entry';
      /** "src/app/main.ts" (forward slashes, relative to the project). */
      readonly path: string;
      readonly depth: number;
      readonly entry: ProjectEntryView;
      /** Folders: opened by the owner. */
      readonly expanded: boolean;
      /** Folders: opened and its listing on the way. */
      readonly loading: boolean;
      /** Folders: number of entries once listed. */
      readonly count: number | null;
    }
  | { readonly kind: 'note'; readonly depth: number; readonly text: string; readonly error: boolean };

const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);

/** Rows of `dir` and, below each opened folder, its own rows. */
export function treeRows(dirs: ReadonlyMap<string, DirLoad>, expanded: ReadonlySet<string>, dir = '', depth = 0): TreeRow[] {
  const load = dirs.get(dir);
  if (!load || load.status === 'loading') return [];
  if (load.status === 'error') return [{ kind: 'note', depth, text: load.message, error: true }];
  const rows: TreeRow[] = [];
  for (const entry of load.entries) {
    const path = join(dir, entry.name);
    const open = entry.kind === 'dir' && expanded.has(path);
    const child = open ? dirs.get(path) : undefined;
    const count = child?.status === 'ok' ? child.entries.length + child.truncated : null;
    rows.push({ kind: 'entry', path, depth, entry, expanded: open, loading: open && (!child || child.status === 'loading'), count });
    if (open) {
      rows.push(...treeRows(dirs, expanded, path, depth + 1));
      if (child?.status === 'ok' && !child.entries.length)
        rows.push({ kind: 'note', depth: depth + 1, text: tr('Empty folder', 'Thư mục trống'), error: false });
    }
  }
  if (load.truncated)
    rows.push({
      kind: 'note',
      depth,
      text: tr(
        `… and ${load.truncated} more (open in Explorer to see them all)`,
        `… và ${load.truncated} mục nữa (mở trong Explorer để xem hết)`,
      ),
      error: false,
    });
  return rows;
}

/** 830 -> "830 B", 1736 -> "1.7 KB" ("1,7 KB" in Vietnamese), 41200 -> "40 KB". */
export function formatSize(bytes: number): string {
  const unit = (n: number, u: string) => `${(n < 10 ? n.toFixed(1) : Math.round(n).toString()).replace('.', tr('.', ','))} ${u}`;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return unit(bytes / 1024, 'KB');
  return unit(bytes / 1024 / 1024, 'MB');
}

/** "src/app/main.ts" -> ["src", "app", "main.ts"] for the breadcrumb. */
export const crumbs = (path: string): string[] => path.split('/').filter(Boolean);

/** First file to show when the tab opens: the project's README, else its instructions for Claude Code; null = nothing chosen. */
export function defaultFile(root: readonly ProjectEntryView[]): string | null {
  const files = root.filter((e) => e.kind === 'file');
  const readme = files.find((e) => e.name.toLowerCase() === 'readme.md');
  // The shared instructions have the shortest name; the owner's private ones next to them a longer one
  const instructions = files.filter((e) => e.ai === 'claude' && /\.md$/i.test(e.name)).sort((a, b) => a.name.length - b.name.length)[0];
  return (readme ?? instructions)?.name ?? null;
}
