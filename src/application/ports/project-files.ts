// Reading a project's folder for the "Cấu trúc" tab, and opening an entry in the computer's apps. Paths are
// given as the project root + segments (already checked against the EntryFilter); the adapter joins them and
// refuses anything whose real location is outside the root (links, junctions).

export interface FileEntry {
  readonly name: string;
  readonly kind: 'dir' | 'file';
  /** Bytes; null for a folder. */
  readonly size: number | null;
  /** ISO time of the last change. */
  readonly modifiedAt: string;
}

export type FileContent = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'too-large' } | { readonly kind: 'binary' };

export interface ProjectFiles {
  /** The entry at `segments` under `root`, or null when it does not exist or really lies outside the root. */
  stat(root: string, segments: readonly string[]): FileEntry | null;
  /** Folders and files of a folder (links and junctions are left out: they may point outside the project). */
  list(root: string, segments: readonly string[]): FileEntry[];
  /** A file's text, unless it is larger than `maxBytes` or not text. */
  read(root: string, segments: readonly string[], maxBytes: number): FileContent;
  /** Which of `rels` ("a/b", folders ending with "/") git ignores in `root`; none when not a repository. */
  gitIgnored(root: string, rels: readonly string[]): Promise<ReadonlySet<string>>;
}

export type OpenApp = 'vscode' | 'explorer';

export interface FileOpener {
  /** Opens the absolute `path` (a checked entry of a project) in VS Code, or shows it in Explorer. */
  open(path: string, app: OpenApp): void;
}
