// How projects are shown (Projects page, the Ctrl+K quick launcher on every managed page), decided from the
// API's ProjectView only (state / allowedActions, real dates).
// Pure: no DOM, no Lit, unit-tested in Node (test/unit/web/project-format.test.ts).
import type { LaunchResult, ProjectAction, ProjectView } from './api-types.ts';
import { tr } from './i18n.ts';
import { twoDigits } from './date-parts.ts';

export const canProject = (p: Pick<ProjectView, 'allowedActions'>, action: ProjectAction): boolean => p.allowedActions.includes(action);

/** "Café" -> "Cafe" (the server's rule, src/domain/shared/text.ts: `shared-with-server.test.ts` keeps them equal). */
export const plainLetters = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

/** "CRM · web" -> "CW", "landing-2026" -> "L2", "Café Noir" -> "CN" (first letters of the first two words). */
export function initials(name: string): string {
  const words = plainLetters(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const letters = words.length > 1 ? words.slice(0, 2).map((w) => w[0]) : [...(words[0] ?? '?')].slice(0, 2);
  return letters.join('').toUpperCase();
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "Last activity" of a card: "16:05" today, "Yesterday 22:40", "15/10" this year, "15/10/2025" before; null = never. */
export function lastUsedLabel(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  const time = `${twoDigits(d.getHours())}:${twoDigits(d.getMinutes())}`;
  if (sameDay(d, now)) return time;
  if (sameDay(d, new Date(now.getTime() - 86_400_000))) return tr(`Yesterday ${time}`, `Hôm qua ${time}`);
  const day = `${twoDigits(d.getDate())}/${twoDigits(d.getMonth() + 1)}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day}/${d.getFullYear()}`;
}

/** Lower case without diacritics: "Café" and "cafe" match. */
export const searchKey = (text: string): string => plainLetters(text).toLowerCase();

/** Projects matching the quick-launcher query: name start > name contains > folder contains; ready ones only. */
export function findProjects(projects: readonly ProjectView[], query: string, limit = 8): ProjectView[] {
  const q = searchKey(query.trim());
  const ready = projects.filter((p) => canProject(p, 'launch'));
  if (!q) return ready.slice(0, limit);
  const rank = (p: ProjectView) => {
    const name = searchKey(p.name);
    if (name.startsWith(q)) return 0;
    if (name.includes(q)) return 1;
    return searchKey(p.path).includes(q) ? 2 : -1;
  };
  return ready
    .map((p) => ({ p, r: rank(p) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => x.p);
}

/** "C:\work\tsms-prod\" -> { name: "tsms-prod", parent: "C:\work" }: a folder shown as its name + where it is. */
export function splitFolder(path: string): { name: string; parent: string } {
  const trimmed = path.replace(/[\\/]+$/, '');
  const cut = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'));
  if (cut < 0) return { name: trimmed || path, parent: '' };
  return { name: trimmed.slice(cut + 1), parent: trimmed.slice(0, cut) };
}

/** The project's own page (its conversations first; the owner picks one there to continue it). */
export const projectPageUrl = (p: Pick<ProjectView, 'id'>): string => `/manage/projects/detail/?id=${encodeURIComponent(p.id)}`;

const LAUNCHED: Readonly<Record<LaunchResult['mode'], string>> = {
  new: tr('New session', 'Session mới'),
  resume: tr('Resuming the conversation', 'Tiếp tục conversation'),
  fork: tr('Copy of the conversation', 'Bản sao conversation'),
  'turn-branch': tr('Branched from a turn', 'Nhánh rẽ từ một lượt'),
  continue: tr('Resuming the conversation', 'Tiếp tục conversation'), // launches recorded before decision 53
};

/** Toast after opening a terminal: what was opened, with which account. */
export function launchedMessage(project: Pick<ProjectView, 'name'>, r: Pick<LaunchResult, 'mode' | 'accountEmail'>): string {
  return `${LAUNCHED[r.mode]} · ${project.name} · ${r.accountEmail}`;
}
