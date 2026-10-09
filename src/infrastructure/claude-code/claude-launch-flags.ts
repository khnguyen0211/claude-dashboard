// Owner's rule: every Claude Code session this project starts runs with permission checks bypassed,
// so Claude never stops to ask before a tool call. One constant for every launch path (terminal
// window, `claude -p` runs, tests); scripts/claude-switch.ps1 cannot import it and repeats it as $skip.
// `--dangerously-skip-permissions`: "Bypass all permission checks" (claude --help, Claude Code 2.1.292).
export const SKIP_PERMISSIONS_FLAG = '--dangerously-skip-permissions';
