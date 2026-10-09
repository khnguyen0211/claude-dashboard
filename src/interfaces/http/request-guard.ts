// Rejects requests that did not come from this dashboard's own pages:
// - Host must be localhost / 127.0.0.1 on our port (blocks DNS rebinding)
// - Origin, when present, must be ours (blocks cross-site requests)
// - POST must be JSON (a foreign page cannot send that without a CORS preflight)
import type { IncomingMessage } from 'node:http';

export type RequestGuard = (req: Pick<IncomingMessage, 'method' | 'headers'>) => boolean;

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null; // "null" (sandboxed frame, file://) or garbage
  }
}

export function createRequestGuard(port: number): RequestGuard {
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  return (req) => {
    if (!allowedHosts.has(req.headers.host ?? '')) return false;
    const { origin } = req.headers;
    if (origin !== undefined && !allowedHosts.has(originHost(origin) ?? '')) return false;
    if (req.method === 'POST' && !String(req.headers['content-type']).startsWith('application/json')) return false;
    return true;
  };
}
