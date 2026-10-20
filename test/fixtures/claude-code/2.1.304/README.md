# Transcript fixtures — Claude Code 2.1.304 (20/10/2026)

Transcripts written by the REAL Claude Code 2.1.304 (Haiku), by `test/real-claude/transcript-contract.real.js`
(`CAD_WRITE_FIXTURES=1`), in a throwaway folder. They are what `test/unit/claude-code/transcript-line-parser.test.ts`
checks the parser against (plans/05-conversations-implementation.md §2.3).

**Sanitized** (`test/real-claude/fixture-sanitizer.js`): user / assistant / title lines keep their content (only the
scenarios' own prompts and Haiku's replies); every other line keeps only its structure (type, ids, parent links,
time, cwd), because those carry the API request, the system prompt and the context Claude Code attaches. Paths:
the throwaway folder is `C:\fixture\project`, its sub-folder `C:\fixture\project\sub`; the home is `C:\Users\owner`.

| File (`<folder>-<scenario>-<session id>`) | Scenario (what was run) |
|---|---|
| `root-tools-41baee5c…` | `claude --session-id <id> '<prompt: Write notes.txt, Read it, run echo done>'`, then `claude --resume <id> '/rename fixture-renamed'` |
| `sub-sub-6486b651…` | in `sub`: a prompt, then `claude --resume <id> '/compact'` |
| `root-print-566cf4a5…` | `claude -p --session-id <id> 'Reply with the single word print'` (entrypoint `sdk-cli`) |
| `root-fork-90d4d834…` | `claude --resume <tools id> --fork-session --session-id 90d4d834… '<prompt>'` |
| `root-extra-dc5dfd39…` | the file `/clear` started (`claude --resume <fork id> '/clear'`) |
| `root-extra-8bd6d036…` | the file `/branch fixture-branch` started from the tools session (lines carry `forkedFrom`) |
| `sub-move-bf21432e…` | a prompt in the project folder, then `/cd sub`: the file moved to `sub`'s storage (`relocated` line) |

Not here: a session that only ran a local command (`/cost`) — 2.1.304 writes no transcript for it; a background
session (`claude --bg`) — its facts are asserted by the contract test, not kept; a rewind (`/rewind` needs the
keyboard) — its shape was measured on real transcripts (plans/05 §2.2).
