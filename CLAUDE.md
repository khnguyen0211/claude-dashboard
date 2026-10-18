# CLAUDE.md

<!-- The project's instructions for every agent live in AGENTS.md (one source); this file imports it and
     adds only what is specific to Claude Code. Block HTML comments like this one are not sent to Claude. -->
@AGENTS.md

## Claude Code specifics
- Hooks in `.claude/settings.json` enforce rules 1 and 8 and "commit only when asked" before a tool runs, and
  run `npm run check:fast` when you stop after editing code. A denial is a rule, not a glitch: never work
  around it (another shell, another spelling); tell the owner. Details: `docs/agent-evals.md`.
- Path-scoped rules in `.claude/rules/` load by themselves when you touch matching files (UI, tests, the
  Claude Code ACL, tokens and the switch). They are rules like the ones above, not suggestions.
- Start sessions in this folder (`claude-account-dashboard/`) so this file loads at launch.
- Lessons about THIS project go into the repo (`docs/`, `.claude/rules/`), not into your private auto
  memory: other agents and models must see them too. Auto memory is for the owner's personal preferences.
- Use subagents for broad investigations; keep the main context for the change itself.
- Verify UI in a real browser (`npm run test:ui`, then open the screenshots with the Read tool); for a
  refactor that must look identical, use `test/ui/compare-screenshots.mjs` against a baseline.
