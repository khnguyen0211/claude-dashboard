// Puts the owner's appearance (plan 08) into every page before it leaves the server, so the first paint is already right:
//   <html data-ui="console" data-mode="dark">   — which UI and which colour mode (web/shared/appearance.ts reads them)
//   <link ... data-ui="sky">                    — removed when another UI is chosen: each UI loads only its own CSS
// Links without data-ui (icons, shared files) are kept. Pure: tested without a server.
import type { Settings } from '../../domain/settings/app-settings.ts';

export type Appearance = Pick<Settings, 'ui' | 'mode'>;

const HTML_TAG = /<html\b([^>]*)>/i;
const UI_LINK = /[ \t]*<link\b[^>]*\bdata-ui="([a-z-]+)"[^>]*>[ \t]*\r?\n?/gi;
const OWN_ATTRS = /\s+data-(?:ui|mode)="[^"]*"/gi;

export function applyAppearance(html: string, { ui, mode }: Appearance): string {
  return html
    .replace(HTML_TAG, (_tag, attrs: string) => `<html${attrs.replace(OWN_ATTRS, '')} data-ui="${ui}" data-mode="${mode}">`)
    .replace(UI_LINK, (link, linkUi: string) => (linkUi === ui ? link : ''));
}
