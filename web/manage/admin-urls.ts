// Addresses of the pages of "Lighthouse" (plan 11), in one place. The server opens the matching file (ui-pages.ts).
import type { ConversationView, ProjectView } from '../shared/api-types.ts';
import { projectPageUrl } from '../shared/project-format.ts';
import { tr } from '../shared/i18n.ts';

export const PAGES = {
  overview: '/manage/',
  accounts: '/manage/accounts/',
  projects: '/manage/projects/',
  usage: '/manage/usage/',
} as const;
export type AdminPage = keyof typeof PAGES;

export const PAGE_NAMES: Readonly<Record<AdminPage, string>> = {
  overview: tr('Overview', 'Tổng quan'),
  accounts: 'Accounts',
  projects: 'Projects',
  usage: 'Usage',
};

/** The Accounts page with this account chosen. */
export const accountUrl = (id: string): string => `${PAGES.accounts}?id=${encodeURIComponent(id)}`;

/** The Projects page with this project's form open (its folder is gone). */
export const editProjectUrl = (id: string): string => `${PAGES.projects}?edit=${encodeURIComponent(id)}`;

/** The project's page with this conversation open. */
export const sessionUrl = (p: Pick<ProjectView, 'id'>, c: Pick<ConversationView, 'sessionId'>): string =>
  `${projectPageUrl(p)}&session=${encodeURIComponent(c.sessionId)}`;
