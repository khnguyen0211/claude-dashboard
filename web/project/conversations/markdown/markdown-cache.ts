// Parsed replies, remembered by their text: the conversation pane re-renders on every store change (refresh every
// 30 s, typing in the search), so each reply is parsed once. An instance owned by the component that renders (no
// hidden module state, docs/code-standards.md); least recently used texts are dropped first.
import { parseBlocks, type Block } from './markdown-blocks.ts';

const DEFAULT_SIZE = 300;

export class MarkdownCache {
  readonly #size: number;
  readonly #parsed = new Map<string, readonly Block[]>();

  constructor(size = DEFAULT_SIZE) {
    this.#size = size;
  }

  blocks(text: string): readonly Block[] {
    const hit = this.#parsed.get(text);
    if (hit) {
      this.#parsed.delete(text); // most recently used goes last
      this.#parsed.set(text, hit);
      return hit;
    }
    const blocks = parseBlocks(text);
    this.#parsed.set(text, blocks);
    if (this.#parsed.size > this.#size) this.#parsed.delete(this.#parsed.keys().next().value as string);
    return blocks;
  }
}
