// `claude-switch doctor`: does Claude Code on this machine still match what the switch assumes, and
// which ~/.claude.json keys are not classified yet (B5)? Read-only. Exit code 1 when the switch is
// locked. Lines are printed as given; the CLI turns them into ASCII.
import type { ClaudeCompatibility } from '../../application/ports/claude-compatibility.ts';
import { describeCompatibilityIssueEn } from '../../i18n/compatibility-messages-en.ts';

export interface KeyPolicyReport {
  readonly checkedAt: string;
  readonly claudeCodeVersion: string;
  /** Keys of the live state file that look account-related but are not classified. */
  readonly unclassified: readonly string[];
}

export interface DoctorDeps {
  readonly compatibility: ClaudeCompatibility;
  readonly keyPolicy: () => KeyPolicyReport;
  readonly print: (line: string) => void;
}

/** @returns the process exit code */
export async function runDoctor({ compatibility, keyPolicy, print }: DoctorDeps): Promise<number> {
  const report = await compatibility.report();
  print(`Claude Code: ${report.claudeVersion ?? '?'} (switch verified up to ${report.verifiedUpTo})`);
  print(`Switch: ${report.switchAllowed ? 'allowed' : 'LOCKED'}`);
  for (const issue of report.issues) print(`  ${issue.blocking ? '!!' : ' !'} ${describeCompatibilityIssueEn(issue, report.verifiedUpTo)}`);

  const keys = keyPolicy();
  print(`Account-scoped keys: list checked ${keys.checkedAt} against Claude Code ${keys.claudeCodeVersion}`);
  if (keys.unclassified.length) {
    print('  Keys that look account-related but are not classified (decide: moves with the account, or shared):');
    for (const key of keys.unclassified) print(`    - ${key}`);
  } else {
    print('  No unclassified keys.');
  }
  return report.switchAllowed ? 0 : 1;
}
