// Rejects requests that did not come from this dashboard's own pages.
// - Host must be localhost/127.0.0.1 on our port (blocks DNS rebinding)
// - Origin, when present, must be ours (blocks cross-site requests)
// - POST must be JSON (forces a CORS preflight from foreign pages)

export function createRequestGuard(port) {
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);

  return function isTrustedRequest(req) {
    if (!allowedHosts.has(req.headers.host)) return false;
    const origin = req.headers.origin;
    if (origin && !allowedHosts.has(origin.replace(/^https?:\/\//, ''))) return false;
    if (req.method === 'POST' && !String(req.headers['content-type']).startsWith('application/json')) return false;
    return true;
  };
}
