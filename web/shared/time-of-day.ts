// The greeting of the home page for an hour of the day. Night starts at 22h and ends at 5h. Pure, unit-tested in Node.
import { tr } from './i18n.ts';

export function greetingAt(hour: number): string {
  if (hour < 5) return tr("It's late, get some rest", 'Khuya rồi, nhớ nghỉ ngơi nhé');
  if (hour < 8) return tr('Good early morning', 'Chào buổi sáng sớm');
  if (hour < 11) return tr('Good morning', 'Chào buổi sáng');
  if (hour < 14) return tr('Good day', 'Chào buổi trưa');
  if (hour < 18) return tr('Good afternoon', 'Chào buổi chiều');
  return tr('Good evening', 'Chào buổi tối');
}
