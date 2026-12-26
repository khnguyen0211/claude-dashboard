// How far back the token figures go (the Usage page, web/manage/pages/usage-page.ts).
import { formatDate, formatDateTime } from '../shared/account-format.ts';
import type { TokenUsageSummary } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';

export function dataRange(u: TokenUsageSummary): string {
  if (!u.lastActivity || !u.firstActivity) return tr('No Claude Code activity in 30 days.', 'Chưa có hoạt động Claude Code trong 30 ngày.');
  return tr(
    `Logs since ${formatDate(u.firstActivity)} · last activity ${formatDateTime(u.lastActivity)}`,
    `Dữ liệu log từ ${formatDate(u.firstActivity)} · hoạt động gần nhất ${formatDateTime(u.lastActivity)}`,
  );
}
