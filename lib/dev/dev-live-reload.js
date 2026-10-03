// Dev mode only (`npm run dev`): pushes "reload" to open pages when frontend files change.
// Server-side files are handled by `node --watch` (process restart); open pages notice the
// restart through the SSE connection (new boot id) and reload themselves once it is back.
import fs from 'node:fs';
import crypto from 'node:crypto';

const BOOT_ID = crypto.randomBytes(6).toString('hex'); // changes on every restart
const clients = new Set();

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

export function injectLiveReload(html) {
  return html.includes('</body>') ? html.replace('</body>', `${CLIENT_SCRIPT}\n</body>`) : html + CLIENT_SCRIPT;
}

function broadcast(event, data) {
  for (const res of clients) res.write(`event: ${event}\ndata: ${data}\n\n`);
}

/** GET /__dev/events — Server-Sent Events stream. */
export function handleDevEvents(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
  res.write(`retry: 500\nevent: hello\ndata: ${BOOT_ID}\n\n`);
  clients.add(res);
  req.on('close', () => clients.delete(res));
}

/** Watch frontend folders (recursive) and notify pages; editors fire bursts, so debounce. */
export function watchFrontend(dirsByArea) {
  let timer = null;
  const pending = new Set();
  for (const [area, dir] of Object.entries(dirsByArea)) {
    if (!fs.existsSync(dir)) continue;
    fs.watch(dir, { recursive: true }, (_event, file) => {
      if (file && /(^|[\\/])\.|~$|\.tmp$/.test(file)) return; // dotfiles, editor/atomic-write temp files
      pending.add(area);
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const a of pending) broadcast('change', JSON.stringify({ area: a }));
        console.log(`[dev] file thay đổi (${[...pending].join(', ')}) → cập nhật trang đang mở`);
        pending.clear();
      }, 150);
    });
  }
}
