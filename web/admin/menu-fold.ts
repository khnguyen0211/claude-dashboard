// The side menu of "Lighthouse" folded to icons (plan 11): remembered per browser, on <html data-menu="folded"> so the CSS
// lays the page out before the first paint (called from web/appearance-boot.ts). No import: it runs in every page's <head>.
const KEY = 'adminMenuFolded';

export const menuFolded = (): boolean => document.documentElement.dataset['menu'] === 'folded';

function apply(folded: boolean): void {
  if (folded) document.documentElement.dataset['menu'] = 'folded';
  else delete document.documentElement.dataset['menu'];
}

export function restoreMenu(): void {
  try {
    apply(localStorage.getItem(KEY) === '1');
  } catch {
    // blocked storage: the menu starts open
  }
}

export function foldMenu(folded: boolean): void {
  apply(folded);
  try {
    localStorage.setItem(KEY, folded ? '1' : '0');
  } catch {
    // blocked storage: folded for this page only
  }
}
