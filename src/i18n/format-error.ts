// Error -> text for people. DomainErrors get their Vietnamese message (src/i18n/error-messages-vi.ts);
// anything else is a bug: a generic message, details stay in the server log.
// The CLI prints ASCII (Windows PowerShell 5.1 consoles mangle UTF-8 diacritics).
import { DomainError } from '../domain/shared/domain-error.ts';
import type { ErrorCode, ErrorParams } from '../domain/shared/error-codes.ts';
import { ERROR_MESSAGES_VI } from './error-messages-vi.ts';

export const INTERNAL_ERROR_VI = 'Lỗi nội bộ của dashboard. Xem console của server để biết chi tiết.';

function messageOf<C extends ErrorCode>(err: DomainError<C>): string {
  const format = ERROR_MESSAGES_VI[err.code] as (params: ErrorParams[C], cause: string | null) => string;
  return format(err.params, err.cause === undefined ? null : describeCause(err.cause));
}

/** A cause may be a DomainError (formatted) or a low-level error (its own message, e.g. an EPERM). */
function describeCause(cause: unknown): string {
  if (DomainError.is(cause)) return messageOf(cause);
  if (cause instanceof Error) return cause.message;
  return String(cause);
}

/** Vietnamese message for the UI. */
export function formatErrorVi(err: unknown): string {
  return DomainError.is(err) ? messageOf(err) : INTERNAL_ERROR_VI;
}

/** "Không có account" -> "Khong co account" (đ/Đ have no decomposition, handled explicitly). */
export function stripDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // combining marks left by NFD
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** ASCII message for the CLI. */
export function formatErrorAscii(err: unknown): string {
  return stripDiacritics(formatErrorVi(err));
}
