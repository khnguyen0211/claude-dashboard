// The pages' only way to reach the server: one typed method per endpoint, JSON in and out.
// A 401 means the session expired or the page was locked: back to the home page.
import type {
  AccountView,
  Activation,
  ApiErrorBody,
  ClaudeSession,
  CompatibilityView,
  ConversationFilter,
  ConversationListView,
  ConversationView,
  FolderSuggestion,
  LaunchRequest,
  LaunchResult,
  OpenFolderRequest,
  OpenFolderResult,
  LimitsReading,
  MarkChange,
  PathInspection,
  ProjectInput,
  ProjectDirView,
  ProjectFileView,
  ProjectView,
  OpenApp,
  Settings,
  LoginView,
  SwitchPreview,
  SwitchResult,
  TokenUsageSummary,
  TurnPageView,
  UsageLimitsReport,
} from './api-types.ts';
import { tr } from './i18n.ts';

/** Error answer of the server: `status` (HTTP) and `body` let callers react, e.g. to a 409. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.error || `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  /** Sessions the server listed with a SESSIONS_CHANGED answer (409), if any. */
  get sessions(): ClaudeSession[] | null {
    const sessions = this.body?.['sessions'];
    return Array.isArray(sessions) ? (sessions as ClaudeSession[]) : null;
  }
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiClientOptions {
  readonly fetch?: Fetch;
  /** The session is over: the page leaves (or not) and forgets what it kept. Every page must say how. */
  readonly onUnauthorized: () => void;
}

export class ApiClient {
  readonly #fetch: Fetch;
  readonly #onUnauthorized: () => void;

  constructor({ fetch: doFetch = (input, init) => fetch(input, init), onUnauthorized }: ApiClientOptions) {
    this.#fetch = doFetch;
    this.#onUnauthorized = onUnauthorized;
  }

