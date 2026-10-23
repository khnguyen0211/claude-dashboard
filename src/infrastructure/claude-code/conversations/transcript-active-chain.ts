// The lines of a transcript that make the conversation as it is now (plans/05 §5.6, decision 53). Claude Code keeps
// every line in the file: /rewind (Esc Esc) starts a new branch from an older line and the abandoned one stays, so the
// lines in file order are NOT the conversation. Lines form a tree (parser: LineLink):
//   - the active path = from the leaf (the line with a uuid written LAST) back to the root, crossing compaction through
//     its logical parent; the prompts on it are the conversation's turns
//   - Claude's text / tool lines show when their nearest prompt ancestor is one of those: parallel tool calls branch
//     off the path inside a turn and still belong to it, a rewound turn's lines hang under a prompt off the path
// Measured on the owner's 279 real transcripts (21/10/2026, 2.1.29x–2.1.304, structure only, prompts by this parser):
// Claude Code's own leaf (`last-prompt.leafUuid`) is on the path in 278/279 files (23/23 with a rewind; the other file
// has the same prompts); 179 text / tool lines sit on parallel branches of a live turn (kept); 4 208 hang under
// prompts off the path (left out, like Claude Code leaves them out when it resumes).
// Only where each line is (byte offset + length) is kept, never its text: a page reads its lines again from the file.
import type { TranscriptFact } from '../../../domain/conversation/transcript-fact.ts';
import type { LineLink } from './transcript-line-parser.ts';

/** A line of the conversation that shows in a turn. */
export interface ChainLine {
  readonly offset: number;
  readonly bytes: number;
  /** The owner's prompt: where a turn starts. */
  readonly prompt: boolean;
}

interface Node extends ChainLine {
  readonly parent: string | null;
  /** Holds something a turn shows (prompt, Claude's text or tool use, compaction); others only link the tree. */
  readonly shown: boolean;
}

const SHOWN: ReadonlySet<TranscriptFact['kind']> = new Set(['prompt', 'reply', 'tool', 'compact']);

export class ActiveChain {
  /** In file order. */
  readonly #nodes = new Map<string, Node>();
  #leaf: string | null = null;
  #lines: ChainLine[] | null = null;

  /** One line of the file, in file order. */
  add(link: LineLink, offset: number, bytes: number, facts: readonly TranscriptFact[]): void {
    const shown = facts.some((f) => SHOWN.has(f.kind));
    this.#nodes.set(link.id, { parent: link.parent, offset, bytes, prompt: facts.some((f) => f.kind === 'prompt'), shown });
    this.#leaf = link.id;
    this.#lines = null;
  }

  /** The shown lines of the conversation, in file order (a missing parent or a loop ends a walk). */
  lines(): readonly ChainLine[] {
    if (this.#lines) return this.#lines;
    const live = new Set<string>(); // prompts on the active path
    const path = new Set<string>();
    for (let id = this.#leaf; id !== null && !path.has(id);) {
      const node = this.#nodes.get(id);
      if (!node) break;
      path.add(id);
      if (node.prompt) live.add(id);
      id = node.parent;
    }
    const nearest = new Map<string, string | null>(); // line -> its nearest prompt ancestor (itself for a prompt)
    const promptOf = (id: string): string | null => {
      const trail = new Set<string>();
      let found: string | null = null;
      for (let at: string | null = id; at !== null;) {
        if (nearest.has(at)) {
          found = nearest.get(at) ?? null;
          break;
        }
        const node = this.#nodes.get(at);
        if (!node || trail.has(at)) break;
        trail.add(at);
        if (node.prompt) {
          found = at;
          break;
        }
        at = node.parent;
      }
      for (const t of trail) nearest.set(t, found);
      return found;
    };
    // No line names a parent: there is no tree to follow (a format without parent links). Degrade to file order rather
    // than showing one line (rule 11a); a rewound branch may then show, which only affects display.
    const linked = [...this.#nodes.values()].some((n) => n.parent !== null);
    const kept = linked ? (id: string) => live.has(promptOf(id) ?? '') : () => true;
    this.#lines = [];
    for (const [id, node] of this.#nodes) {
      if (node.shown && kept(id)) this.#lines.push({ offset: node.offset, bytes: node.bytes, prompt: node.prompt });
    }
    return this.#lines;
  }
}
