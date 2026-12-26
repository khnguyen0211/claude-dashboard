// How a turn shows (pure, unit-tested): the tools Claude used as one quiet line; the wording of a turn branch (plans/09). Claude's text is Markdown
// (markdown/, decision 55); the owner's prompt shows as typed.
import type { ToolUse } from '../../shared/api-types.ts';
import { plural, tr } from '../../shared/i18n.ts';

/** "🔧 Read × 6 · Grep × 2" (one use: no count); null when no tool was used. */
export function toolsLine(tools: readonly ToolUse[]): string | null {
  if (!tools.length) return null;
  return `🔧 ${tools.map((t) => (t.count > 1 ? `${t.name} × ${t.count}` : t.name)).join(' · ')}`;
}

/** What the turn-branch popup says (plans/09 §4.6); `turn` is 0-based, the owner reads "turn 1…". */
export function turnBranchSummary(q: { readonly turn: number; readonly total: number }): { title: string; keeps: string } {
  const n = q.turn + 1;
  const left = Math.max(0, q.total - n);
  const kept = n === 1 ? tr('turn 1', 'lượt 1') : tr(`turns 1–${n}`, `lượt 1–${n}`);
  return {
    title: tr(`Branch after turn ${n}?`, `Rẽ nhánh sau lượt ${n}?`),
    keeps: tr(
      `The new conversation keeps ${kept}${left ? tr(`, leaves out ${plural(left, 'later turn')}`, `, bỏ ${left} lượt sau`) : ''}. The original stays as it is.`,
      `Conversation mới giữ ${kept}${left ? tr(`, leaves out ${plural(left, 'later turn')}`, `, bỏ ${left} lượt sau`) : ''}. Bản gốc giữ nguyên.`,
    ),
  };
}

/** "⑂ Branched from «Fix the login» · after turn 3" on a branch the dashboard made (no title / gone: "the original conversation"). */
export function branchOriginLine(o: { readonly title: string | null; readonly turn: number } | null): string | null {
  if (!o) return null;
  return tr(
    `⑂ Branched from ${o.title ? `«${o.title}»` : tr('the original conversation', 'conversation gốc')} · after turn ${o.turn + 1}`,
    `⑂ Rẽ nhánh từ ${o.title ? `«${o.title}»` : tr('the original conversation', 'conversation gốc')} · sau lượt ${o.turn + 1}`,
  );
}
