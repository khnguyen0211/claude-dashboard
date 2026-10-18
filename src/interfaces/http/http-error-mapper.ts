// Thrown error -> HTTP response. One table gives every DomainError code its status (TypeScript
// rejects a missing code). Anything that is not a DomainError is a bug: 500 with a generic
// message, the real error only in the server log (never internal messages or paths to the client).
// 401 is reserved for "no session": the pages treat any 401 as "locked" and go back home, so
// failed passkey checks inside a session are 403.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { ErrorCode } from '../../domain/shared/error-codes.ts';
import { formatErrorVi } from '../../i18n/format-error.ts';

const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const CONFLICT = 409;
const PAYLOAD_TOO_LARGE = 413;
const LOCKED = 423;
const INTERNAL = 500;
const BAD_GATEWAY = 502;
const SERVICE_UNAVAILABLE = 503;
const GATEWAY_TIMEOUT = 504;

export const HTTP_STATUS: { readonly [C in ErrorCode]: number } = {
  INVALID_REQUEST: BAD_REQUEST,
  INVALID_JSON: BAD_REQUEST,
  BODY_TOO_LARGE: PAYLOAD_TOO_LARGE,
  ENDPOINT_NOT_FOUND: NOT_FOUND,
  UNAUTHORIZED,

  APP_DATA_FILE_INVALID: INTERNAL,

  ACCOUNT_NOT_FOUND: NOT_FOUND,
  ACCOUNT_ALREADY_SAVED: CONFLICT,
  NOT_A_DRAFT: CONFLICT,
  DRAFT_NOT_CONNECTED: CONFLICT,
  DUPLICATE_ACCOUNT: CONFLICT,
  ACTIVE_ACCOUNT_CANNOT_BE_REMOVED: CONFLICT,
  LEGACY_DATA_NOT_MERGED: CONFLICT,
  ACCOUNT_NOT_CONNECTED: CONFLICT,
  ACCOUNT_QUERY_AMBIGUOUS: BAD_REQUEST,
  ACCOUNT_QUERY_NO_MATCH: NOT_FOUND,
  ACTION_NOT_ALLOWED: CONFLICT,

  USAGE_ONLY_FOR_ACTIVE: CONFLICT,
  TERMINAL_ONLY_FOR_ACTIVE: CONFLICT,
  UNKNOWN_TERMINAL_MODE: BAD_REQUEST,
  WORK_DIR_NOT_FOUND: BAD_REQUEST,
  ACTIVATION_RUNNING: CONFLICT,
  ACTIVE_ACCOUNT_LOGIN: CONFLICT,
  INVALID_EMAIL: BAD_REQUEST,
  INVALID_LOGIN_CODE: BAD_REQUEST,
  LOGIN_NOT_PENDING: CONFLICT,
  LOGIN_TIMEOUT: GATEWAY_TIMEOUT,
  LOGIN_WRONG_ACCOUNT: CONFLICT,

  CONFIRMED_SESSIONS_MISSING: BAD_REQUEST,
  SWITCH_IN_PROGRESS: LOCKED,
  SWITCH_ALREADY_RUNNING: LOCKED,
  SESSIONS_CHANGED: CONFLICT,
  SESSIONS_NOT_STOPPED: CONFLICT,
  TARGET_NOT_LOGGED_IN: CONFLICT,
  TARGET_PROFILE_MISSING: CONFLICT,
  VAULT_HOLDS_OTHER_ACCOUNT: CONFLICT,
  LIVE_STATE_INVALID: CONFLICT,
  UNKNOWN_LIVE_ACCOUNT: CONFLICT,
  SWITCH_RESULT_MISMATCH: INTERNAL,
  SWITCH_FAILED_RESTORED: INTERNAL,
  SWITCH_FAILED_NOT_RESTORED: INTERNAL,
  STATE_FILE_UNREADABLE: CONFLICT,
  SWITCH_BLOCKED_INCOMPATIBLE: CONFLICT,

  CLAUDE_NOT_FOUND: SERVICE_UNAVAILABLE,
  CLAUDE_TIMEOUT: GATEWAY_TIMEOUT,
  CLAUDE_FAILED: BAD_GATEWAY,

  PROJECT_PATH_NOT_ABSOLUTE: BAD_REQUEST,
  PROJECT_DIR_NOT_FOUND: BAD_REQUEST,
  PROJECT_DIR_IS_DRIVE_ROOT: BAD_REQUEST,
  PROJECT_DIR_IS_HOME: BAD_REQUEST,
  SETTINGS_FILE_INVALID: CONFLICT,
  PROJECT_MEMORY_NOT_ENABLED: CONFLICT,

  PASSKEY_NEEDS_SESSION: FORBIDDEN,
  SETUP_CODE_INVALID: FORBIDDEN,
  PASSKEY_REGISTRATION_FAILED: BAD_REQUEST,
  PASSKEY_NOT_REGISTERED: CONFLICT,
  STEP_UP_REQUIRED: FORBIDDEN,
  PASSKEY_UNKNOWN: FORBIDDEN,
  PASSKEY_ASSERTION_INVALID: FORBIDDEN,
};

export interface ErrorResponse {
  status: number;
  body: { error: string; code: ErrorCode | 'INTERNAL'; [detail: string]: unknown };
}

/** `log` receives unexpected errors only (expected ones are part of normal operation). */
export function toErrorResponse(err: unknown, log: (err: unknown) => void = console.error): ErrorResponse {
  if (DomainError.is(err)) {
    return { status: HTTP_STATUS[err.code], body: { ...err.details, error: formatErrorVi(err), code: err.code } };
  }
  log(err);
  return { status: INTERNAL, body: { error: formatErrorVi(err), code: 'INTERNAL' } };
}
