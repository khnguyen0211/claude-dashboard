// The shapes the dashboard API returns, imported type-only from the server code (one source: a change
// on the server that breaks the page is a type error in web/, not a blank screen). Type-only imports
// are erased by esbuild; `npm run depcruise` forbids any other import from src/.
import type { CompatibilityIssue, CompatibilityReport } from '../../src/application/ports/claude-compatibility.ts';
import type { ProjectMemoryStatus } from '../../src/application/ports/project-memory.ts';

export type { AccountView } from '../../src/application/accounts/account-reader.ts';
export type { SwitchPreview, SwitchResult } from '../../src/application/accounts/switch/switch-account.ts';
export type { AccountAction } from '../../src/domain/account/account-policy.ts';
export type { AccountState } from '../../src/domain/account/account-state.ts';
export type { Activation } from '../../src/application/ports/activation-repository.ts';
export type { ClaudeSession } from '../../src/application/ports/claude-session-manager.ts';
export type { LoginView } from '../../src/application/ports/claude-logins.ts';
export type { ProjectMemoryEnabled, ProjectMemoryOwnerView, ProjectMemoryStatus } from '../../src/application/ports/project-memory.ts';
export type { TerminalLaunch, TerminalMode } from '../../src/application/ports/terminal-launcher.ts';
export type {
  UsageContributors,
  UsageLimit,
  UsageLimitsReport,
  UsagePeriod,
  UsageShareGroup,
  WindowProgress,
} from '../../src/application/ports/usage-sources.ts';
export type { TokenUsageSummary, TokenUsageTotals } from '../../src/domain/usage/usage-summary.ts';
export type { FolderSuggestion, PathInspection, ProjectView } from '../../src/application/projects/project-queries.ts';
export type { LaunchRequest, LaunchResult } from '../../src/application/projects/launch-project.ts';
export type { ClaudeSetup, ProjectDirView, ProjectEntryView, ProjectFileView } from '../../src/application/projects/browse-project.ts';
export type { FileContent, OpenApp } from '../../src/application/ports/project-files.ts';
export type { LimitsReading } from '../../src/application/ports/usage-limit-history.ts';
export type { ColorMode, Language, Settings, TerminalApp, UiTheme } from '../../src/domain/settings/app-settings.ts';
export type { ProjectAction, ProjectState } from '../../src/domain/project/project-policy.ts';
export type {
  ConversationFilter,
  ConversationListView,
  ConversationView,
  TurnPageView,
  TurnView,
} from '../../src/application/conversations/conversation-view.ts';
export type { MarkChange } from '../../src/application/conversations/mark-conversation.ts';
export type { ConversationAction, ConversationState, IfRunning } from '../../src/domain/conversation/conversation-policy.ts';
export type { ToolUse, Turn } from '../../src/domain/conversation/conversation-turns.ts';

/** POST /api/projects and …/update: the fields the forms send. */
export interface ProjectInput {
  readonly path?: string;
  readonly name?: string;
  readonly color?: string;
  readonly pinned?: boolean;
}

/** GET /api/system/compatibility: the report plus a Vietnamese message per issue. */
export interface CompatibilityView extends Omit<CompatibilityReport, 'issues'> {
  readonly issues: ReadonlyArray<CompatibilityIssue & { readonly message: string }>;
}

/** GET /api/memory-shares */
export interface KnownProjects {
  readonly enabled: ProjectMemoryStatus[];
  readonly suggestions: string[];
}

/** Body of every error answer (plus extra data such as `sessions` on SESSIONS_CHANGED). */
export interface ApiErrorBody {
  readonly error?: string;
  readonly code?: string;
  readonly [extra: string]: unknown;
}
