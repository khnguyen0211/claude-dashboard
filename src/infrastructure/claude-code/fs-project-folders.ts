// ProjectFolders + ConversationPicker over the file system and Claude Code's own files (ACL):
//   - usable folder: absolute, exists, not home, not a drive root (same rules as project-shared memory)
//   - launched folders: keys of `projects` in the live ~/.claude.json (Claude Code 2.1.302)
//   - last conversation: newest mtime of <live config>/projects/<slug>/*.jsonl (stat only, never read)
//   - continue: newest transcript of the folder WITH an assistant reply (pickLatestConversation)
import fs from 'node:fs';
import path from 'node:path';
import type { ConversationPicker } from '../../application/ports/conversation-picker.ts';
import type { FolderInfo, GitInfo, ProjectFolders } from '../../application/ports/project-folders.ts';
import { readGitHead } from '../system/git-head.ts';
import { pathKey } from '../system/path-key.ts';
import type { ClaudeConfigLayout } from './claude-config-layout.ts';
import { pickLatestConversation, projectDirsFor } from './claude-project-dirs.ts';
import { assertUsableProjectDir } from './project-memory-files.ts';
import { readState } from './state-file.ts';

const isTranscript = (name: string) => name.endsWith('.jsonl') && !name.startsWith('agent-');

export class FsProjectFolders implements ProjectFolders, ConversationPicker {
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

  lastConversationAt(folder: string): string | null {
    let newest = 0;
    for (const dir of projectDirsFor(this.#layout().live().projectsDir, folder)) {
      let names: string[];
      try {
        names = fs.readdirSync(dir).filter(isTranscript);
      } catch {
        continue;
      }
      for (const name of names) {
        try {
          newest = Math.max(newest, fs.statSync(path.join(dir, name)).mtimeMs);
        } catch {
          // removed meanwhile
        }
      }
    }
    return newest ? new Date(newest).toISOString() : null;
  }

  latestWithReply(folder: string): string | null {
    try {
      return pickLatestConversation(this.#layout().live().projectsDir, folder);
    } catch {
      return null; // no transcript folder yet
    }
  }
}
