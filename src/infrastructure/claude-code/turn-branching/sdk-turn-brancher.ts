// TurnBrancher over the Claude Agent SDK's documented forkSession(sessionId, { upToMessageId }) (plans/09 §2, §3.3): the
// SDK runs in a child process (sdk-turn-branch-worker.ts) with the account's env from claudeEnvFor, so it reads and writes
// THAT account's ~/.claude (or the sandbox home in tests), cannot hang or crash the server (timeout, bounded output), and a
// change of the SDK is fixed in the worker. Support (ok / unverified / unavailable) comes from the installed SDK version
// against verified-turn-branch-versions.json, and from a probe of the worker (`probe()`, run once at startup).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ClaudeConfigTarget } from '../../../application/ports/claude-cli.ts';
import type { TurnBranchCreated, TurnBranchRequest, TurnBrancher, TurnBranchSupport } from '../../../application/ports/turn-brancher.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { claudeEnvFor } from '../claude-cli-env.ts';
import { SESSION_ID_RE } from '../claude-session-opener.ts';
import { agentSdkVersion } from './sdk-package-version.ts';

const TURN_BRANCH_ENGINE = 'agent-sdk';
const WORKER = new URL('./sdk-turn-branch-worker.ts', import.meta.url);
const VERIFIED = new URL('./verified-turn-branch-versions.json', import.meta.url);
const MAX_OUTPUT = 64 * 1024;

interface WorkerReply {
  readonly v?: number;
  readonly ok?: boolean;
  readonly sessionId?: string;
  readonly engineVersion?: string | null;
  readonly code?: string;
  readonly detail?: string;
}

export interface SdkTurnBrancherOptions {
  readonly timeoutMs?: number;
  readonly baseEnv?: NodeJS.ProcessEnv;
  /** Tests: another installed version / verified list. */
  readonly installedVersion?: () => string | null;
  readonly verifiedVersions?: readonly string[];
}

const verifiedVersions = (): string[] => {
  const data = JSON.parse(fs.readFileSync(VERIFIED, 'utf8')) as { verified: { sdk: string }[] };
  return data.verified.map((v) => v.sdk);
};

export class SdkTurnBrancher implements TurnBrancher {
  readonly #timeoutMs: number;
  readonly #baseEnv: NodeJS.ProcessEnv;
  #support: TurnBranchSupport;

  constructor(options: SdkTurnBrancherOptions = {}) {
    this.#timeoutMs = options.timeoutMs ?? 15_000;
    this.#baseEnv = options.baseEnv ?? process.env;
    const version = (options.installedVersion ?? agentSdkVersion)();
    const verified = options.verifiedVersions ?? verifiedVersions();
    const state = version === null ? 'unavailable' : verified.includes(version) ? 'ok' : 'unverified';
    this.#support = { state, engine: TURN_BRANCH_ENGINE, engineVersion: version };
  }

  available(): TurnBranchSupport {
    return this.#support;
  }

  /** Runs the worker's probe (the SDK loads and still has forkSession); a failure makes branching unavailable. */
  async probe(): Promise<TurnBranchSupport> {
    if (this.#support.state === 'unavailable') return this.#support;
    const reply = await this.#run({ envConfigDir: null }, { v: 1, op: 'probe' }).catch((): WorkerReply => ({ ok: false }));
    if (!reply.ok) this.#support = { ...this.#support, state: 'unavailable' };
    return this.#support;
  }

  async branch(target: ClaudeConfigTarget, { sessionId, point }: TurnBranchRequest): Promise<TurnBranchCreated> {
    if (!SESSION_ID_RE.test(sessionId) || !SESSION_ID_RE.test(point)) throw new DomainError('SESSION_ID_INVALID');
    if (this.#support.state === 'unavailable') throw new DomainError('TURN_BRANCH_UNAVAILABLE');
    const started = Date.now();
    const reply = await this.#run(target, { v: 1, op: 'branch', sessionId, point });
    const ms = Date.now() - started;
    if (reply.ok && typeof reply.sessionId === 'string' && SESSION_ID_RE.test(reply.sessionId))
      return {
        sessionId: reply.sessionId,
        ms,
        engine: TURN_BRANCH_ENGINE,
        engineVersion: reply.engineVersion ?? this.#support.engineVersion,
      };
    if (reply.code === 'point-not-found' || reply.code === 'session-not-found') throw new DomainError('TURN_BRANCH_POINT_NOT_FOUND');
    throw new DomainError('TURN_BRANCH_FAILED', { reason: reply.code ?? 'no-reply' }, { cause: reply.detail });
  }

  /** One request to a fresh worker; rejects with TURN_BRANCH_FAILED on a timeout, a crash or output that is not the protocol. */
  #run(target: ClaudeConfigTarget, request: Record<string, unknown>): Promise<WorkerReply> {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(WORKER)], {
        env: claudeEnvFor(target, this.#baseEnv),
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      });
      let out = '';
      const fail = (reason: string) => reject(new DomainError('TURN_BRANCH_FAILED', { reason }));
      const timer = setTimeout(() => {
        child.kill();
        fail('timeout');
      }, this.#timeoutMs);
      child.stdout.setEncoding('utf8').on('data', (text: string) => {
        out += text;
        if (out.length > MAX_OUTPUT) child.kill();
      });
      child.on('error', () => fail('spawn'));
      child.on('close', () => {
        clearTimeout(timer);
        try {
          const reply = JSON.parse(out.trim().split('\n').pop() ?? '') as WorkerReply;
          if (reply.v === 1) resolve(reply);
          else fail('protocol');
        } catch {
          fail(out.length > MAX_OUTPUT ? 'output-too-large' : 'protocol');
        }
      });
      child.stdin.end(JSON.stringify(request));
    });
  }
}
