// Serving files from disk, as the HTTP layer needs it (implemented in src/infrastructure/web/static-file-server.ts).
import type { ServerResponse } from 'node:http';

export interface ServeFileOptions {
  /** Rewrites HTML pages before sending (the owner's appearance; dev mode: live reload script). */
  transformHtml?: (html: string) => string;
}

export interface StaticFiles {
  /** Serves `rel` from `rootDir` (404 when missing or outside the root). */
  serve(res: ServerResponse, rootDir: string, rel: string, options?: ServeFileOptions): void;
}
