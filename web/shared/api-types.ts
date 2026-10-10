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
export type { ProjectMemoryOwnerView, ProjectMemoryStatus } from '../../src/application/ports/project-memory.ts';
export type { TerminalLaunch, TerminalMode } from '../../src/application/ports/terminal-launcher.ts';
export type { UsageLimit, UsageLimitsReport } from '../../src/application/ports/usage-sources.ts';
export type { TokenUsageSummary, TokenUsageTotals } from '../../src/domain/usage/usage-summary.ts';

/** GET /api/system/compatibility: the report plus a Vietnamese message per issue. */
export interface CompatibilityView extends Omit<CompatibilityReport, 'issues'> {
  readonly issues: ReadonlyArray<CompatibilityIssue & { readonly message: string }>;
}

/** GET /api/projects */
export interface KnownProjects {
  readonly enabled: ProjectMemoryStatus[];
  readonly suggestions: string[];
}

/** POST /api/projects/enable: the new status plus what the memory merge did. */
export interface ProjectMemoryEnabled extends ProjectMemoryStatus {
  readonly merge: { readonly copied: readonly string[]; readonly keptBoth: readonly string[] };
}

/** Body of every error answer (plus extra data such as `sessions` on SESSIONS_CHANGED). */
export interface ApiErrorBody {
  readonly error?: string;
  readonly code?: string;
  readonly [extra: string]: unknown;
}
