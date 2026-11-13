// How a turn shows (pure, unit-tested): the tools Claude used as one quiet line; the wording of a turn branch (plans/09). Claude's text is Markdown
// (markdown/, decision 55); the owner's prompt shows as typed.
import type { ToolUse } from '../../shared/api-types.ts';

/** "🔧 Read × 6 · Grep × 2" (one use: no count); null when no tool was used. */
export function toolsLine(tools: readonly ToolUse[]): string | null {
  if (!tools.length) return null;
  return `🔧 ${tools.map((t) => (t.count > 1 ? `${t.name} × ${t.count}` : t.name)).join(' · ')}`;
}

/** What the turn-branch popup says (plans/09 §4.6); `turn` is 0-based, the owner reads "lượt 1…". */
export function turnBranchSummary(q: { readonly turn: number; readonly total: number }): { title: string; keeps: string } {
  const n = q.turn + 1;
  const left = Math.max(0, q.total - n);
  const kept = n === 1 ? 'lượt 1' : `lượt 1–${n}`;
  return {
    title: `Rẽ nhánh sau lượt ${n}?`,
    keeps: `Conversation mới giữ ${kept}${left ? `, bỏ ${left} lượt sau` : ''}. Bản gốc giữ nguyên.`,
  };
}

/** "⑂ Rẽ nhánh từ «Sửa đăng nhập» · sau lượt 3" on a branch the dashboard made (no title / gone: "conversation gốc"). */
export function branchOriginLine(o: { readonly title: string | null; readonly turn: number } | null): string | null {
  if (!o) return null;
  return `⑂ Rẽ nhánh từ ${o.title ? `«${o.title}»` : 'conversation gốc'} · sau lượt ${o.turn + 1}`;
}
