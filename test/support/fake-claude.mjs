// Stand-in for the `claude` CLI in tests (put first on PATH by test/support/sandbox.js).
// Never touches anything outside the sandbox home: it refuses to run unless USERPROFILE/HOME
// (set by claudeEnvFor from CAD_HOME) is a sandbox, and resolves config dirs inside it.
// Behaviour per command, driven by env vars the test sets:
//   -p /usage            FAKE_CLAUDE_USAGE (text) as the JSON result; FAKE_CLAUDE_FAIL=1 -> is_error
//   -p Hi                { result: 'Hello!', modelUsage: { 'claude-haiku-test': {} } }
//   agents --json        [] ; FAKE_CLAUDE_AGENTS: "fail" (exit 1), "garbage" (not JSON), "split" (a character cut between two writes), or the JSON to print
//   auth login           writes a token + profile of FAKE_CLAUDE_LOGIN_AS ("<uuid>|<email>") into the config dir
//   auth logout          removes the config dir's .credentials.json
// Every call is appended to FAKE_CLAUDE_LOG as one JSON line { args, configDir, home }.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const home = process.env.USERPROFILE || process.env.HOME || '';
if (!process.env.FAKE_CLAUDE_SANDBOX || path.resolve(home) !== path.resolve(process.env.FAKE_CLAUDE_SANDBOX)) {
  console.error(`fake claude: refusing to run outside the sandbox (home=${home})`);
  process.exit(90);
}
const configDir = process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
const stateFile = process.env.CLAUDE_CONFIG_DIR ? path.join(configDir, '.claude.json') : path.join(home, '.claude.json');
if (process.env.FAKE_CLAUDE_LOG) {
  fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify({ args, configDir: process.env.CLAUDE_CONFIG_DIR || null, home }) + '\n');
}

const print = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };

// FAKE_CLAUDE_DELAY_MS: hang before answering (timeout tests)
if (process.env.FAKE_CLAUDE_DELAY_MS) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Number(process.env.FAKE_CLAUDE_DELAY_MS));

if (args[0] === '--version') {
  console.log(process.env.FAKE_CLAUDE_VERSION || '2.1.295 (Claude Code)');
} else if (args[0] === 'agents') {
  const mode = process.env.FAKE_CLAUDE_AGENTS;
  if (mode === 'fail') {
    console.error('fake claude: agents failed');
    process.exit(1);
  } else if (mode === 'garbage') console.log('Usage: claude [options]');
  else if (mode === 'split') {
    const bytes = Buffer.from(JSON.stringify([{ pid: 1, cwd: 'C:\\work\\Dự án' }]));
    const cut = bytes.indexOf(0xe1) + 1;
    process.stdout.write(bytes.subarray(0, cut));
    setTimeout(() => process.stdout.write(bytes.subarray(cut)), 150);
  } else print(mode ? JSON.parse(mode) : []);
} else if (args[0] === 'auth' && args[1] === 'login') {
  const [uuid, email] = String(process.env.FAKE_CLAUDE_LOGIN_AS || '').split('|');
  if (!uuid) {
    console.error('login failed');
    process.exit(1);
  }
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(path.join(configDir, '.credentials.json'), JSON.stringify({
    claudeAiOauth: { accessToken: `at-${uuid}`, refreshToken: `rt-${uuid}`, subscriptionType: 'pro', rateLimitTier: 'default_claude_pro' },
  }));
  fs.writeFileSync(stateFile, JSON.stringify({ ...readJson(stateFile), oauthAccount: { accountUuid: uuid, emailAddress: email, displayName: `Name ${uuid}` } }));
  console.log('Login successful');
} else if (args[0] === 'auth' && args[1] === 'logout') {
  fs.rmSync(path.join(configDir, '.credentials.json'), { force: true });
  console.log('Successfully logged out');
} else if (args[0] === '-p') {
  if (process.env.FAKE_CLAUDE_FAIL === '1') print({ is_error: true, result: 'Invalid API key · Please run /login' });
  else if (args[1] === '/usage') print({ is_error: false, result: process.env.FAKE_CLAUDE_USAGE || 'Current session: 6% used · resets 1:29pm (UTC)' });
  else print({ is_error: false, result: 'Hello!', modelUsage: { 'claude-haiku-test': {} } });
} else {
  console.error(`fake claude: unsupported ${args.join(' ')}`);
  process.exit(2);
}
