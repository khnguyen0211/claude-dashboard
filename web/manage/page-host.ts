// The four pages with tables share ONE document (plan 12, decision 76): going from one to another replaces the page inside the frame
// and the address, never the frame itself, so the menu and the bar do not load, draw or animate again. Every page keeps its
// own address: opened directly, reloaded, in a new tab, Back and Forward all work. A project's page and the home page are other documents.
import { PAGES, PAGE_NAMES, type AdminPage } from './admin-urls.ts';

/** The page at this address, or null: somewhere else. */
export const pageAt = (pathname: string): AdminPage | null =>
  (Object.keys(PAGES) as AdminPage[]).find((p) => PAGES[p] === pathname) ?? null;

export interface PageHostDeps {
  readonly main: HTMLElement;
  /** The component of a page, made the first time it is shown and kept: coming back finds it as it was. */
  readonly make: Readonly<Record<AdminPage, () => HTMLElement>>;
  /** After the page is on screen; its address is already the new one. */
  readonly entered: (page: AdminPage) => void;
}

export class PageHost {
  readonly #deps: PageHostDeps;
  readonly #kept = new Map<AdminPage, HTMLElement>();
  #shown: HTMLElement | null = null;

  constructor(deps: PageHostDeps) {
    this.#deps = deps;
    document.addEventListener('click', (e) => this.#clicked(e));
    window.addEventListener('popstate', () => this.#show(pageAt(location.pathname)));
  }

  /** The page this document was opened at. */
  start(page: AdminPage): void {
    this.#show(page);
  }

  /** To another address of the app: in place when it is one of the four pages. */
  go(href: string): void {
    const url = new URL(href, location.href);
    const page = url.origin === location.origin ? pageAt(url.pathname) : null;
    if (!page) return location.assign(href);
    if (url.href !== location.href) history.pushState(null, '', url);
    this.#show(page);
  }

  #clicked(e: MouseEvent): void {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // a new tab: let it go
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target || link.origin !== location.origin || !pageAt(link.pathname)) return;
    e.preventDefault();
    this.go(link.href);
  }

  #show(page: AdminPage | null): void {
    if (!page) return location.reload(); // Back to an address of another document
    const { main, make, entered } = this.#deps;
    const next = this.#kept.get(page) ?? make[page]();
    this.#kept.set(page, next);
    if (next !== this.#shown) {
      const hadFocus = this.#shown?.contains(document.activeElement);
      this.#shown?.remove();
      main.append(next);
      this.#shown = next;
      main.scrollTop = 0;
      if (hadFocus) main.focus();
      document.body.dataset['page'] = page;
      document.title = PAGE_NAMES[page];
      const title = document.querySelector('.ad-bar h1');
      if (title) title.textContent = PAGE_NAMES[page];
    }
    entered(page);
  }
}
