// Use case: the "Cấu trúc" tab — a project's folder one level at a time, a read-only view of one file, opening an
// entry in VS Code / Explorer. Never shown, read or opened: entries of the EntryFilter (sensitive files, noise)
// and what git ignores; asking for one is "not found" (its existence is not revealed either).
// Every entry is a real fact of the disk (name, kind, size, last change).
import type { EntryFilter } from '../../domain/project/entry-filter.ts';
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import type { Project } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { FileContent, FileEntry, FileOpener, OpenApp, ProjectFiles } from '../ports/project-files.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';

/** A folder with more entries shows the first ones and says how many are left out. */
export const MAX_ENTRIES = 500;
/** Larger files are opened in VS Code instead. */
export const MAX_VIEW_BYTES = 200 * 1024;

/** Files agents read (shown first in the tab): Claude Code's own, and AGENTS.md (the cross-agent convention). */
const AI_FILES: Readonly<Record<string, 'claude' | 'agents'>> = {
  'claude.md': 'claude',
  'claude.local.md': 'claude',
  '.claude': 'claude',
  '.mcp.json': 'claude',
  'agents.md': 'agents',
};
const CLAUDE_PARTS = ['rules', 'skills', 'agents', 'commands'] as const;

export interface ProjectEntryView extends FileEntry {
  /** Read by Claude Code ('claude') or by agents in general ('agents'); only at the project root. */
  readonly ai: 'claude' | 'agents' | null;
}

export interface ClaudeSetup {
  /** CLAUDE.md, AGENTS.md, .mcp.json… present at the root (their real names). */
  readonly files: readonly string[];
  /** Entries in .claude/rules, skills, agents, commands, and settings*.json files; null without .claude/. */
  readonly folder: { readonly [K in (typeof CLAUDE_PARTS)[number] | 'settings']: number } | null;
}

export interface ProjectDirView {
  readonly dir: string;
  readonly entries: readonly ProjectEntryView[];
  /** Entries not listed beyond MAX_ENTRIES. */
  readonly truncated: number;
  /** Only for the root. */
  readonly claude?: ClaudeSetup;
}

export interface ProjectFileView extends FileEntry {
  readonly path: string;
  readonly content: FileContent;
}

export interface BrowseProjectDeps {
  readonly projects: Pick<ProjectRepository, 'findById'>;
  readonly folders: Pick<ProjectFolders, 'exists'>;
  readonly files: ProjectFiles;
  readonly opener: FileOpener;
  readonly filter: EntryFilter;
}

const byKindThenName = (a: FileEntry, b: FileEntry) =>
  a.kind === b.kind ? a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }) : a.kind === 'dir' ? -1 : 1;

export class BrowseProject {
  readonly #d: BrowseProjectDeps;

  constructor(deps: BrowseProjectDeps) {
    this.#d = deps;
  }

  async tree(id: string, dir: string): Promise<ProjectDirView> {
    const p = this.#project(id);
    const segments = await this.#visible(p, dir, 'dir');
    const visible = await this.#visibleEntries(p, segments);
    const entries = visible
      .slice(0, MAX_ENTRIES)
      .map((e) => ({ ...e, ai: segments.length ? null : (AI_FILES[e.name.toLowerCase()] ?? null) }));
    const view = { dir: segments.join('/'), entries, truncated: visible.length - entries.length };
    return segments.length ? view : { ...view, claude: await this.#claudeSetup(p, entries) };
  }

  async file(id: string, path: string): Promise<ProjectFileView> {
    const p = this.#project(id);
    const segments = await this.#visible(p, path, 'file');
    const facts = this.#d.files.stat(p.path, segments) as FileEntry;
    return { ...facts, path: segments.join('/'), content: this.#d.files.read(p.path, segments, MAX_VIEW_BYTES) };
  }

  /** `path` '' = the project folder itself. */
  async open(id: string, path: string, app: OpenApp): Promise<void> {
    const p = this.#project(id);
    const segments = await this.#visible(p, path, 'any');
    this.#d.opener.open([p.path, ...segments].join('\\'), app);
  }

  #project(id: string): Project {
    const p = this.#d.projects.findById(id);
    if (!p) throw new DomainError('PROJECT_NOT_FOUND');
    assertProjectAllowed(projectState(this.#d.folders.exists(p.path)), 'browseFiles', p.path);
    return p;
  }

  /** Segments of a path the owner may see, of the expected kind; PROJECT_ENTRY_NOT_FOUND otherwise. */
  async #visible(p: Project, rel: string, kind: 'dir' | 'file' | 'any'): Promise<string[]> {
    const segments = this.#d.filter.visiblePath(rel);
    const facts = segments && this.#d.files.stat(p.path, segments);
    const kindOk = facts && (kind === 'any' || facts.kind === kind);
    const ignored = kindOk && segments.length > 0 && (await this.#d.files.gitIgnored(p.path, [segments.join('/')])).size > 0;
    if (!segments || !kindOk || ignored) throw new DomainError('PROJECT_ENTRY_NOT_FOUND', { path: rel });
    return segments;
  }

  async #visibleEntries(p: Project, segments: readonly string[]): Promise<FileEntry[]> {
    const prefix = segments.map((s) => `${s}/`).join('');
    const listed = this.#d.files.list(p.path, segments).filter((e) => !this.#d.filter.excludes(e.name));
    const rel = (e: FileEntry) => `${prefix}${e.name}${e.kind === 'dir' ? '/' : ''}`;
    const ignored = await this.#d.files.gitIgnored(p.path, listed.map(rel));
    return listed.filter((e) => !ignored.has(rel(e))).sort(byKindThenName);
  }

  async #claudeSetup(p: Project, root: readonly ProjectEntryView[]): Promise<ClaudeSetup> {
    const files = root.filter((e) => e.ai && e.kind === 'file').map((e) => e.name);
    const dir = root.find((e) => e.kind === 'dir' && e.name.toLowerCase() === '.claude');
    if (!dir) return { files, folder: null };
    const inside = await this.#visibleEntries(p, [dir.name]);
    const count = async (part: string) => {
      const sub = inside.find((e) => e.kind === 'dir' && e.name.toLowerCase() === part);
      return sub ? (await this.#visibleEntries(p, [dir.name, sub.name])).length : 0;
    };
    const [rules, skills, agents, commands] = await Promise.all(CLAUDE_PARTS.map(count));
    const settings = inside.filter((e) => e.kind === 'file' && /^settings(\.local)?\.json$/i.test(e.name)).length;
    return { files, folder: { rules: rules ?? 0, skills: skills ?? 0, agents: agents ?? 0, commands: commands ?? 0, settings } };
  }
}
