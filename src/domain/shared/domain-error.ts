// An expected failure with a stable code (see error-codes.ts). It carries data, not wording:
// interfaces turn it into Vietnamese text (src/i18n) and an HTTP status or CLI exit.
// Anything thrown that is NOT a DomainError is a bug and is reported as an internal error.
import type { ErrorCode, ErrorParams } from './error-codes.ts';

export interface DomainErrorOptions {
  /** The failure this one explains (formatted as part of the message for some codes). */
  cause?: unknown;
  /** JSON-safe data the client needs to react (e.g. the fresh session list of SESSIONS_CHANGED). */
  details?: Readonly<Record<string, unknown>>;
}

type NoParams = Record<string, never>;

/** Codes without params may omit them: `new DomainError('ACCOUNT_NOT_FOUND')`. */
type ParamsArgs<C extends ErrorCode> = ErrorParams[C] extends NoParams
  ? [params?: ErrorParams[C], options?: DomainErrorOptions]
  : [params: ErrorParams[C], options?: DomainErrorOptions];

export class DomainError<C extends ErrorCode = ErrorCode> extends Error {
  readonly code: C;
  readonly params: ErrorParams[C];
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(code: C, ...[params, options]: ParamsArgs<C>) {
    // The message is the code (for logs and stack traces); wording lives in src/i18n
    super(code, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'DomainError';
    this.code = code;
    this.params = (params ?? {}) as ErrorParams[C];
    this.details = options?.details;
  }

  /** Type guard usable on `unknown` (e.g. in a catch clause), optionally for one code. */
  static is<K extends ErrorCode>(err: unknown, code?: K): err is DomainError<K> {
    return err instanceof DomainError && (code === undefined || err.code === code);
  }
}
