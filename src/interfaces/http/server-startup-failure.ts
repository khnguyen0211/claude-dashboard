// What the console prints when the server cannot start (server.js). Expected failures get their
// message (src/i18n), plus the low-level cause on a second line for the owner's diagnosis: a busy port
// (PORT_IN_USE), a corrupt data file, an app.db from a newer dashboard. Anything else is a bug and keeps
// its stack trace, which is what is needed to report it. This text only goes to the server console.
import { DomainError } from '../../domain/shared/domain-error.ts';
import { formatErrorForConsole } from '../../i18n/format-error.ts';

const isPortInUse = (err: unknown): boolean => (err as { code?: unknown } | null)?.code === 'EADDRINUSE';

export function describeStartupFailure(err: unknown, port: number): string {
  if (isPortInUse(err)) return formatErrorForConsole(new DomainError('PORT_IN_USE', { port }));
  if (DomainError.is(err)) {
    const cause = err.cause instanceof Error ? err.cause.message : err.cause === undefined ? null : String(err.cause);
    return cause ? `${formatErrorForConsole(err)}\n  Details: ${cause}` : formatErrorForConsole(err);
  }
  return err instanceof Error && err.stack ? err.stack : String(err);
}
