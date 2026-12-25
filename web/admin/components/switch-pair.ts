// In the switch popup of "Lighthouse" (plan 11): the account in use now and the one that takes over, with their limits, so the
// owner sees what they are switching to before every Claude Code process is closed.
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { displayName } from '../../dashboard/account-row-view.ts';
import { mainLimits } from '../../dashboard/components/limit-views.ts';
import type { DashboardState } from '../../dashboard/dashboard-store.ts';
import { icon } from '../admin-icons.ts';
import { limitBar, limitPercent } from './limit-parts.ts';
import { tr } from '../../shared/i18n.ts';

function side(state: DashboardState, a: AccountView, when: string, cls: string): TemplateResult {
  const report = state.limits.get(a.id);
  const { session, week } = report ? mainLimits(report) : {};
  return html`<div class="sw ${cls}">
    <small>${when}</small><b>${displayName(a)}</b><span>${a.email ?? ''}</span>
    <div class="nl">
      <span>${tr('Session', 'Phiên')}</span>${limitBar(session)}${limitPercent(session)}
      <span>${tr('Week', 'Tuần')}</span>${limitBar(week)}${limitPercent(week)}
    </div>
  </div>`;
}

export function switchPair(state: DashboardState, to: AccountView): TemplateResult | typeof nothing {
  const from = state.accounts?.find((a) => a.state === 'active');
  if (!from) return nothing;
  return html`<div class="swpair">
    ${side(state, from, tr('In use', 'Đang dùng'), 'is-from')}
    <div class="swlink" aria-hidden="true"><i></i><em>${icon('key')}</em></div>
    ${side(state, to, tr('Next', 'Sẽ dùng'), 'is-to')}
  </div>`;
}
