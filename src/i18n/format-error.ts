// Error -> text for people, in the owner's language (setting `language`, plan 12). DomainErrors get their message
// (error-messages-en.ts / error-messages-vi.ts); anything else is a bug: a generic message, details stay in the server log.
// The server console and the CLI always speak English (decision 91); the CLI prints ASCII (Windows PowerShell 5.1 consoles
// mangle UTF-8, e.g. a name in a message).
import type { Language } from '../domain/settings/app-settings.ts';
import { DomainError } from '../domain/shared/domain-error.ts';
import type { ErrorCode, ErrorParams } from '../domain/shared/error-codes.ts';
import { stripDiacritics } from '../domain/shared/text.ts';
import { ERROR_MESSAGES_EN } from './error-messages-en.ts';
import { ERROR_MESSAGES_VI, type MessageTable } from './error-messages-vi.ts';

const MESSAGES: { readonly [L in Language]: MessageTable } = { en: ERROR_MESSAGES_EN, vi: ERROR_MESSAGES_VI };
const INTERNAL_ERROR: { readonly [L in Language]: string } = {
  en: "Internal error of the dashboard. See the server's console for the details.",
  vi: 'Lỗi nội bộ của dashboard. Xem console của server để biết chi tiết.',
};

function messageOf<C extends ErrorCode>(err: DomainError<C>, language: Language): string {
  const format = MESSAGES[language][err.code] as (params: ErrorParams[C], cause: string | null) => string;
  return format(err.params, err.cause === undefined ? null : describeCause(err.cause, language));
}

/** A cause may be a DomainError (formatted) or a low-level error (its own message, e.g. an EPERM). */
function describeCause(cause: unknown, language: Language): string {
  if (DomainError.is(cause)) return messageOf(cause, language);
  if (cause instanceof Error) return cause.message;
  return String(cause);
}

/** Message for the pages. */
export function formatError(err: unknown, language: Language): string {
  return DomainError.is(err) ? messageOf(err, language) : INTERNAL_ERROR[language];
}

/** Message for the server console and the CLI: English, whatever the pages speak. */
export const formatErrorForConsole = (err: unknown): string => formatError(err, 'en');

/** ASCII message for the CLI. */
export function formatErrorAscii(err: unknown): string {
  return stripDiacritics(formatErrorForConsole(err));
}
