// ProjectFolders over the file system and Claude Code's own files (ACL):
//   - usable folder: absolute, exists, not home, not a drive root (usable-project-dir.ts)
//   - launched folders: keys of `projects` in the live ~/.claude.json (Claude Code 2.1.302)
//   - last conversation: newest mtime of <live config>/projects/<slug>/*.jsonl (stat only, never read)
import fs from 'node:fs';
import path from 'node:path';
import type { FolderInfo, GitInfo, ProjectFolders } from '../../application/ports/project-folders.ts';
import { readGitHead } from '../system/git-head.ts';
import { pathKey } from '../system/path-key.ts';
import { assertUsableProjectDir } from '../system/usable-project-dir.ts';
import type { ClaudeConfigLayout } from './claude-config-layout.ts';
import { projectDirsFor } from './claude-project-dirs.ts';
import { readState } from './state-file.ts';

const isTranscript = (name: string) => name.endsWith('.jsonl') && !name.startsWith('agent-');

export class FsProjectFolders implements ProjectFolders {
  readonly #layout: () => ClaudeConfigLayout;

  constructor(layout: () => ClaudeConfigLayout) {
    this.#layout = layout;
  }

  inspect(folder: string): FolderInfo {
    const trimmed = folder.trim().replace(/^"(.*)"$/, '$1'); // a path pasted from Explorer comes quoted
    assertUsableProjectDir(trimmed);
    const resolved = path.resolve(trimmed);
    return { path: resolved, pathKey: pathKey(resolved) };
  }

  keyOf(folder: string): string {
    return pathKey(folder);
  }

  exists(folder: string): boolean {
    try {
      return fs.statSync(folder).isDirectory();
    } catch {
      return false;
    }
  }

  gitInfo(folder: string): GitInfo {
    return readGitHead(folder);
  }

  launchedFolders(): string[] {
    const projects = readState(this.#layout().live()).projects;
    return projects && typeof projects === 'object' ? Object.keys(projects) : [];
  }

  /** Hundreds of files for a busy project: asked for together and without holding up the other requests. */
  async lastConversationAt(folder: string): Promise<string | null> {
    const dirs = projectDirsFor(this.#layout().live().projectsDir, folder);
    const names = await Promise.all(dirs.map((dir) => fs.promises.readdir(dir).catch(() => [])));
    const files = dirs.flatMap((dir, n) => (names[n] ?? []).filter(isTranscript).map((name) => path.join(dir, name)));
    const times = await Promise.all(
      files.map((file) =>
        fs.promises.stat(file).then(
          (s) => s.mtimeMs,
          () => 0,
        ),
      ),
    ); // 0 = removed meanwhile
    const newest = times.reduce((a, b) => Math.max(a, b), 0);
    return newest ? new Date(newest).toISOString() : null;
  }
}
