# Claude Account Dashboard

Use several Claude Code accounts on one Windows PC. See the real limits of each account, switch the whole machine to another one safely, and keep every conversation.

It runs only on your computer, locked with Windows Hello, and sends no analytics.

[![The lighthouse of the landing page](landing/pictures/share.jpg)](https://khnguyen0211.github.io/claude-dashboard/)

**[Landing page](https://khnguyen0211.github.io/claude-dashboard/)** · [Quick start](#quick-start) · [Command line](#command-line) · [Development](#development) · [User guide (Vietnamese)](docs/user-guide.md)

> [!WARNING]
> Every Claude Code session this app opens runs with `--dangerously-skip-permissions`: Claude acts without asking you first. Use it only with projects you trust.

## Features

- **One account for the whole machine.** Every terminal, VS Code and new session uses the account you chose, until you switch again.
- **Safe switching.** Tokens are moved, never copied. A switch changes everything or nothing, and one that was cut off (power loss, closed window) is finished or undone at the next start.
- **Everything carries over.** Conversations, memory, settings, skills and MCP servers are shared, so you can continue any conversation after a switch.
- **Real limits.** Session and weekly usage come from Claude Code's own `/usage`, with a 7-day history. Figures are never estimated.
- **Accounts side by side.** Open a project with another account in its own terminal while the rest of the machine keeps its account.
- **Projects and conversations.** Find, read, resume or fork any conversation, or branch it from an earlier turn.
- **Cache guard (optional).** Warns you before a prompt has to rewrite a large conversation whose cache has gone cold.
- **English and Vietnamese**, light and dark, with a lighthouse that follows the hour and the season.

## Requirements

| What | Notes |
|---|---|
| Windows 10 or 11 | Switching is locked on other systems: Claude Code stores its tokens differently there |
| Windows Hello | A PIN is enough: Settings → Accounts → Sign-in options |
| [Node.js 24](https://nodejs.org) or newer | |
| [Claude Code](https://docs.claude.com/en/docs/claude-code/setup) | `claude` must run in a terminal |
| Microsoft Edge or Google Chrome | |

## Quick start

```powershell
git clone https://github.com/khnguyen0211/claude-dashboard.git
cd claude-dashboard
npm install
npm start
```

1. The console prints a **6-digit setup code**.
2. Open **http://localhost:4317**, choose **Claude Management** and enter the code. Windows Hello creates your passkey.
3. Choose **Connect** to add your first Claude account.

Always use `localhost`: passkeys do not work with `127.0.0.1`.

| To | Run |
|---|---|
| Restart the app, or start it with a double click | `restart.bat` |
| Use another port | `$env:PORT=5000; npm start` |
| Start it in the background when you sign in to Windows | `powershell -ExecutionPolicy Bypass -File scripts\autostart\install-autostart.ps1` |

## Command line

`claude-switch` does the same switch from PowerShell. Add it to your profile (`notepad $PROFILE`):

```powershell
. "<path to this folder>\scripts\claude-switch.ps1"
```

```powershell
claude-switch                               # list the accounts, * = in use
claude-switch you@example.com               # switch, then choose a conversation to resume
claude-switch you@example.com -New          # switch, then start a new conversation
claude-switch you@example.com -Session <id> # switch, then resume that conversation
claude-switch you@example.com -Yes          # do not ask before closing Claude Code
```

In other shells: `node scripts/claude-switch.mjs switch <email>`. To check that your version of Claude Code is supported: `node scripts/claude-switch.mjs doctor`.

**A switch closes every running Claude Code process**, because each one still holds the old token. You see the list first. The Claude desktop app is left alone.

### Cache guard

An add-on for Claude Code itself, for all your projects. It changes only its own entries in `~/.claude/settings.json` and saves a copy of the file first.

```powershell
node scripts/cache-guard/install-cache-guard.mjs              # install
node scripts/cache-guard/install-cache-guard.mjs --uninstall  # remove
```

## Your data

- **Tokens** stay in Claude Code's own files: the account in use in `~/.claude`, each other account in `~/.claude-<id>`. The app never shows, logs or uploads them.
- **App data** is in `%LOCALAPPDATA%\claude-account-dashboard`, outside this repository.
- **Lost your passkey?** Delete `passkeys.json` in that folder and restart. The console prints a new setup code.
- **Locking.** The app locks after 30 minutes without use, after 8 hours at most, and whenever it restarts.
- **Token usage** is a plain sum of what Claude Code logged on this machine, for all accounts together. Limits are the figures Anthropic reports.

## Development

```powershell
npm run dev          # rebuild and reload on every change
npm run check:fast   # types, lint, format, layer rules, unit tests
npm run check        # all of the above, plus end-to-end and browser tests
```

Tests use a temporary home folder and a fake `claude`, so they never touch your accounts. To run the app by hand without touching them, follow the sandbox steps in the [operations guide](docs/deployment-guide.md).

| Folder | What is in it |
|---|---|
| `src/` | Server and command line: TypeScript, ports and adapters, run directly by Node |
| `web/`, `dashboard/`, `public/` | The pages: Lit, bundled with esbuild |
| `landing/` | The public landing page, published with GitHub Pages |
| `scripts/` | Commands for users, builds and checks ([overview](scripts/README.md)) |
| `test/` | Unit, characterization, end-to-end and browser tests |
| `docs/` | Architecture, standards and decisions (in Vietnamese) |

Start with [`AGENTS.md`](AGENTS.md) for the rules every change follows, for people and coding agents alike, then the [architecture](docs/system-architecture.md). Opening this folder in Claude Code turns on the project's own hooks (`.claude/settings.json`).

## License

[MIT](LICENSE) © 2026 Nguyen Pham. The bundled fonts are under the [SIL Open Font License 1.1](public/fonts/README.md).

This is an independent project, not affiliated with Anthropic. Claude and Claude Code are trademarks of Anthropic. Check Anthropic's current terms before you use several accounts.
