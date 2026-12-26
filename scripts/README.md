# Scripts

| Script | What it does | Run it with |
|---|---|---|
| **For users** | | |
| `claude-switch.ps1`, `claude-switch.mjs` | Switch the account of this machine from a terminal | `claude-switch` (see the main README) |
| `autostart/` | Start the app in the background at Windows sign-in, stop it | `install-autostart.ps1`, `stop-dashboard.ps1` |
| `cache-guard/` | Add-on for Claude Code: warns before a prompt that has to rewrite a cold conversation | `install-cache-guard.mjs` |
| **Build** | | |
| `build/build-web.mjs` | Bundle the pages of the app | `npm run build` |
| `build/build-landing.mjs` | Build the public landing page into `landing/dist/` | `npm run build:landing` |
| `build/dev.mjs` | Rebuild and restart on every change | `npm run dev` |
| `build/write-erd-sql.mjs` | Write `database/erd.sql` from the migrations | `npm run db:erd` |
| **Checks** | | |
| `checks/run-checks.mjs` | Types, lint, format, layer rules and unit tests, side by side | `npm run check:fast` |
| `checks/run-ui-tests.mjs` | The browser tests, a few files at a time | `npm run test:ui` |
| `checks/check-stamp.mjs` | Remembers which code the checks last passed on | used by the two above |

The scripts for users keep their place: PowerShell profiles, the Windows task and Claude Code's settings point at them by path.
