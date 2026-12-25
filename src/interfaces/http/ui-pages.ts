// Which file answers a page address: the home page and those under /manage/ (plans 11, 12). "Hải đăng" has its own page frame (side menu, five pages), so
// its HTML lives apart (dashboard/admin/) behind the SAME addresses: bookmarks and links work in every UI. Everything
// that is not a page (scripts, stylesheets) is served as asked. Pure: tested without a server.
import type { UiTheme } from '../../domain/settings/app-settings.ts';

/** Folder of the pages of "Hải đăng", inside the dashboard folder. */
const ADMIN_DIR = 'admin';

/** Page addresses (relative to /manage/, no slashes around) that "Hải đăng" draws itself. */
const ADMIN_PAGES: ReadonlySet<string> = new Set(['', 'accounts', 'projects', 'projects/detail', 'usage']);

/** Pages only "Hải đăng" has: in another UI their content is on the first page. */
const ADMIN_ONLY: ReadonlySet<string> = new Set(['accounts', 'usage']);

export type PageTarget = { readonly file: string } | { readonly redirect: string };

/** `rel`: the address after /manage/ without slashes around it. */
export function uiPage(ui: UiTheme, rel: string): PageTarget {
  if (ui === 'admin' && ADMIN_PAGES.has(rel)) return { file: rel ? `${ADMIN_DIR}/${rel}` : ADMIN_DIR };
  if (ADMIN_ONLY.has(rel)) return { redirect: '/manage/' };
  return { file: rel };
}

/** The home page (inside the public folder): "Hải đăng" has its own, the sea and the lighthouse (plan 12). */
export const homePage = (ui: UiTheme): string => (ui === 'admin' ? 'admin/home.html' : 'home.html');
