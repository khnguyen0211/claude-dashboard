// How a turn's text shows (pure, unit-tested): plain text, ``` code blocks and `inline code` only (decision 39: no full
// Markdown — safe with any text, never HTML built from data), and the tools Claude used as one quiet line.
import type { ToolUse } from '../../shared/api-types.ts';

export interface TextPiece {
  readonly code: boolean;
  readonly text: string;
}

export type TextBlock = { readonly kind: 'text'; readonly pieces: readonly TextPiece[] } | { readonly kind: 'code'; readonly text: string };

const FENCE = /^```[^\n]*\n?([\s\S]*?)(?:\n?```|$)/;

/** `inline code` pieces of one paragraph; an unmatched backtick stays text. */
function pieces(text: string): TextPiece[] {
  const out: TextPiece[] = [];
  let rest = text;
  for (let m = /`([^`\n]+)`/.exec(rest); m; m = /`([^`\n]+)`/.exec(rest)) {
    if (m.index > 0) out.push({ code: false, text: rest.slice(0, m.index) });
    out.push({ code: true, text: m[1] as string });
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push({ code: false, text: rest });
  return out;
}

/** Text split into paragraphs of text (with inline code) and fenced code blocks (an unclosed fence runs to the end). */
export function textBlocks(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let rest = text;
  while (rest) {
    const at = rest.search(/(^|\n)```/);
    if (at < 0) {
      if (rest.trim()) blocks.push({ kind: 'text', pieces: pieces(rest.trim()) });
      break;
    }
    const before = rest.slice(0, at).trim();
    if (before) blocks.push({ kind: 'text', pieces: pieces(before) });
    const fenced = rest.slice(at).replace(/^\n/, '');
    const m = FENCE.exec(fenced) as RegExpExecArray;
    blocks.push({ kind: 'code', text: m[1] as string });
    rest = fenced.slice(m[0].length);
  }
  return blocks;
}

/** "🔧 Read × 6 · Grep × 2" (one use: no count); null when no tool was used. */
export function toolsLine(tools: readonly ToolUse[]): string | null {
  if (!tools.length) return null;
  return `🔧 ${tools.map((t) => (t.count > 1 ? `${t.name} × ${t.count}` : t.name)).join(' · ')}`;
}
