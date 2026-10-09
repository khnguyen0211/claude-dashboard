// Part of the composition root: the account-side object graph (Claude Code CLI, logins, limits,
// "Bắt đầu phiên"), each created once per process.
import path from 'node:path';
import { assertNoSwitchInProgress } from '../../lib/accounts/account-switch-lock.js';
import { launchTerminal } from '../infrastructure/claude-code/claude-terminal-launcher.ts';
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
import type { ClaudeCompatibility } from '../application/ports/claude-compatibility.ts';
import { getAccounts } from '../../lib/accounts/account-registry.js';
import { currentLayout } from '../infrastructure/claude-code/claude-config-layout.ts';
import { CompatibilityProbe } from '../infrastructure/claude-code/compatibility-probe.ts';
import type { Account, AccountRouteDeps } from '../interfaces/http/controllers/account-routes.ts';

export interface AccountServices {
  readonly accounts: Omit<AccountRouteDeps, 'verifyStepUp'>;
  readonly compatibility: ClaudeCompatibility;
}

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
  const compatibility = new CompatibilityProbe({
    cli,
    // The live config and every vault: the files a switch would move
    locations: () => {
      const layout = currentLayout();
      return [layout.live(), ...getAccounts().map((a: Account) => layout.vault(a.vaultDir))];
    },
  });
  return {
    compatibility,
    accounts: {
      logins,
      activations,
      limits: new UsageLimitsReader<Account>({ readUsageText: (account) => commands.readUsageText(account) }),
      startUsageWindow: new StartUsageWindow({ cli: commands, activations }),
      transcripts: new TranscriptUsageReader(),
      launchTerminal: overrides.launchTerminal ?? launchTerminal,
      ...(overrides.sessionManager ? { sessionManager: overrides.sessionManager } : {}),
    },
  };
}
