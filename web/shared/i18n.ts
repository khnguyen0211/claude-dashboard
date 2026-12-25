// The language of everything the owner reads on a page (plan 12): `tr(english, vietnamese)`. Both texts stand side by side where
// they are used, so neither can be forgotten (test/unit/project/ui-languages.test.ts fails on a Vietnamese text outside
// tr()). The server writes the chosen language on <html lang> (src/interfaces/http/appearance-html.ts); it is fixed for the
// life of the page: another choice saves and reloads (web/shared/appearance-picker.ts), so constants may use tr() too.
// No page (unit tests in Node) = Vietnamese. What Claude Code or the owner wrote is never translated.
import type { Language } from './api-types.ts';

const page = (globalThis as { readonly document?: { readonly documentElement?: { readonly lang?: string } } }).document;

export const language: Language = page?.documentElement?.lang === 'en' ? 'en' : 'vi';

export const tr = <T>(en: T, vi: T): T => (language === 'en' ? en : vi);

/** "1 turn", "3 turns" (English only: Vietnamese has no plural). */
export const plural = (n: number, one: string): string => `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}`;

/** For dates and numbers written out by the browser. */
export const locale: string = tr('en-GB', 'vi-VN');
