// Does Claude Code on this machine still work the way the switch assumes (N1)? The switch moves
// `.credentials.json` files; if Claude Code stored tokens elsewhere or changed that file, a switch
// would "succeed" without moving anything. So:
//   - blocking checks (files only, synchronous, cheap): run before EVERY switch; a failure locks it
//   - warnings (need `claude --version`): shown on the dashboard and by `claude-switch doctor`
//   - transcript format (decision 50): a warning when the newest transcripts hold line types the parser does not know
import fs from 'node:fs';
import type {
  BlockingCheck,
  ClaudeCompatibility,
  CompatibilityIssue,
  CompatibilityReport,
} from '../../application/ports/claude-compatibility.ts';
import type { ClaudeConfigLocation } from '../../application/ports/claude-config-location.ts';
import type { TurnBranchSupport } from '../../application/ports/turn-brancher.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { readJsonOrNull } from '../persistence/json-file.ts';
import type { ClaudeCliRunner } from './claude-cli-runner.ts';
import { checkTranscriptFormat } from './conversations/transcript-structure-probe.ts';

/**
 * Newest Claude Code version the real tests passed with (26/12/2026: npm run test:real-claude). The format of the token files is not
 * taken from this: the probe looks at the files themselves every time.
 */
export const VERIFIED_UP_TO = '2.1.358';

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)/;

/** -1 / 0 / 1 for dotted numeric versions. */
export function compareVersions(a: string, b: string): number {
  const pa = VERSION_RE.exec(a)?.slice(1).map(Number) ?? [];
  const pb = VERSION_RE.exec(b)?.slice(1).map(Number) ?? [];
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0) ? -1 : 1;
  return 0;
}

/** Blocking checks over the live config and the vaults (no process started). */
export function findBlockingIssues(
  locations: readonly Pick<ClaudeConfigLocation, 'credentialsFile'>[],
  platform: NodeJS.Platform = process.platform,
): CompatibilityIssue[] {
  // Claude Code docs (credential management): on macOS the token is in the encrypted Keychain
  if (platform === 'darwin') return [{ check: 'credentials-in-keychain', blocking: true, subject: null }];
  const issues: CompatibilityIssue[] = [];
  for (const { credentialsFile } of locations) {
    if (!fs.existsSync(credentialsFile)) continue;
    const creds = readJsonOrNull(credentialsFile);
    const isEmpty = creds !== null && typeof creds === 'object' && Object.keys(creds).length === 0;
    if (!isEmpty && !(creds as { claudeAiOauth?: unknown } | null)?.claudeAiOauth) {
      issues.push({ check: 'credentials-format-changed', blocking: true, subject: credentialsFile });
    }
  }
  return issues;
}

/** Throws SWITCH_BLOCKED_INCOMPATIBLE when a blocking check fails. */
export function assertSwitchSupported(
  locations: readonly Pick<ClaudeConfigLocation, 'credentialsFile'>[],
  platform?: NodeJS.Platform,
): void {
  const [issue] = findBlockingIssues(locations, platform);
  if (issue) throw new DomainError('SWITCH_BLOCKED_INCOMPATIBLE', { check: issue.check as BlockingCheck, subject: issue.subject ?? '' });
}

export class CompatibilityProbe implements ClaudeCompatibility {
  readonly #cli: ClaudeCliRunner;
  readonly #locations: () => readonly Pick<ClaudeConfigLocation, 'credentialsFile'>[];
  readonly #projectsDir: (() => string) | null;
  readonly #turnBranching: (() => TurnBranchSupport) | null;
  readonly #now: () => Date;

  constructor({
    cli,
    locations,
    projectsDir = null,
    turnBranching = null,
    now = () => new Date(),
  }: {
    cli: ClaudeCliRunner;
    locations: () => readonly Pick<ClaudeConfigLocation, 'credentialsFile'>[];
    /** The live config's transcripts, checked for an unknown format; null = not checked. */
    projectsDir?: (() => string) | null;
    /** What makes turn branches (plans/09 §3.4): unavailable / not verified = a warning. */
    turnBranching?: (() => TurnBranchSupport) | null;
    now?: () => Date;
  }) {
    this.#cli = cli;
    this.#locations = locations;
    this.#projectsDir = projectsDir;
    this.#turnBranching = turnBranching;
    this.#now = now;
  }

  async report(): Promise<CompatibilityReport> {
    const issues = findBlockingIssues(this.#locations());
    const claudeVersion = await this.#readVersion(issues);
    if (claudeVersion && compareVersions(claudeVersion, VERIFIED_UP_TO) > 0)
      issues.push({ check: 'version-not-verified', blocking: false, subject: claudeVersion });
    if (this.#projectsDir) issues.push(...checkTranscriptFormat(this.#projectsDir()));
    const branching = this.#turnBranching?.();
    if (branching && branching.state !== 'ok')
      issues.push({
        check: branching.state === 'unavailable' ? 'turn-branch-unavailable' : 'turn-branch-version-not-verified',
        blocking: false,
        subject: branching.engineVersion,
      });
    return {
      checkedAt: this.#now().toISOString(),
      claudeVersion,
      verifiedUpTo: VERIFIED_UP_TO,
      switchAllowed: !issues.some((i) => i.blocking),
      issues,
    };
  }

  /** `claude --version` prints e.g. "2.1.295 (Claude Code)". Adds a warning when unreadable. */
  async #readVersion(issues: CompatibilityIssue[]): Promise<string | null> {
    try {
      const { stdout } = await this.#cli.run({ envConfigDir: null }, ['--version'], { timeoutMs: 15_000, mayRefreshToken: false });
      const version = VERSION_RE.exec(stdout.trim())?.[0] ?? null;
      if (!version) issues.push({ check: 'version-unreadable', blocking: false, subject: stdout.trim().slice(0, 80) || null });
      return version;
    } catch (err) {
      issues.push({
        check: DomainError.is(err, 'CLAUDE_NOT_FOUND') ? 'claude-not-found' : 'version-unreadable',
        blocking: false,
        subject: null,
      });
      return null;
    }
  }
}
