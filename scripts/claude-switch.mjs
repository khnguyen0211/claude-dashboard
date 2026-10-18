#!/usr/bin/env node
// Shell-agnostic entry of `claude-switch` (the PowerShell wrapper claude-switch.ps1 calls it).
// Single-active-account model: switching changes THE account of the whole machine (every shell,
// IDE and new session uses ~/.claude), until the next switch. Commands: src/interfaces/cli/claude-switch-cli.ts.
// Output for people is ASCII: Windows PowerShell 5.1 consoles mangle UTF-8 diacritics.
import readline from 'node:readline/promises';
import { composeAppServices } from '../src/composition/app-services.ts';
import { startupRecovery } from '../src/composition/startup.ts';
import { DomainError } from '../src/domain/shared/domain-error.ts';
import { stripDiacritics } from '../src/domain/shared/text.ts';
import { formatErrorAscii } from '../src/i18n/format-error.ts';
import { AccountScopedKeyPolicy } from '../src/infrastructure/claude-code/account-scoped-key-policy.ts';
import { currentLayout } from '../src/infrastructure/claude-code/claude-config-layout.ts';
import { pickLatestConversation } from '../src/infrastructure/claude-code/claude-project-dirs.ts';
import { readState } from '../src/infrastructure/claude-code/state-file.ts';
import { resolveAppPaths } from '../src/infrastructure/system/app-paths.ts';
import { runClaudeSwitch } from '../src/interfaces/cli/claude-switch-cli.ts';
import { runDoctor } from '../src/interfaces/cli/doctor-command.ts';

const say = (line) => console.log(stripDiacritics(String(line)));

async function confirm(question) {
  if (!process.stdin.isTTY) return null;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

async function main(args) {
  const paths = resolveAppPaths();
  // The CLI never runs a step-up action (delete, project memory): those stay on the dashboard
  const app = composeAppServices({ paths, stepUp: { verify: async () => { throw new DomainError('STEP_UP_REQUIRED'); } } });
  try {
    startupRecovery(paths, app, say); // data migration, JSON → app.db, crashed switch: before anything reads state
    const keyPolicy = () => {
      const policy = AccountScopedKeyPolicy.load();
      return { checkedAt: policy.checkedAt, claudeCodeVersion: policy.claudeCodeVersion, unclassified: policy.unclassifiedCandidates(readState(currentLayout().live())) };
    };
    return await runClaudeSwitch(args, app, {
      say,
      out: (line) => console.log(line),
      confirm,
      pickConversation: (dir) => pickLatestConversation(currentLayout().live().projectsDir, dir),
      doctor: () => runDoctor({ compatibility: app.compatibility, keyPolicy, print: say }),
      cwd: process.cwd(),
    });
  } finally {
    app.dispose();
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    // Expected failures: their message. Bugs: the generic message, then the stack for diagnosis.
    console.error(formatErrorAscii(err));
    if (!DomainError.is(err)) console.error(err?.stack ?? err);
    process.exitCode = 1;
  },
);
