# AGENTS.md — Claude Account Dashboard

Entry point for every coding agent (Claude Code imports this file from `CLAUDE.md`; Codex, Cursor,
Copilot… read it directly). Keep it under 200 lines: details live in `docs/`, read them when the task
touches their topic. Code, comments, console, scripts, CLI in English only (decision 91); docs in Vietnamese, `README.md` in English (decision 102); pages in BOTH English (default) and Vietnamese (decision 74).

## What this is
A local, single-owner web app (Windows, Node 24) to run several Claude Code accounts on one machine:
**one active account for the whole machine** (its token in `~/.claude`), the others in vaults
`~/.claude-<id>`; switch between them, or open a project with another one side by side (decision 87), see real `/usage` limits and token usage, share project memory.
Gated by a Windows Hello passkey. Also a personal "workspace home" page (`/`) with app tiles.
Vision, users, non-goals: `docs/project-overview-pdr.md`.

## Rules that must never break
1. **Never lose or leak a token.** Never return OAuth tokens from any API. Never copy a token: move it
   (`TokenVault`). Anything touching tokens or starting a token-using `claude` respects the machine lock
   (`SwitchLock`); multi-file changes are sagas with a journal (all-or-nothing, recovered at startup).
2. **Only real figures.** Show only what Claude Code reported (profile, credentials metadata, `/usage`,
   API usage in transcripts) or a plain sum of it. Never inferred values, never placeholder/mock numbers.
3. **Sensitive actions need Windows Hello** (step-up bound to `<action>:<id>`, verified inside the use
   case after the checks that can refuse). Exception by owner's decision: switching accounts.
4. **A switch closes EVERY Claude Code process** (Claude desktop app excluded), only after the owner saw
   the list; every `claude` the app starts gets `--dangerously-skip-permissions` and runs via `ClaudeCliRunner`.
5. **Only rely on what Claude Code documents or prints**; everything about its files/flags/formats lives in
   `src/infrastructure/claude-code/` (anti-corruption layer). Record the Claude Code version you verified.
6. **Business rules live in use cases + `AccountPolicy`**; the UI renders only from `state` /
   `allowedActions` (never re-derives rules). Controllers and the CLI only map input/output.
7. **Layers are enforced** (`npm run depcruise`): domain is pure; application depends on ports only;
   only infrastructure touches fs/child_process/os; `web/` imports server code type-only.
8. **Never touch the owner's real state** when running things by hand: sandbox `CAD_HOME`,
   `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`, another `PORT` (see `docs/deployment-guide.md`). Tests already do.
9. **Errors for people** are `DomainError('<CODE>', params)` with a message in both languages in `src/i18n/`;
   never throw the text itself, never show internals.
10. **Don't change behaviour silently.** A change of behaviour the owner did not ask for is proposed first;
   a decided behaviour is not "fixed back" (read `docs/decisions.md` before changing how something works).
11. **Build on Claude Code's own mechanisms** (every Claude-related feature, Harness included; `docs/claude-code-integration.md`):
   (a) rely on what Claude Code documents first; undocumented formats only for display, behind the ACL, degrading
   gracefully, read through a versioned reader; Claude Code's vocabulary never leaves `src/infrastructure/claude-code/`
   (machine-checked: `test/unit/project/claude-code-boundary.test.ts`); (b) do what Claude Code does, never a parallel
   mechanism: the plan maps "Claude Code does X (docs) → the dashboard does X". Goal: a Claude Code change is fixed in one place.
12. **One way per concern, plan ↔ test ↔ review** (`docs/feature-workflow.md`): reuse the existing pattern for each concern
   (use case, policy, store, adapter, route, page); the plan has a behaviour ↔ test matrix that the tests match; before
   saying "done", self-review against its checklist and report what was checked and what is still unsure.
13. **"Not known" is never "none"** and every behaviour answers five questions before it is built: it **fails** · it is **not known** ·
   it happens **twice at once** · it is **cut off** midway · the **session is over**. A list that could not be read, a process nobody
   recognises, a server that does not answer: refuse, ask or say so, never carry on as if there were nothing. The answers are the five
   columns of the plan's matrix (`docs/feature-workflow.md` §1), checked by `test/unit/project/plan-matrix.test.ts`.

## How to work here
- **Before planning**: read `README.md` (what the app is), `docs/user-guide.md` (what it does, page by page) and the doc for your area:
  | Task touches | Read first |
  |---|---|
  | UI, pages, CSS, loading states | `docs/design-guidelines.md` + `mockups/CLAUDE.md` (main UI "Hải đăng" / Lighthouse = `mockups/admin-refresh-v1/v4/`, decision 73) |
  | New feature, new account action, API | `docs/code-standards.md` (§ "Adding things") + `docs/system-architecture.md` |
  | Switch, tokens, vaults, Claude Code files | `docs/system-architecture.md` (§ switch, ACL) |
  | Anything that reads / shows / changes Claude Code things (Harness, conversations, settings…) | `docs/claude-code-integration.md` |
  | Planning or finishing any feature | `docs/feature-workflow.md` (plan ↔ test matrix, one way per concern, self-review) |
  | Why something is the way it is | `docs/decisions.md` |
  | What is done / next / open | `docs/project-roadmap.md` |
  | Where a file is | `docs/codebase-summary.md` |
  | Agent rules, hooks, how compliance is tested | `docs/agent-evals.md` |
