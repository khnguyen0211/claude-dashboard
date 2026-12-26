// Loads the Source tab (and the Harness tab, which shows the same files) into the page store: a folder when the
// owner opens it (one level per request), a file when chosen; refresh() re-lists every folder already shown (back
// from an editor) without blanking them meanwhile.
import type { ApiClient } from '../shared/api-client.ts';
import { withEntry } from '../shared/store.ts';
import { errorMessage } from '../shared/toast.ts';
import type { DetailStore } from './detail-store.ts';
import { defaultFile } from './tree-rows.ts';

export class DetailData {
  readonly #api: ApiClient;
  readonly #store: DetailStore;

  constructor(api: ApiClient, store: DetailStore) {
    this.#api = api;
    this.#store = store;
  }

  get #id(): string {
    return this.#store.state.projectId;
  }

  /** `quiet`: keep showing the previous listing until the new one arrives. */
  async loadDir(dir: string, quiet = false): Promise<void> {
    if (!quiet) this.#store.update((s) => ({ dirs: withEntry(s.dirs, dir, { status: 'loading' }) }));
    try {
      const r = await this.#api.projectTree(this.#id, dir);
      this.#store.update((s) => ({
        dirs: withEntry(s.dirs, dir, { status: 'ok', entries: r.entries, truncated: r.truncated }),
        ...(r.claude ? { claude: r.claude } : {}), // the root's answer says what Claude Code reads (Harness)
      }));
    } catch (err) {
      this.#store.update((s) => ({ dirs: withEntry(s.dirs, dir, { status: 'error', message: errorMessage(err) }) }));
    }
  }

  /** First visit: the root, then its README (or CLAUDE.md) in the viewer. */
  async start(): Promise<void> {
    await this.loadDir('');
    const root = this.#store.state.dirs.get('');
    const first = root?.status === 'ok' ? defaultFile(root.entries) : null;
    if (first && !this.#store.state.file) await this.select(first);
  }

  /** Opens a folder (and its parents, so the Source tree shows it too): the Harness tab's folders. */
  reveal(dir: string): void {
    const parts = dir.split('/');
    const chain = parts.map((_, i) => parts.slice(0, i + 1).join('/'));
    this.#store.update((s) => ({ expanded: new Set([...s.expanded, ...chain]) }));
    for (const d of chain) if (this.#store.state.dirs.get(d)?.status !== 'ok') void this.loadDir(d);
  }

  toggle(dir: string): void {
    const open = !this.#store.state.expanded.has(dir);
    this.#store.update((s) => {
      const expanded = new Set(s.expanded);
      if (open) expanded.add(dir);
      else expanded.delete(dir);
      return { expanded };
    });
    if (open && this.#store.state.dirs.get(dir)?.status !== 'ok') void this.loadDir(dir);
  }

  collapseAll(): void {
    this.#store.update({ expanded: new Set() });
  }

  /** Views the file at `path`. */
  async select(path: string): Promise<void> {
    this.#store.update({ file: { status: 'loading', path } });
    try {
      const view = await this.#api.projectFile(this.#id, path);
      if (this.#store.state.file?.path === path) this.#store.update({ file: { status: 'ok', path, view } });
    } catch (err) {
      if (this.#store.state.file?.path === path) this.#store.update({ file: { status: 'error', path, message: errorMessage(err) } });
    }
  }

  refresh(): void {
    for (const dir of this.#store.state.dirs.keys()) void this.loadDir(dir, true);
    const file = this.#store.state.file;
    if (file?.status === 'ok') void this.select(file.path);
  }
}