  /** GET when `body` is omitted, otherwise POST JSON. Throws ApiError with the server's message. */
  async request<T>(path: string, body?: unknown): Promise<T> {
    const init: RequestInit | undefined =
      body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    const res = await this.#fetch(path, init).catch(() => {
      // the browser only says "Failed to fetch"
      throw new Error(tr('Cannot reach the server. Is it running?', 'Không kết nối được server. Server có đang chạy không?'));
    });
    if (res.status === 401) {
      this.#onUnauthorized(); // session expired/locked -> back to the home page
      throw new ApiError(401, { error: tr('The session has ended', 'Phiên đã hết hạn') });
    }
    const data = (await res.json().catch(() => null)) as unknown;
    if (!res.ok) throw new ApiError(res.status, data as ApiErrorBody | null);
    return data as T;
  }

  // Accounts
  accounts = () => this.request<AccountView[]>('/api/accounts');
  /** Account id -> conversations open with it right now. */
  accountsRunning = () => this.request<Record<string, number>>('/api/accounts/running');
  accountStatus = (id: string) => this.request<AccountView>(`/api/accounts/${id}/status`);
  startDraft = () => this.request<{ id: string }>('/api/accounts', {});
  commitDraft = (id: string) => this.request<AccountView>(`/api/accounts/${id}/commit`, {});
  discardDraft = (id: string) => this.request<{ ok: true }>(`/api/accounts/${id}/discard`, {});
  removeAccount = (id: string, body: { deleteDir: boolean; assertion: unknown }) =>
    this.request<unknown>(`/api/accounts/${id}/delete`, body);
  limits = (id: string, fresh: boolean) => this.request<UsageLimitsReport>(`/api/accounts/${id}/limits${fresh ? '?fresh=1' : ''}`);
  limitHistory = (id: string) => this.request<LimitsReading[]>(`/api/accounts/${id}/limits/history`);
  tokenUsage = (id: string) => this.request<TokenUsageSummary>(`/api/accounts/${id}/usage`);
  switchPreview = (id: string) => this.request<SwitchPreview>(`/api/accounts/${id}/switch-preview`);
  /** `keptPids`: programs that are not recognised as Claude Code and that the owner leaves open. */
  switchTo = (id: string, confirmedPids: readonly number[], keptPids: readonly number[]) =>
    this.request<SwitchResult>(`/api/accounts/${id}/switch`, { confirmedPids, keptPids });
  startUsageWindow = (id: string) => this.request<Activation>(`/api/accounts/${id}/activate`, {});
  /** `confirmedSessions`: how many running sessions the owner accepted to cut off (the answer to ACTIVE_SESSIONS_RUNNING). */
  logout = (id: string, confirmedSessions = 0) => this.request<{ message: string }>(`/api/accounts/${id}/logout`, { confirmedSessions });

  // Web login (`claude auth login` on the server)
  loginStatus = (id: string) => this.request<LoginView>(`/api/accounts/${id}/login`);
  startLogin = (id: string, email: string | undefined) => this.request<LoginView>(`/api/accounts/${id}/login`, { email });
  openLoginTerminal = (id: string) => this.request<{ ok: true }>(`/api/accounts/${id}/login/terminal`, {});
  submitLoginCode = (id: string, code: string) => this.request<LoginView>(`/api/accounts/${id}/login/code`, { code });
  cancelLogin = (id: string) => this.request<LoginView>(`/api/accounts/${id}/login/cancel`, {});

  // Projects: shortcuts to project folders, opening Claude Code there
  projects = () => this.request<ProjectView[]>('/api/projects');
  projectsRunning = () => this.request<Record<string, number>>('/api/projects/running');
  projectTree = (id: string, dir: string) => this.request<ProjectDirView>(`/api/projects/${id}/tree?dir=${encodeURIComponent(dir)}`);
  projectFile = (id: string, path: string) => this.request<ProjectFileView>(`/api/projects/${id}/file?path=${encodeURIComponent(path)}`);
  openProjectEntry = (id: string, path: string, app: OpenApp) => this.request<{ ok: true }>(`/api/projects/${id}/open`, { path, app });
  projectSuggestions = () => this.request<FolderSuggestion[]>('/api/projects/suggestions');
  pickProjectFolder = (start?: string) => this.request<{ path: string | null }>('/api/projects/pick-folder', start ? { start } : {});
  inspectProjectPath = (path: string) => this.request<PathInspection>('/api/projects/inspect', { path });
  addProject = (input: ProjectInput) => this.request<ProjectView>('/api/projects', input);
  updateProject = (id: string, changes: ProjectInput) => this.request<ProjectView>(`/api/projects/${id}/update`, changes);
  removeProject = (id: string) => this.request<{ ok: true }>(`/api/projects/${id}/remove`, {});
  openFolder = (request: OpenFolderRequest) => this.request<OpenFolderResult>('/api/folders/open', request);
  launchProject = (id: string, request: LaunchRequest) => this.request<LaunchResult>(`/api/projects/${id}/launch`, request);

  // A project's conversations (Claude Code's transcripts, indexed on the server)
  projectConversations = (id: string, { q = '', starred = false, running = false }: ConversationFilter = {}) =>
    this.request<ConversationListView>(
      `/api/projects/${id}/conversations?q=${encodeURIComponent(q)}${starred ? '&starred=1' : ''}${running ? '&running=1' : ''}`,
    );
  /** A page of its turns: the latest ones, or those before turn `before` ("Show earlier turns"). */
  projectConversation = (id: string, sessionId: string, before: number | null = null) =>
    this.request<TurnPageView>(`/api/projects/${id}/conversations/${sessionId}${before === null ? '' : `?before=${before}`}`);
  markConversation = (id: string, sessionId: string, change: MarkChange) =>
    this.request<ConversationView>(`/api/projects/${id}/conversations/${sessionId}/mark`, change);

  // Last real /usage figures of every account, settings
  lastKnownLimits = () => this.request<Record<string, LimitsReading>>('/api/accounts/limits/latest');
  settings = () => this.request<Settings>('/api/settings');
  updateSettings = (changes: Partial<Settings>) => this.request<Settings>('/api/settings', changes);

  // Project-shared memory

  // Passkey gate of the home page (public routes)
  authStatus = () => this.request<{ registered: boolean; authenticated: boolean }>('/api/auth/status');
  loginOptions = () => this.request<unknown>('/api/auth/login/options', {});
  loginVerify = (assertion: unknown) => this.request<{ ok: true }>('/api/auth/login/verify', assertion);
  registerOptions = (setupCode: string) => this.request<unknown>('/api/auth/register/options', { setupCode });
  registerVerify = (attestation: unknown) => this.request<{ ok: true }>('/api/auth/register/verify', attestation);

  // Step-up and system
  stepUpOptions = (action: string, targetId: string) => this.request<unknown>('/api/auth/step-up/options', { action, accountId: targetId });
  lock = () => this.request<{ ok: true }>('/api/auth/logout', {});
  compatibility = () => this.request<CompatibilityView>('/api/system/compatibility');
}
