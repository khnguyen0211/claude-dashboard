// Puts the owner's colour mode (plan 08) and language (plan 12) into every page before it leaves the server, so the first paint is
// already right:
//   <html lang="en" data-mode="dark" data-scenery="auto">  — language, colour mode, scenery (web/shared/i18n.ts, appearance.ts)
//   {{English|Vietnamese}}                      — fixed texts of the HTML files, English | Vietnamese
// Pure: tested without a server.
import { settingOrDefault, type Settings } from '../../domain/settings/app-settings.ts';

export type Appearance = Pick<Settings, 'mode' | 'language' | 'scenery'>;

const HTML_TAG = /<html\b([^>]*)>/i;
const OWN_ATTRS = /\s+(?:lang|data-mode|data-scenery)="[^"]*"/gi;
const TEXT = /\{\{([^{}|]*)\|([^{}|]*)\}\}/g;

export function applyAppearance(html: string, { mode, language, scenery }: Appearance): string {
  return html
    .replace(
      HTML_TAG,
      (_tag, attrs: string) => `<html lang="${language}"${attrs.replace(OWN_ATTRS, '')} data-mode="${mode}" data-scenery="${scenery}">`,
    )
    .replace(TEXT, (_all, en: string, vi: string) => (language === 'en' ? en : vi));
}

/**
 * What the address asks for on the home page, over the saved choice: while it is locked nothing can be saved, so its language and
 * light / dark keys reload it as `/?language=vi&mode=dark` (web/home/). For that one page only; unknown values are ignored.
 */
export function withAskedLook(saved: Appearance, url: string): Appearance {
  const asked = new URL(url, 'http://localhost').searchParams;
  const wanted = <K extends keyof Appearance>(key: K, now: Settings[K]): Settings[K] => {
    const value = settingOrDefault(key, asked.get(key));
    return value === asked.get(key) ? value : now;
  };
  return { mode: wanted('mode', saved.mode), language: wanted('language', saved.language), scenery: wanted('scenery', saved.scenery) };
}
