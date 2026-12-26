// Keeps the conversation index in step with Claude Code's transcripts (plan 05 §5.4), in the background:
//   - a file seen before with the same size + mtime is skipped (a re-scan of hundreds of files only stats)
//   - a grown file is read from where the last read stopped; a shrunk one (rewritten) from the start
//   - a file read by an older reader (the parser changed, e.g. for a new Claude Code format) is read again
//   - a session /cd moved to another folder's storage is read again at its new place (same id, decision 49)
//   - a transcript Claude Code deleted takes its row and the owner's marks with it (decision 49), also when its project left the
//     list meanwhile (looked for when every project is refreshed). Not while the folder of transcripts cannot be read
// Runs are single-flight: refreshing a project while the same one (or every project) is being refreshed
// shares that run; refreshing every project starts after the single-project runs already going.
// Progress { done, total } is what the list shows as "Reading…".
import { emptySummary } from '../../domain/conversation/conversation-summary.ts';
import { foldFacts } from '../../domain/conversation/fold-facts.ts';
import type { Project } from '../../domain/project/project.ts';
import type { ConversationIndex, IndexedConversation } from '../ports/conversation-index.ts';
import type { ConversationMarks } from '../ports/conversation-marks.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { TranscriptFile, TranscriptStore } from '../ports/transcript-store.ts';

export interface IndexProgress {
  readonly done: number;
  readonly total: number;
}

export interface ConversationIndexerDeps {
  readonly projects: Pick<ProjectRepository, 'findAll' | 'findById'>;
  readonly folders: Pick<ProjectFolders, 'keyOf' | 'exists'>;
  readonly transcripts: TranscriptStore;
  readonly index: ConversationIndex;
  readonly marks: Pick<ConversationMarks, 'remove'>;
}

const ALL = '*';

export class ConversationIndexer {
  readonly #deps: ConversationIndexerDeps;
  readonly #runs = new Map<string, Promise<void>>();
  readonly #progress = new Map<string, { done: number; total: number }>();

  constructor(deps: ConversationIndexerDeps) {
    this.#deps = deps;
  }

  /** Brings the index up to date for one project, or every project; resolves when done. */
  refresh(projectId?: string): Promise<void> {
    const key = projectId ?? ALL;
    const running = this.#runs.get(key) ?? this.#runs.get(ALL);
    if (running) return running;
    // Every project: after the single-project runs already going (two runs over the same files would read them twice
    // and the first to end would hide the other's progress, so a partial count would read as the real one)
    const before = projectId ? [] : [...this.#runs.values()].map((r) => r.catch(() => undefined));
    const run = Promise.all(before)
      .then(() => this.#run(projectId))
      .finally(() => this.#runs.delete(key));
    this.#runs.set(key, run);
    return run;
  }

  /** Files read so far by a run that includes this project; null when none is running. */
  progress(projectId: string): IndexProgress | null {
    const p = this.#progress.get(projectId);
    return p ? { done: p.done, total: p.total } : null;
  }

  async #run(projectId: string | undefined): Promise<void> {
    const { projects } = this.#deps;
    const targets = projectId ? [projects.findById(projectId)].filter((p): p is Project => p !== null) : projects.findAll();
    for (const project of targets) {
      if (!this.#deps.folders.exists(project.path)) continue;
      try {
        await this.#refreshProject(project);
      } finally {
        this.#progress.delete(project.id);
      }
    }
    if (!projectId) this.#forgetGone(this.#deps.index.files());
  }

  #forgetGone(rows: readonly { readonly sessionId: string; readonly file: string }[]): void {
    const { transcripts, index, marks } = this.#deps;
    const missing = rows.filter((r) => !transcripts.exists(r.file)).map((r) => r.sessionId);
    if (missing.length === 0 || !transcripts.available()) return;
    index.remove(missing);
    marks.remove(missing);
  }

  async #refreshProject(project: Project): Promise<void> {
    const { folders, transcripts, index } = this.#deps;
    const files = await transcripts.list(project.path);
    const progress = { done: 0, total: files.length };
    this.#progress.set(project.id, progress);
    const seen = new Set<string>();
    for (const file of files) {
      seen.add(file.sessionId);
      await this.#indexFile(project, file);
      progress.done++;
    }
    const unseen = index.under(folders.keyOf(project.path)).filter((c) => !seen.has(c.summary.sessionId));
    this.#forgetGone(unseen.map((c) => ({ sessionId: c.summary.sessionId, file: c.file })));
  }

  async #indexFile(project: Project, file: TranscriptFile): Promise<void> {
    const { folders, transcripts, index } = this.#deps;
    const known = index.get(file.sessionId);
    const same = known !== null && known.file === file.file && known.readerVersion === transcripts.readerVersion;
    if (same && known.size === file.size && known.mtimeMs === file.mtimeMs) return;
    const from = same && file.size >= known.indexedBytes ? known.indexedBytes : 0;
    let read;
    try {
      read = await transcripts.read(file.file, from);
    } catch {
      return; // locked or just deleted: the row stays as it was, the next run tries again
    }
    const summary = foldFacts(from > 0 && known ? known.summary : emptySummary(file.sessionId), read.facts);
    const row: IndexedConversation = {
      summary,
      // A transcript that never said where it started belongs to the project whose storage holds it
      homeCwdKey: folders.keyOf(summary.homeCwd ?? project.path),
      file: file.file,
      size: file.size,
      mtimeMs: file.mtimeMs,
      indexedBytes: read.endByte,
      readable: (from > 0 && known !== null && known.readable) || read.readable,
      readerVersion: transcripts.readerVersion,
    };
    index.save(row);
  }
}
