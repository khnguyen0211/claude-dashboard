// Dev mode only (`npm run dev`): pushes "reload" to open pages when frontend files change.
// Server-side files are handled by `node --watch` (process restart); open pages notice the
// restart through the SSE connection (new boot id) and reload themselves once it is back.
// Which files changed is reported by a watcher (src/infrastructure/web/frontend-file-watcher.ts).
import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Injected into every HTML page in dev mode. Reconnects through restarts. */
const CLIENT_SCRIPT = `<script>
(() => {
  let boot = null;
  const events = new EventSource('/__dev/events');
  events.addEventListener('hello', (e) => {
    if (boot && boot !== e.data) location.reload(); // server restarted with new code
    boot = e.data;
  });
  events.addEventListener('change', (e) => {
    const { area } = JSON.parse(e.data);
    // Handbook pages can refresh their content in place (keeps an open editor intact)
    if (area === 'handbook' && typeof window.__devHandbookChanged === 'function') return window.__devHandbookChanged();
    location.reload();
  });
})();
</script>`;

export function injectLiveReload(html: string): string {
  return html.includes('</body>') ? html.replace('</body>', `${CLIENT_SCRIPT}\n</body>`) : html + CLIENT_SCRIPT;
}

export class DevLiveReload {
  readonly #bootId = crypto.randomBytes(6).toString('hex'); // changes on every restart
  readonly #clients = new Set<ServerResponse>();

  /** GET /__dev/events: Server-Sent Events stream. */
  handleEvents(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`retry: 500\nevent: hello\ndata: ${this.#bootId}\n\n`);
    this.#clients.add(res);
    req.on('close', () => this.#clients.delete(res));
  }

  /** Tells open pages that files of `area` (dashboard, public, handbook) changed. */
  notifyChanged(area: string): void {
    for (const res of this.#clients) res.write(`event: change\ndata: ${JSON.stringify({ area })}\n\n`);
  }
}
