// The ONLY module that imports the Claude Agent SDK (depcruise rule `agent-sdk-only-in-worker`, plans/09 §3.2-3.3). Run as
// a child process by sdk-turn-brancher.ts with the account's env (claudeEnvFor): the SDK finds the config folder from
// CLAUDE_CONFIG_DIR / the home of THAT env, a crash or a hang never takes the server down, and a change of the SDK's API
// is fixed here only. Protocol (versioned): one JSON request on stdin, one JSON line on stdout.
//   { v:1, op:'probe' }                         -> { v:1, ok:true, engineVersion }
//   { v:1, op:'branch', sessionId, point }      -> { v:1, ok:true, sessionId, engineVersion } | { v:1, ok:false, code, detail }
// Documented API (code.claude.com/docs/en/agent-sdk/typescript, sdk.d.ts of 0.3.321, checked 11/11/2026):
//   forkSession(sessionId, { upToMessageId }) "Copies transcript messages … into a new session file, remapping every message
//   UUID and preserving the parentUuid chain"; upToMessageId "Slice transcript up to the message whose uuid equals this
//   value (inclusive)"; throws "Message <id> not found in session <sid>" (class name minified: matched by text).
//   No `dir`: the SDK searches every project and writes the branch next to the original (plans/09 §4.1c).
import { agentSdkVersion as engineVersion } from './sdk-package-version.ts';

interface Request {
  readonly v: number;
  readonly op: 'probe' | 'branch';
  readonly sessionId?: string;
  readonly point?: string;
}

async function handle(req: Request): Promise<Record<string, unknown>> {
  if (req.v !== 1) return { ok: false, code: 'protocol', detail: `unknown protocol version ${String(req.v)}` };
  const sdk = (await import('@anthropic-ai/claude-agent-sdk')) as {
    forkSession?: (sessionId: string, options?: { upToMessageId?: string }) => Promise<{ sessionId?: unknown }>;
  };
  if (typeof sdk.forkSession !== 'function') return { ok: false, code: 'api-changed', detail: 'forkSession is not a function' };
  if (req.op === 'probe') return { ok: true, engineVersion: engineVersion() };
  if (req.op !== 'branch' || !req.sessionId || !req.point) return { ok: false, code: 'protocol', detail: 'bad request' };
  try {
    const made = await sdk.forkSession(req.sessionId, { upToMessageId: req.point });
    if (typeof made?.sessionId !== 'string') return { ok: false, code: 'api-changed', detail: 'no sessionId in the result' };
    return { ok: true, sessionId: made.sessionId, engineVersion: engineVersion() };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    const code = /^Message .* not found/i.test(detail) ? 'point-not-found' : /not found/i.test(detail) ? 'session-not-found' : 'failed';
    return { ok: false, code, detail: detail.slice(0, 300) };
  }
}

const chunks: Buffer[] = [];
process.stdin.on('data', (c: Buffer) => chunks.push(c));
process.stdin.on('end', () => {
  let req: Request;
  try {
    req = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Request;
  } catch {
    process.stdout.write(`${JSON.stringify({ v: 1, ok: false, code: 'protocol', detail: 'not JSON' })}\n`);
    return;
  }
  handle(req)
    .catch((err: unknown) => ({ ok: false, code: 'failed', detail: (err instanceof Error ? err.message : String(err)).slice(0, 300) }))
    .then((res) => process.stdout.write(`${JSON.stringify({ v: 1, ...res })}\n`));
});
