// Whether Claude Code on this machine still matches what the token-moving switch assumes.
// Blocking issues lock the switch; warnings are only shown.

export type BlockingCheck = 'credentials-in-keychain' | 'credentials-format-changed';
export type WarningCheck =
  | 'claude-not-found'
  | 'version-unreadable'
  | 'version-not-verified'
  | 'transcript-format-changed'
  | 'turn-branch-unavailable'
  | 'turn-branch-version-not-verified';

export interface CompatibilityIssue {
  readonly check: BlockingCheck | WarningCheck;
  readonly blocking: boolean;
  /** A file or version the owner can look at. */
  readonly subject: string | null;
}

export interface CompatibilityReport {
  readonly checkedAt: string;
  readonly claudeVersion: string | null;
  /** Newest Claude Code version the switch was verified against. */
  readonly verifiedUpTo: string;
  readonly switchAllowed: boolean;
  readonly issues: CompatibilityIssue[];
}

export interface ClaudeCompatibility {
  report(): Promise<CompatibilityReport>;
}
