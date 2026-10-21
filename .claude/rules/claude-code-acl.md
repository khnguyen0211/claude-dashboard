---
paths:
  - "src/infrastructure/claude-code/**"
  - "src/infrastructure/os/**"
  - "scripts/**"
  - "test/real-claude/**"
---

# Claude Code anti-corruption layer (files, flags, processes)

The two criteria every Claude-related feature follows (documented first; do what Claude Code does) and the procedure for
a new one (Harness…): `docs/claude-code-integration.md`. The boundary is machine-checked by
`test/unit/project/claude-code-boundary.test.ts`: add new Claude Code vocabulary to its list.

- Everything about Claude Code's files (`.credentials.json`, `~/.claude.json` keys, transcripts), flags and
  output formats lives in `src/infrastructure/claude-code/`. Other layers use its ports/types only.
- **Only rely on what Claude Code documents or prints** (`claude --help`, `claude agents --json`,
  `claude auth …`, settings/hooks docs). Never invent a flag or a format. Write down the Claude Code
  version you verified a behaviour with (code comment or `docs/decisions.md`).
- **Transcripts** (`~/.claude/projects/<slug>/<sid>.jsonl`): only the location, slug rule, sid = file name, retention
  and the CLI flags are documented. The line format is internal to Claude Code and "changes between versions"
  (docs, sessions page), so parsing it is display-only (decision 50): an unknown format degrades to `unreadable`
  and never blocks resume / fork. Known-but-ignored line types are DATA (`transcript-line-types.json`). Mirror
  Claude Code's own semantics (decision 48): hide `-p`/SDK/`/loop` sessions, title order, `--continue` scope,
  rewound branches are not the conversation. A running process's session id comes only from
  `claude agents --json` (`/clear`, `/resume`, `/branch` switch it mid-process; the command line is stale).
- Transcript fixtures come from REAL Claude Code (`test/real-claude/transcript-contract.real.js`,
  `CAD_WRITE_FIXTURES=1`) and ALWAYS go through `test/real-claude/fixture-sanitizer.js`: raw transcripts carry
  the system prompt, the owner's CLAUDE.md / memory and e-mail. Grep a new fixture for the user name and "@"
  before committing it.
- Start `claude` **only through `ClaudeCliRunner`**: no shell (the npm shim is resolved to the package's
  `claude.exe`; unknown shims go through `cmd.exe` with quoted, checked arguments), env from
  `claudeEnvFor` (drops npm's `node_modules\.bin` from PATH: it once made the app run a stray old Claude
  Code), always `--dangerously-skip-permissions` (`SKIP_PERMISSIONS_FLAG`).
- Every token-using spawn (`claude -p`, login, logout) is refused while a switch holds the lock
  (`ClaudeCliRunner` checks `SwitchLock` before spawning).
- Which `~/.claude.json` keys follow the account on a switch is DATA
  (`account-scoped-state-keys.json`, with the date/version it was checked). Never add a key on a guess:
  `claude-switch doctor` lists unclassified keys for the owner to decide.
- If Claude Code changes how it stores tokens, the compatibility probe must **lock the switch**
  (`SWITCH_BLOCKED_INCOMPATIBLE`) instead of "succeeding" without moving anything.
- Process handling (list, close, ancestor sessions) is tested against the real Claude Code with
  `npm run test:real-claude` (only processes the test starts). Windows reuses PIDs: parent links are trusted
  only when the parent was created before the child.
