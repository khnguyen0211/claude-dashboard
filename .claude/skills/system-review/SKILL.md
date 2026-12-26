---
name: system-review
description: Reviews the whole dashboard (or one big area) for what no single change shows - the same thing done in several ways, features that drifted apart, rules that only live in documents, hidden faults of a kind already fixed elsewhere. Use when the owner asks for a deep / architecture review, before a big refactor, or every few plans ("rà lại toàn bộ", "review kiến trúc", "có đồng bộ chưa").
---

# System review

A review of a diff finds mistakes in the diff. This one finds what grew between the diffs. The first one (26/12/2026,
`plans/reports/architecture-review-2026-12-26.md`) found 21 faults that every earlier review had passed; how it found them is below.

Work in place (decision 93), read-only until the owner agrees. Every claim needs evidence: a line, a number you measured, or a run on a
sandbox. Not proven = say "not proven", or leave it out.

## 1. Measure before you read
| Question | How |
|---|---|
| What does each page ask for, how often, how many process scans? | `test/snapshots/request-budget.json`, `node --test test/ui/request-budget.ui.js` |
| Who uses whom? | `npm run depcruise`; count the arrows between folders of `web/` and `src/` |
| What is slow or busy? | `test/perf/`, one request at a time with real sizes |
| What did Claude Code change? | `claude --version` against `VERIFIED_UP_TO`; `npm run test:real-claude` |

## 2. One thing at a time, through every feature
Take a concern, not a file, and lay all the places next to each other in a table. Two different cells in a row = a finding or a decision:
opening a terminal · "is it running?" · what a button shows while it works · an error the owner sees · a list that cannot be loaded · asking
for confirmation · checking the lock · reading a transcript · dates, sizes, names · what happens on 401 · which events are published.

## 3. The five questions, on the parts that hurt
For tokens, the lock, processes, removal, launch, app.db, sign-in: fails / not known / twice at once / cut off / session over (rule 13). Break it for
real on a sandbox: `test/support/faults.js`, `test/support/die-at-write.mjs`, two real processes (`test/support/real-processes.js`).

## 4. From each fault found, look for its family
"A pid is used again" was handled in the process tree and forgotten in the lock. "A character cut in two" was handled in the
transcript reader and forgotten in the CLI runner. For every fault: grep the whole repo for the same shape, then ask which machine check
would have caught it.

## 5. Intent or fault?
Before calling something a fault, search `docs/decisions.md` and the comment at the top of the file. Three lists, never mixed:
**faults** (with steps to reproduce), **real limits** (Windows, Claude Code, no documentation), **decided on purpose** (the number of the decision).

## 6. Report
`plans/reports/<area>-review-<date>.md`, Vietnamese, tables: token safety / faults / "one way per concern" / small debt / not a fault / questions for the
owner / which tests guard today's behaviour and what none guards. Then a plan (three files, `docs/feature-workflow.md`): a closed list of the
behaviours that may change, and which gate would have caught each fault.
