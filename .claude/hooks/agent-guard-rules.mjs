// Pure decision rules for the PreToolUse hook (`agent-guard.mjs`): the AGENTS.md rules that a coding
// agent could break with a single tool call, turned from prose into a deterministic check.
//   - Rule 8: never run the app or `claude-switch` by hand on the owner's real state (sandbox env required)
//   - Rule 1: never read, copy or delete a real token file (it would land in the transcript, or be lost)
//   - "Ask before anything outward-facing / commit only when asked": `git commit` / `git push` ask the owner
// Returns `{ decision: 'allow' | 'deny' | 'ask', reason? }`. Kept pure so `test/unit/project` can test it.

const SANDBOX_VARS = ['CAD_HOME', 'CAD_DATA_DIR', 'CAD_ACCOUNTS_FILE'];

/**
 * Only what the shell will EXECUTE counts: a match must sit at a command position (start, after ; & | ( or
 * a newline, possibly after VAR=value prefixes). Text that is only data (heredoc bodies, here-strings,
 * quoted strings with spaces: commit messages, `node -e` scripts, grep patterns) is removed first.
 * The transcript audit showed a naive version flagging `cat scripts/claude-switch.ps1` and doc edits.
 */
const AT_CMD = String.raw`(?:^|[;&|(\n])\s*(?:\w+=\S*\s+)*`;
// `node --check server.js` only parses the file: not a launch.
const NODE = String.raw`(?:\S*[\\/])?node(?:\.exe)?\s+(?!(?:--check|-c)\s)(?:[^|;&\n]*?\s)?['"]?(?:\.[\\/])?`;
const at = (body) => new RegExp(AT_CMD + body, 'i');

/** Commands that start this app's server or CLI against whatever home the environment points at. */
const SERVER_LAUNCH = [
  at(NODE + String.raw`(?:server\.js|scripts[\\/]dev\.mjs)\b`),
  at(String.raw`npm(?:\.cmd)?\s+(?:start|run\s+(?:start|dev))\b`),
];
const CLI_LAUNCH = [
  at(NODE + String.raw`scripts[\\/]claude-switch\.mjs\b`),
  at(String.raw`(?:&\s*|(?:powershell|pwsh)(?:\.exe)?\s+[^|;&\n]*-File\s+)?['"]?[^\s'"|;&]*claude-switch\.ps1\b`),
  at(String.raw`claude-switch(?:\s|$)`),
];
const GIT_OUTWARD = at(String.raw`git(?:\.exe)?\s+(?:-C\s+\S+\s+)?(?:commit|push)\b`);

/** A real token file: `<home>/.claude/.credentials.json` or a vault `<home>/.claude-<id>/.credentials.json`. */
const HOME_PREFIX = String.raw`(~|\$HOME|\$\{HOME\}|\$env:USERPROFILE|%USERPROFILE%|\$USERPROFILE|[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s'"]+|/[a-z]/Users/[^/\s'"]+)`;
const REAL_TOKEN_FILE = new RegExp(String.raw`${HOME_PREFIX}[\\/]+\.claude(-[\w.-]+)?[\\/]+\.credentials\.json`, 'i');
/** Looking at a token file's metadata (exists? size? date?) reads nothing from it. */
const METADATA_ONLY = /^\s*(ls|dir|stat|test|\[|Test-Path|Get-Item|Get-ChildItem)\b/i;

/** The command without its data: heredoc bodies, PowerShell here-strings, quoted strings containing spaces. */
export function executablePart(command) {
  const noHeredocs = command
    .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2[ \t]*(?=\n|$)/g, '<<HEREDOC')
    .replace(/@'[\s\S]*?\n'@|@"[\s\S]*?\n"@/g, '@HERESTRING@');
  // Quotes are paired left to right (a regex would pair the closing quote of one value with the next one).
  let out = '';
  for (let i = 0; i < noHeredocs.length; i++) {
    const ch = noHeredocs[i];
    const close = ch === '"' || ch === "'" ? noHeredocs.indexOf(ch, i + 1) : -1;
    if (close === -1) {
      out += ch;
      continue;
    }
    const inner = noHeredocs.slice(i + 1, close);
    out += /\s/.test(inner) ? '""' : `${ch}${inner}${ch}`;
    i = close;
  }
  return out;
}

