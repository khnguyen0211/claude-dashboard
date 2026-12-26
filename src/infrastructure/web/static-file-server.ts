// Serves the dashboard's own static files (pages, scripts, styles) from disk. The HTTP layer only
// knows the StaticFiles shape (src/application/ports/static-files.ts); this is its file-system side.
import fs from 'node:fs';
import path from 'node:path';
import type { ServerResponse } from 'node:http';
import type { ServeFileOptions, StaticFiles } from '../../application/ports/static-files.ts';

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function notFound(res: ServerResponse): void {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
}

export class DiskStaticFiles implements StaticFiles {
  /** Serves `rel` (URL-relative; '' or a folder = its index.html) from `rootDir`; paths escaping the root are 404. */
  serve(res: ServerResponse, rootDir: string, rel: string, { transformHtml }: ServeFileOptions = {}): void {
    const root = path.resolve(rootDir);
    let file = path.resolve(root, rel || 'index.html');
    if (rel && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); // /manage/projects/
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return notFound(res);

    const ext = path.extname(file);
    const headers = { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (transformHtml && ext === '.html') {
      res.writeHead(200, headers).end(transformHtml(fs.readFileSync(file, 'utf8')));
      return;
    }
    const stream = fs.createReadStream(file);
    stream.once('open', () => {
      res.writeHead(200, headers);
      stream.pipe(res);
    });
    stream.once('error', () => (res.headersSent ? res.destroy() : notFound(res))); // e.g. deleted meanwhile
  }
}
