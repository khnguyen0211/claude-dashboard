// Keyboard of the pages of "Lighthouse" (plan 11): 1-4 the pages, "/" the filter, ↑ ↓ from row to row (Enter opens: rows are
// links). Never while typing, with a modifier key, or while a popup is open.
import { PAGES } from './admin-urls.ts';

const ORDER = [PAGES.overview, PAGES.accounts, PAGES.projects, PAGES.usage] as const;

function moveRow(step: 1 | -1): boolean {
  const rows = [...document.querySelectorAll<HTMLElement>('.ad-main .ad-row-link')].filter((r) => r.offsetParent);
  if (!rows.length) return false;
  const now = rows.findIndex((r) => r === document.activeElement);
  const next = now < 0 ? (step === 1 ? 0 : rows.length - 1) : (now + step + rows.length) % rows.length;
  rows[next]?.focus();
  rows[next]?.scrollIntoView({ block: 'nearest' });
  return true;
}

/** `go`: how the page goes to another one (in place, page-host.ts). */
export function wireKeys(go: (href: string) => void = (href) => location.assign(href)): void {
  document.addEventListener('keydown', (e) => {
    const target = e.target as Element;
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || document.querySelector('dialog[open], :popover-open')) return;
    if (target.closest('input, textarea, select')) {
      if (e.key === 'Escape') (target as HTMLElement).blur();
      return;
    }
    const filter = document.querySelector<HTMLInputElement>('[data-filter-input]');
    if (e.key === '/' && filter) {
      e.preventDefault();
      filter.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!target.closest('.thin-scroll[tabindex]') && moveRow(e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault();
    } else {
      const page = ORDER[Number(e.key) - 1];
      if (page && page !== location.pathname) go(page);
    }
  });
}
