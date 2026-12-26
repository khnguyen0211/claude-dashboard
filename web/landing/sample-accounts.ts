// The accounts of the landing page's opening (plan 17): sample data, never anybody's (decision 66), in the shape the app reads limits in,
// so the app's own bars and figures show them. Pure.
import type { UsageLimit } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';

export interface SampleAccount {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly plan: string;
  readonly session: UsageLimit;
  readonly week: UsageLimit;
}

const session = (percent: number, time: string): UsageLimit => ({
  label: 'Current session',
  kind: 'session',
  scope: null,
  percent,
  resetsText: tr(`${time} today`, `${time} hôm nay`),
  resetsAt: null,
});
const week = (percent: number, resetsText: string): UsageLimit => ({
  label: 'Current week (all models)',
  kind: 'week',
  scope: 'all models',
  percent,
  resetsText,
  resetsAt: null,
});
const account = (id: string, name: string, plan: string, ...[now, all]: readonly [UsageLimit, UsageLimit]): SampleAccount => ({
  id,
  name,
  plan,
  email: `${id}.demo@example.com`,
  session: now,
  week: all,
});

export const SAMPLE_ACCOUNTS: readonly SampleAccount[] = [
  account('work', 'Work', 'MAX', session(62, '13:50'), week(84, tr('Sat 09:00', '09:00 thứ Bảy'))),
  account('personal', 'Personal', 'PRO', session(12, '16:20'), week(31, tr('Mon 14:00', '14:00 thứ Hai'))),
  account('team', 'Team', 'TEAM', session(38, '15:05'), week(22, tr('Wed 08:00', '08:00 thứ Tư'))),
  account('side', 'Side', 'PRO', session(5, '17:40'), week(47, tr('Fri 10:00', '10:00 thứ Sáu'))),
];
