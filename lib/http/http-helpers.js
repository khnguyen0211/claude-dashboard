// Small HTTP utilities shared by the route modules.
import fs from 'node:fs';
import path from 'node:path';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

export function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

export function redirect(res, location) {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

/** Parse a JSON request body; rejects bodies larger than `maxChars`. */
export function readBody(req, maxChars = 64_000) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > maxChars) reject(new DomainError('BODY_TOO_LARGE'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new DomainError('INVALID_JSON'));
      }
    });
  });
}

/**
 * Serve a file from `rootDir`; `rel` is URL-relative. Blocks path traversal.
 * `transformHtml` (dev mode) rewrites HTML pages before sending, e.g. to add live reload.
 */
export function serveFile(res, rootDir, rel, { transformHtml } = {}) {
  const file = path.normalize(path.join(rootDir, rel || 'index.html'));
  if (!file.startsWith(rootDir + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  if (transformHtml && path.extname(file) === '.html') return res.end(transformHtml(fs.readFileSync(file, 'utf8')));
  fs.createReadStream(file).pipe(res);
}
