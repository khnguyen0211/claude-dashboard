// Reads a JSON request body with a size limit. Fixes N8: once the limit is crossed the request is
// destroyed (no more buffering), stream errors reject instead of leaving the promise pending, and
// the promise settles exactly once. The size counts characters of the decoded UTF-8 text.
import type { IncomingMessage } from 'node:http';
import { StringDecoder } from 'node:string_decoder';
import { DomainError } from '../../domain/shared/domain-error.ts';

export const DEFAULT_MAX_BODY_CHARS = 64_000;

/** Parsed JSON body; an empty body is `{}`. Rejects BODY_TOO_LARGE / INVALID_JSON. */
export function readJsonBody(req: IncomingMessage, maxChars = DEFAULT_MAX_BODY_CHARS): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const decoder = new StringDecoder('utf8');
    let raw = '';
    let settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      raw += decoder.write(chunk);
      if (raw.length > maxChars) {
        settle(() => reject(new DomainError('BODY_TOO_LARGE')));
        req.destroy(); // stop reading: the client gets the 413 only if the socket is still writable
      }
    });
    req.on('error', (err) => settle(() => reject(err)));
    req.on('end', () =>
      settle(() => {
        raw += decoder.end();
        if (!raw) return resolve({});
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(new DomainError('INVALID_JSON', {}, { cause: err }));
        }
      }),
    );
  });
}

export type JsonObject = Readonly<Record<string, unknown>>;

/** The body as a JSON object (arrays and primitives are INVALID_REQUEST). */
export async function readJsonObject(req: IncomingMessage, maxChars?: number): Promise<JsonObject> {
  const body = await readJsonBody(req, maxChars);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new DomainError('INVALID_REQUEST');
  return body as JsonObject;
}
