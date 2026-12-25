// Puts the owner's appearance (plan 08) and language (plan 12) into every page before it leaves the server, so the first paint is
// already right:
//   <html lang="en" data-ui="console" data-mode="dark">  — language, UI, colour mode (web/shared/i18n.ts, appearance.ts read them)
//   <link ... data-ui="sky">                              — removed when another UI is chosen: each UI loads only its own CSS
//   {{Search|Tìm}}                                        — fixed texts of the HTML files, English | Vietnamese
// Links without data-ui (icons, shared files) are kept. Pure: tested without a server.
import { settingOrDefault, type Settings } from '../../domain/settings/app-settings.ts';

export type Appearance = Pick<Settings, 'ui' | 'mode' | 'language'>;

const HTML_TAG = /<html\b([^>]*)>/i;
const UI_LINK = /[ \t]*<link\b[^>]*\bdata-ui="([a-z-]+)"[^>]*>[ \t]*\r?\n?/gi;
const OWN_ATTRS = /\s+(?:lang|data-ui|data-mode)="[^"]*"/gi;
const TEXT = /\{\{([^{}|]*)\|([^{}|]*)\}\}/g;

export function applyAppearance(html: string, { ui, mode, language }: Appearance): string {
  return html
    .replace(
      HTML_TAG,
      (_tag, attrs: string) => `<html lang="${language}"${attrs.replace(OWN_ATTRS, '')} data-ui="${ui}" data-mode="${mode}">`,
    )
    .replace(UI_LINK, (link, linkUi: string) => (linkUi === ui ? link : ''))
    .replace(TEXT, (_all, en: string, vi: string) => (language === 'en' ? en : vi));
}

/**
 * What the address asks for on the home page, over the saved choice: while it is locked nothing can be saved, so its language and
 * light / dark keys reload it as `/?language=vi&mode=dark` (web/admin-home/). For that one page only; unknown values are ignored.
 */
export function withAskedLook(saved: Appearance, url: string): Appearance {
  const asked = new URL(url, 'http://localhost').searchParams;
  const wanted = <K extends 'mode' | 'language'>(key: K, now: Settings[K]): Settings[K] => {
    const value = settingOrDefault(key, asked.get(key));
    return value === asked.get(key) ? value : now;
  };
  return { ui: saved.ui, mode: wanted('mode', saved.mode), language: wanted('language', saved.language) };
}
