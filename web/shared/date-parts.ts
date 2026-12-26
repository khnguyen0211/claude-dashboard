// Pieces of a date as they are written everywhere (Intl vi-VN separators differ between Node and browsers).
import { tr } from './i18n.ts';

/** 7 -> "07": hours, minutes, days, months. */
export const twoDigits = (n: number): string => String(n).padStart(2, '0');

/** By `Date.getDay()`: 0 = Sunday. */
export const WEEKDAYS: readonly string[] = tr('Sun Mon Tue Wed Thu Fri Sat', 'CN T2 T3 T4 T5 T6 T7').split(' ');
