// English wording of the Claude Code compatibility checks (same table as compatibility-messages-vi.ts).
import type { BlockingCheck, CompatibilityIssue, WarningCheck } from '../application/ports/claude-compatibility.ts';

const MESSAGES: { readonly [C in BlockingCheck | WarningCheck]: (subject: string | null, verifiedUpTo: string) => string } = {
  'credentials-in-keychain': () =>
    'Claude Code on macOS keeps the token in the Keychain, not in .credentials.json, so the dashboard cannot move it.',
  'credentials-format-changed': (subject) =>
    `The token file ${subject ?? ''} no longer has the format the dashboard knows (claudeAiOauth is missing). Claude Code may have changed how it keeps the token.`,
  'claude-not-found': () => 'The claude command was not found on PATH.',
  'version-unreadable': (subject) => `Could not read the version of Claude Code${subject ? ` ("${subject}")` : ''}.`,
  'version-not-verified': (subject, verifiedUpTo) =>
    `Claude Code ${subject ?? ''} is newer than the one the dashboard was verified with (${verifiedUpTo}). Switching still works and checks its own result; report anything odd.`,
  'transcript-format-changed': (subject) =>
    `Claude Code's transcripts have a kind of line the dashboard does not know (${subject ?? ''}): some conversations may miss their title; Resume still works.`,
  'turn-branch-unavailable': (subject) =>
    `Conversations cannot be branched (Agent SDK ${subject ?? 'not installed'} does not work): the "Branch from here" button is hidden; Resume and Copy still work.`,
  'turn-branch-version-not-verified': (subject) =>
    `Agent SDK ${subject ?? ''} was not verified with the real Claude Code (run test/real-claude/turn-branch.real.js, then add it to verified-turn-branch-versions.json). Branching still works.`,
};

export function describeCompatibilityIssueEn(issue: Pick<CompatibilityIssue, 'check' | 'subject'>, verifiedUpTo = ''): string {
  return MESSAGES[issue.check](issue.subject, verifiedUpTo);
}