- **Explore → plan → implement → verify.** For anything bigger than a one-line fix, say the plan first.
  Big or ambiguous work (a new page, a redesign): mockup or written plan, owner approves, then code.
  **Every mockup request = a NEW round folder** `mockups/<feature>-v<N>/` (next round `-v<N+1>/`; never edit an old round): one
  complete, independent design per sub-folder `v1/`, `v2/`, `v3/`… + ONE review page `index.html` at the round's root that switches
  versions, screens, light / dark, widths and holds each option's notes and ratings (decision 67, replaces 56; details in `mockups/CLAUDE.md`).
  **Before any mockup read `mockups/review-log.md`**: the owner's verdicts so far and what to AVOID (safe SaaS layouts, warm/"AI" palettes, reskins of a liked option).
  **The top bar (nav, account chip, buttons) is identical on every managed page and never
  moves**; a change to one page never changes the top bar, the `.page` frame or other pages (`docs/design-guidelines.md` §5).
- **The owner's working notes stay out of git** (decision 102): `plans/`, `mockups/`, `handoffs/`, `learning/` are on this machine only. Write and
  read them as before, never commit them (no `git add -f`), never link to them from `README.md`.
- **Work directly in this folder** (decision 93): read, edit, experiment and run every test here. Never clone, copy or snapshot
  the project somewhere else (scratchpad, Temp, `git worktree`…), not even for a review or to spare a running server: after
  `npm run test:ui` rebuilt the bundle, tell the owner to restart it (`restart.bat`). Only exception: the evals (decision 100).
- **The owner may have `npm run dev` open on the real data**: every file you save in `src/` runs there at once. Look first (`node …
  scripts/build/dev.mjs` in the process list); then save a schema change or anything that runs at startup only once it is whole and tested.
- **Test first for bugs**: reproduce with a failing test, then fix. Never weaken a test or a layout rule to get green.
- **Small modules**: < 200 lines per file (checked), one responsibility, kebab-case descriptive names.

## Definition of Done
1. `npm run check` is green (typecheck, lint, format, layer rules, unit + characterization tests, UI
   tests in a real browser at 4 widths) — show the result, don't just claim it.
2. UI change (mockup or code): passes the UI/UX checklist in `docs/design-guidelines.md` §7 (alignment, no
   wrapping/overlap, main content above the fold, little text, every field backed by real data, same motion
   on every page); every new conditional state has a scenario in `test/ui/`, and you **looked at the
   screenshots** in `test-output/ui/` (green alone once missed real breaks).
3. Behaviour that only a real environment shows (motion, hot reload, real `claude`): checked by running
   it on a sandbox and reported as evidence.
4. Docs updated in the same change when you changed: architecture → `docs/system-architecture.md`;
   a decision → `docs/decisions.md`; status/plan → `docs/project-roadmap.md`; files → `docs/codebase-summary.md`;
   user-visible feature → `docs/user-guide.md`, and `README.md` when it changes what the app offers. `npm test` fails if a doc points to a file that does not exist.
5. Every row of the plan's behaviour ↔ test matrix has a real test; the self-review of `docs/feature-workflow.md` §3 is done.
6. Report to the owner in Vietnamese: what changed, how it was verified (and what was NOT), what is left / open questions.

## Commands
```bash
npm run dev          # build web/ on change + restart server on src/ change + live reload (port 4317)
npm start            # build once, run (owner's daily use)
npm run check        # everything below, run before saying "done" (check:fast = all but UI tests)
npm test             # unit + characterization (sandbox home + fake `claude`, never a real one)
npm run test:e2e     # the real server and CLI as processes, killed before each of their file changes (30 s)
npm run test:ui      # real Edge/Chrome, real API on a sandbox, 4 widths; screenshots in test-output/ui/
npm run test:real-claude   # against the real Claude Code (costs cents; only processes it starts)
node test/ui/compare-screenshots.mjs <baseline-dir>   # pixel diff when a change must look identical
```

## Stack (don't add dependencies without asking)
Node 24 running TypeScript directly (type stripping: erasable syntax only — no `enum`, no parameter
properties, no `namespace`); `tsc --noEmit`; ESLint + Prettier; dependency-cruiser; `node:test`;
Lit (light DOM) + esbuild for `web/`; `@simplewebauthn` for passkeys; playwright-core for UI tests.
Runtime dependencies are deliberately few.

## Owner and communication
One owner (Vietnamese). Explain in Vietnamese, concise, tables over walls of text, list open questions at
the end. Ask before anything destructive or outward-facing (deleting data, pushing, publishing).
**Agents commit their finished, checked work by themselves, without asking; only the owner pushes** (decision 78; a hook
denies `git push`). Git messages: Conventional Commits, English. **Working branch: `develop`** (GitHub default; no feature branches).
