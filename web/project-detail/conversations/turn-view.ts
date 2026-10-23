// How a turn shows (pure, unit-tested): the tools Claude used as one quiet line. Claude's text is Markdown
// (markdown/, decision 55); the owner's prompt shows as typed.
import type { ToolUse } from '../../shared/api-types.ts';

/** "🔧 Read × 6 · Grep × 2" (one use: no count); null when no tool was used. */
export function toolsLine(tools: readonly ToolUse[]): string | null {
  if (!tools.length) return null;
  return `🔧 ${tools.map((t) => (t.count > 1 ? `${t.name} × ${t.count}` : t.name)).join(' · ')}`;
}
