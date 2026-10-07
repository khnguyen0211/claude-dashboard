# CLAUDE.md

Local dashboard for multiple Claude Code accounts, gated by a Windows Hello passkey. Read `README.md` first: architecture, code conventions and how to extend are documented there.

Key rules when changing this project:

- Only show data that comes directly from Claude Code (profile, credentials metadata, API-reported token usage in session logs) or is a plain sum of it. Never show inferred values (e.g. rate-limit windows guessed from logs).
- Never return OAuth tokens from any API. Escape all dynamic HTML with `esc()` from `dashboard/html-escape.js`.
- Destructive or sensitive actions require a step-up passkey assertion bound to `<action>:<accountId>` (see `lib/auth/passkey-auth-service.js`). Exception by owner's decision: switching the active account.
- Single-active-account model: every session uses the one live config `~/.claude` (never set `CLAUDE_CONFIG_DIR` for interactive work); other accounts only park their token in a vault `~/.claude-<id>`. Never copy a token: move it (see `lib/accounts/active-account-switcher.js`). Claude is always launched with `--dangerously-skip-permissions`.
- Keep modules small (< 200 lines), kebab-case descriptive filenames, English code/comments, Vietnamese user-facing text.
- Run `npm test` after changes. Test UI changes against a copy of the app on another port (`PORT=4399`) so the owner's real `data/passkeys.json` and `accounts.json` are untouched.
