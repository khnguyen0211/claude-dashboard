// State of the Projects page (/manage/projects/): what the server said last. Components render from it.
import type { FolderSuggestion, LimitsReading, ProjectView, Settings } from '../shared/api-types.ts';
import { Store } from '../shared/store.ts';

/** The account the machine (and so every terminal) uses, with its last real /usage figures. */
export interface MachineAccount {
  readonly email: string;
  readonly session: number | null;
  readonly week: number | null;
}

export interface ProjectsState {
  /** null until the first answer (faded card shapes are shown). */
  readonly projects: readonly ProjectView[] | null;
  readonly listError: string | null;
  /** Claude Code processes per project id (loaded after the list: it is slower). */
  readonly running: Readonly<Record<string, number>>;
  /** undefined = loading, null = ~/.claude is logged in as no account. */
  readonly account: MachineAccount | null | undefined;
  readonly suggestions: readonly FolderSuggestion[];
  readonly settings: Settings | null;
  /** "<projectId>:<mode>" of launches in flight (their buttons show "Opening…"). */
  readonly busy: ReadonlySet<string>;
}

export type ProjectsStore = Store<ProjectsState>;

export const createProjectsStore = (): ProjectsStore =>
  new Store<ProjectsState>({
    projects: null,
    listError: null,
    running: {},
    account: undefined,
    suggestions: [],
    settings: null,
    busy: new Set(),
  });

/** Session / week percent of a reading: the first limit of each kind, as the Accounts page shows them. */
export function machineAccount(email: string, reading: LimitsReading | undefined): MachineAccount {
  const find = (kind: string) => reading?.limits.find((l) => l.kind === kind)?.percent ?? null;
  return { email, session: find('session'), week: find('week') };
}
