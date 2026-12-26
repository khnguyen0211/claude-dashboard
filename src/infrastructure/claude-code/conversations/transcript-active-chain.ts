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
// The leaf is the last line OF THE CONVERSATION (LineLink.inTree): an Agent SDK branch ends with a title line that has a
// uuid (0.3.321, plans/09 §4.1b). Branch points (plans/09 §4.1a): the point of turn N is the nearest user / assistant
// message walking back from turn N+1's prompt — the line Claude Code hung that prompt under — so a branch cut there keeps
// all of turn N (parallel tools, the last tool result) and, across a compaction, its summary.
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
  readonly message: boolean;
}

const SHOWN: ReadonlySet<TranscriptFact['kind']> = new Set(['prompt', 'reply', 'tool', 'compact']);

export class ActiveChain {
  /** In file order. */
  readonly #nodes = new Map<string, Node>();
  #leaf: string | null = null;
  #lines: ChainLine[] | null = null;
  #points: (string | null)[] | null = null;

  /** One line of the file, in file order. */
  add(link: LineLink, offset: number, bytes: number, facts: readonly TranscriptFact[]): void {
    const shown = facts.some((f) => SHOWN.has(f.kind));
    const prompt = facts.some((f) => f.kind === 'prompt');
    // The line a compaction follows may never have been written (2.1.358): it follows the leaf of that moment
    const parent = link.continues && !(link.parent && this.#nodes.has(link.parent)) ? this.#leaf : link.parent;
    this.#nodes.set(link.id, { parent, offset, bytes, prompt, shown, message: link.message });
    if (link.inTree) this.#leaf = link.id;
    this.#lines = null;
    this.#points = null;
  }

  /**
   * Per turn (same order as the prompts of `lines()`), the id of the message a branch made "after this turn" ends with;
   * null for the last turn (branching there is a plain copy) and when no message precedes the next prompt.
   */
  branchPoints(): readonly (string | null)[] {
    if (this.#points) return this.#points;
    const prompts = this.#hasTree() ? [...this.#livePrompts()].reverse() : [];
    this.#points = this.#hasTree()
      ? prompts.map((_, i) => (i + 1 < prompts.length ? this.#messageBefore(prompts[i + 1] as string) : null))
      : [];
    return this.#points;
  }

  /** The nearest user / assistant message above line `id` (a missing parent or a loop ends the walk). */
  #messageBefore(id: string): string | null {
    const seen = new Set<string>([id]);
    for (let at = this.#nodes.get(id)?.parent ?? null; at !== null && !seen.has(at);) {
      const node = this.#nodes.get(at);
      if (!node) return null;
      if (node.message) return at;
      seen.add(at);
      at = node.parent;
    }
    return null;
  }

  /** The shown lines of the conversation, in file order (a missing parent or a loop ends a walk). */
  lines(): readonly ChainLine[] {
    if (this.#lines) return this.#lines;
    const kept = this.#hasTree() ? this.#inLiveTurn() : () => true;
    this.#lines = [...this.#nodes]
      .filter(([id, node]) => node.shown && kept(id))
      .map(([, n]) => ({ offset: n.offset, bytes: n.bytes, prompt: n.prompt }));
    return this.#lines;
  }

  /**
   * False when no line names a parent: there is no tree to follow (a format without parent links), and every line is
   * kept in file order rather than showing a single one (rule 11a; a rewound branch may then show: display only).
   */
  #hasTree(): boolean {
    for (const node of this.#nodes.values()) if (node.parent !== null) return true;
    return false;
  }

  /** The prompts on the path from the leaf back to the root. */
  #livePrompts(): Set<string> {
    const live = new Set<string>();
    const seen = new Set<string>();
    for (let id = this.#leaf; id !== null && !seen.has(id);) {
      const node = this.#nodes.get(id);
      if (!node) break;
      seen.add(id);
      if (node.prompt) live.add(id);
      id = node.parent;
    }
    return live;
  }

  /** Line id -> true when its nearest prompt ancestor (itself for a prompt) is live; walks are shared (memoized). */
  #inLiveTurn(): (id: string) => boolean {
    const live = this.#livePrompts();
    const nearest = new Map<string, string | null>();
    const promptOf = (id: string): string | null => {
      const trail = new Set<string>(); // lines walked: they share the answer (and a loop ends the walk)
      let found: string | null = null;
      for (let at: string | null = id; at !== null;) {
        const known = nearest.get(at);
        if (known !== undefined) {
          found = known;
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
    return (id) => live.has(promptOf(id) ?? '');
  }
}
