// The "which account?" popup of a launch (plans/16): what it lists and when it is worth asking. Pure, unit-tested in Node
// (test/unit/web/launch-view.test.ts). Who may open a project is the server's answer (`allowedActions`), never derived here.
import type { AccountView, FolderSuggestion, LimitsReading, ProjectView } from '../shared/api-types.ts';
import { clockTime } from '../shared/account-format.ts';
import { tr } from '../shared/i18n.ts';
import { machineAccount } from '../projects/projects-store.ts';

export interface LaunchQuestion {
  /** null = no project: the popup asks for the folder too. */
  readonly project: Pick<ProjectView, 'name'> | null;
  /** choose = Claude Code's own list of conversations. */
  readonly mode: 'new' | 'resume' | 'fork' | 'turn-branch' | 'choose';
  /** Of the conversation: the account the dashboard last opened it with; null = not known. */
  readonly lastAccountEmail?: string | null;
}

export interface LaunchChoice {
  /** null = whoever ~/.claude is signed in as, when that is not an account of the dashboard. */
  readonly id: string | null;
  readonly email: string;
  /** The machine's account: first, and always the one chosen at the start. */
  readonly machine: boolean;
  /** Last real `/usage` figures and when they were read; null = never read. */
  readonly session: number | null;
  readonly week: number | null;
  readonly readAt: string | null;
}

/** The machine's account first, then the others that may open a project, in the order of the Accounts page. */
export function launchChoices(accounts: readonly AccountView[], limits: Readonly<Record<string, LimitsReading>>): LaunchChoice[] {
  const usable = accounts.filter((a) => a.allowedActions.includes('openProject'));
  const choices = usable.map((a): LaunchChoice => {
    const { email, session, week } = machineAccount(a.email ?? a.id, limits[a.id]);
    const readAt = limits[a.id]?.fetchedAt;
    return { id: a.id, email, machine: a.state === 'active', session, week, readAt: readAt ? clockTime(new Date(readAt)) : null };
  });
  const machine = choices.find((c) => c.machine) ?? {
    id: null,
    email: tr("This machine's account (not in the dashboard)", 'Account của máy (không có trong dashboard)'),
    machine: true,
    session: null,
    week: null,
    readAt: null,
  };
  return [machine, ...choices.filter((c) => !c.machine)];
}

const TITLES: Readonly<Record<LaunchQuestion['mode'], string>> = {
  new: tr('New conversation', 'Conversation mới'),
  resume: tr('Resume the conversation', 'Tiếp tục conversation'),
  fork: tr('Copy of the conversation', 'Bản sao conversation'),
  'turn-branch': tr('Branch of the conversation', 'Rẽ nhánh conversation'),
  choose: tr('Resume a session', 'Tiếp tục session'),
};

export function launchTitle(q: LaunchQuestion): string {
  if (q.project) return `${TITLES[q.mode]} · ${q.project.name}`;
  return q.mode === 'choose' ? TITLES.choose : tr('Open Claude', 'Mở Claude');
}

/** What the folder can be chosen from in one click: the projects whose folder is there, then folders Claude Code opened. */
export function folderChoices(projects: readonly ProjectView[], opened: readonly FolderSuggestion[]): FolderSuggestion[] {
  const own = projects.filter((p) => p.allowedActions.includes('launch')).map((p) => ({ path: p.path, lastUsedAt: p.lastUsedAt }));
  const known = new Set(own.map((p) => p.path.toLowerCase()));
  return [...own, ...opened.filter((o) => !known.has(o.path.toLowerCase()))];
}

/** Under an account's name: what the owner should know before choosing it; '' = nothing. */
export function choiceNote(c: LaunchChoice, terminals: number): string {
  const open = terminals ? tr(`${terminals} running`, `${terminals} đang chạy`) : '';
  return [c.machine ? tr('In use on this machine', 'Đang dùng cho cả máy') : '', open].filter(Boolean).join(' · ');
}

/**
 * A conversation belongs to the account that wrote it: with another one Claude Code asks first and goes on in a copy (its own
 * dialog, 2.1.341), and its cache stays behind, so the first prompt sends everything again.
 */
export function cacheWarning(q: LaunchQuestion, c: LaunchChoice): string {
  if (q.mode === 'new') return '';
  const known = q.lastAccountEmail ?? null;
  if (known === null ? c.machine : known === c.email) return '';
  return known === null
    ? tr(
        'If this conversation is of another account, Claude Code asks first: choose "Copy to … and continue". The first prompt then sends all of it again.',
        'Nếu conversation này là của account khác, Claude Code sẽ hỏi trước: chọn "Copy to … and continue". Prompt đầu tiên khi đó gửi lại toàn bộ.',
      )
    : tr(
        `Last opened with ${known}. Claude Code asks first: choose "Copy to … and continue". The first prompt then sends all of it again.`,
        `Lần trước mở bằng ${known}. Claude Code sẽ hỏi trước: chọn "Copy to … and continue". Prompt đầu tiên khi đó gửi lại toàn bộ.`,
      );
}
