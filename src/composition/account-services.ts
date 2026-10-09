// Part of the composition root: the account-side object graph (Claude Code CLI, logins, limits,
// "Bắt đầu phiên"), each created once per process.
import path from 'node:path';
import { assertNoSwitchInProgress } from '../../lib/accounts/account-switch-lock.js';
import { launchTerminal } from '../../lib/accounts/claude-terminal-launcher.js';
import { VaultIdentityGuard } from '../../lib/accounts/vault-identity-guard.js';
import { StartUsageWindow } from '../application/accounts/start-usage-window.ts';
import { ClaudeCliRunner } from '../infrastructure/claude-code/claude-cli-runner.ts';
import { ClaudeCodeCommands } from '../infrastructure/claude-code/claude-code-commands.ts';
import { ClaudeLoginSessions } from '../infrastructure/claude-code/claude-login-sessions.ts';
import { ensureVaultOnboarded } from '../infrastructure/claude-code/vault-onboarding.ts';
import { TranscriptUsageReader } from '../infrastructure/claude-code/transcript-usage-reader.ts';
import { UsageLimitsReader } from '../infrastructure/claude-code/usage-limits-reader.ts';
import { JsonActivationRepository } from '../infrastructure/persistence/json-activation-repository.ts';
import type { AppPaths } from '../infrastructure/system/app-paths.ts';
import type { Account, AccountRouteDeps } from '../interfaces/http/controllers/account-routes.ts';

export type AccountServices = Omit<AccountRouteDeps, 'verifyStepUp'>;

export interface AccountServiceOverrides {
  readonly launchTerminal?: AccountRouteDeps['launchTerminal'];
  readonly sessionManager?: AccountRouteDeps['sessionManager'];
}

export function composeAccountServices(paths: AppPaths, overrides: AccountServiceOverrides = {}): AccountServices {
  // Any `claude` that may refresh a token is refused while a switch holds the lock (B1)
  const cli = new ClaudeCliRunner({ beforeTokenUse: assertNoSwitchInProgress });
  const logins = new ClaudeLoginSessions<Account>({
    cli,
    protectVault: (account) => VaultIdentityGuard.forAccount(account),
    afterLogin: (account) => void ensureVaultOnboarded(account),
  });
  const commands = new ClaudeCodeCommands({ cli, logins });
  const activations = new JsonActivationRepository(path.join(paths.dataDir, 'session-activations.json'));
  return {
    logins,
    activations,
    limits: new UsageLimitsReader<Account>({ readUsageText: (account) => commands.readUsageText(account) }),
    startUsageWindow: new StartUsageWindow({ cli: commands, activations }),
    transcripts: new TranscriptUsageReader(),
    launchTerminal: overrides.launchTerminal ?? launchTerminal,
    ...(overrides.sessionManager ? { sessionManager: overrides.sessionManager } : {}),
  };
}
