// Writing responses: JSON (never cached: it may describe accounts) and redirects. Static files go
// through the StaticFiles port (implemented in src/infrastructure/web/static-file-server.ts).
import type { ServerResponse } from 'node:http';

export interface ServeFileOptions {
  /** Rewrites HTML pages before sending (the owner's appearance; dev mode: live reload script). */
  transformHtml?: (html: string) => string;
}

export interface StaticFiles {
  /** Serves `rel` from `rootDir` (404 when missing or outside the root). */
  serve(res: ServerResponse, rootDir: string, rel: string, options?: ServeFileOptions): void;
}

export function sendJson(res: ServerResponse, status: number, data: unknown, headers: Readonly<Record<string, string>> = {}): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

export function redirect(res: ServerResponse, location: string): void {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}
