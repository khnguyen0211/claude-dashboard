// The tabs of a project's page (removed mockup project-detail-v4, decision 51): Conversations · Source · Harness.
// The open tab lives in the URL (?id=…&tab=…): Back returns to the previous tab, F5 stays on it. Default:
// Conversations. Pure (no DOM): unit-tested in Node (test/unit/web/conversation-row-view.test.ts).

export const PAGE_TABS = ['conversations', 'source', 'harness'] as const;
export type PageTab = (typeof PAGE_TABS)[number];

export const DEFAULT_TAB: PageTab = 'conversations';

export const TAB_LABELS: Readonly<Record<PageTab, string>> = { conversations: 'Conversations', source: 'Source', harness: 'Harness' };

const isTab = (value: string | null): value is PageTab => (PAGE_TABS as readonly string[]).includes(value ?? '');

/** The tab a URL query asks for; an unknown or missing one = the default tab. */
export function tabFromSearch(search: string): PageTab {
  const tab = new URLSearchParams(search).get('tab');
  return isTab(tab) ? tab : DEFAULT_TAB;
}

/** The same page's query with another tab (every other parameter, e.g. the project id, kept). */
export function searchWithTab(search: string, tab: PageTab): string {
  const params = new URLSearchParams(search);
  params.set('tab', tab);
  return `?${params.toString()}`;
}
