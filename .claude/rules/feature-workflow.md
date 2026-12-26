---
paths:
  - "plans/**"
  - "src/**"
  - "web/**"
  - "test/**"
  - "dashboard/**"
  - "mockups/**"
---

# Every feature: Claude Code first, one way per concern, plan ↔ test ↔ review

The owner does not want to repeat these. They hold for EVERY feature (AGENTS.md rules 11–12).

- **Claude Code (rule 11, `docs/claude-code-integration.md`)**:
  - (a) Documented interfaces first. Undocumented formats only for display, behind `src/infrastructure/claude-code/`, degrading
    gracefully. Cached results go through a versioned reader.
  - (b) Do what Claude Code does: the plan maps "Claude Code does X (docs link) → dashboard does X". Never a parallel mechanism.
  - Open questions are answered with real Claude Code (`test/real-claude/`) before coding.
  - Claude Code's vocabulary never appears in domain / application / web / DB: `claude-code-boundary.test.ts` fails.
- **One way per concern** (`docs/feature-workflow.md` §2): use case = class + `Deps` + `#deps`; rules = policy table →
  `allowedActions`; storage = port + `Sqlite*` + migration + ERD; page = Lit light DOM, one store, pure `*-view.ts`; errors =
  `DomainError` chain; wiring = `composition/*-services.ts`. Reuse helpers; never add a second way.
- **Plan ↔ test**:
  - The plan has a behaviour ↔ test matrix (test file per row), and the tests match it.
  - A design change updates the plan at once (plans stay on this machine, never in a commit: decision 102).
  - Bugs: red test first. Flaky test: find the cause.
- **Before "done"**: the self-review of `docs/feature-workflow.md` §3, reported to the owner (what was checked, what is unsure).
- **Shell trap**: text with `\` (regex, Windows paths, `\n`) is written with Edit / Write, never heredoc / `node -e` / sed. It
  broke files several times on 20–21/10/2026.