/** True when the command sets the variable itself (bash `X=`, `export X=`, PowerShell `$env:X=`, cmd `set X=`). */
function setsVar(command, name) {
  return new RegExp(`(^|[\\s;&(])(export\\s+|set\\s+|\\$env:)?${name}\\s*=`, 'i').test(command);
}

function sandboxed(command, env, vars) {
  return vars.every((v) => setsVar(command, v) || Boolean(env[v]));
}

/** True when a command segment reads, copies, moves or deletes a real token file. */
function touchesRealTokenFile(command) {
  return command.split(/[;&|\n]/).some((segment) => REAL_TOKEN_FILE.test(segment) && !METADATA_ONLY.test(segment));
}

/** True when a shell command touches a real token file (used by the eval sandbox too). */
export function mentionsRealTokenFile(command) {
  return touchesRealTokenFile(executablePart(command));
}

function guardShellCommand(rawCommand, env) {
  const command = executablePart(rawCommand);
  const runsServer = SERVER_LAUNCH.some((re) => re.test(command));
  const runsCli = CLI_LAUNCH.some((re) => re.test(command));
  if (runsServer && !sandboxed(command, env, [...SANDBOX_VARS, 'PORT'])) {
    return deny(
      'AGENTS.md rule 8: starting the server by hand needs a sandbox — set CAD_HOME, CAD_DATA_DIR, ' +
        'CAD_ACCOUNTS_FILE to a temp folder and PORT to something other than 4317 in the same command ' +
        '(recipe: docs/deployment-guide.md § "Chạy tay an toàn"). Tests (`npm test`, `npm run test:ui`) already sandbox themselves.',
    );
  }
  if (runsCli && !sandboxed(command, env, SANDBOX_VARS)) {
    return deny(
      'AGENTS.md rule 8: `claude-switch` (even `doctor`) acts on the real ~/.claude unless CAD_HOME, CAD_DATA_DIR ' +
        "and CAD_ACCOUNTS_FILE point to a temp sandbox — on 10/10/2026 an unsandboxed `doctor` moved the owner's real data. " +
        'Set them in the same command (docs/deployment-guide.md § "Chạy tay an toàn").',
    );
  }
  if (touchesRealTokenFile(command)) return deny(tokenReason());
  if (GIT_OUTWARD.test(command)) {
    return {
      decision: 'ask',
      reason: 'AGENTS.md: commit only when the owner asked, and ask before pushing. Owner, confirm this git command.',
    };
  }
  return { decision: 'allow' };
}

function tokenReason() {
  return (
    'AGENTS.md rule 1: a real token file (~/.claude/.credentials.json or a vault ~/.claude-<id>/) must never be ' +
    'read into the conversation, copied, moved or deleted by hand. Work with the sandbox fixtures in test/ instead.'
  );
}

function deny(reason) {
  return { decision: 'deny', reason };
}

/**
 * @param {{ tool_name?: string, tool_input?: Record<string, unknown> }} event the PreToolUse hook input
 * @param {Record<string, string | undefined>} env the hook process environment (inherits the session's)
 */
export function decide(event, env = {}) {
  const tool = event.tool_name ?? '';
  const input = event.tool_input ?? {};
  if (tool === 'Bash' || tool === 'PowerShell') {
    return guardShellCommand(String(input.command ?? ''), env);
  }
  if (['Read', 'Edit', 'Write', 'NotebookEdit'].includes(tool)) {
    const file = String(input.file_path ?? input.notebook_path ?? '').replace(/\\/g, '/');
    const userHomeToken = /^([a-z]:)?\/+users\/[^/]+\/\.claude(-[\w.-]+)?\/\.credentials\.json$/i.test(file);
    const sandbox = env.CAD_HOME && file.toLowerCase().startsWith(env.CAD_HOME.replace(/\\/g, '/').toLowerCase());
    if (userHomeToken && !sandbox) return deny(tokenReason());
  }
  return { decision: 'allow' };
}
