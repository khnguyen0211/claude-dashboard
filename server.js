// Local-only dashboard server for multiple Claude Code accounts. Everything is wired in
// src/composition-root.ts; this file only reads the command line and listens.
import http from 'node:http';
import { composeServer } from './src/composition-root.ts';

const PORT = Number(process.env.PORT) || 4317;
// `npm run dev`: node --watch restarts on server code changes; pages live-reload on frontend changes
const DEV = process.argv.includes('--dev');

const app = composeServer({ port: PORT, dev: DEV });
app.start();

http.createServer(app.handleRequest).listen(PORT, '127.0.0.1', () => {
  console.log(`Claude account dashboard: http://localhost:${PORT}${DEV ? '  [dev: tự restart + tự tải lại trang]' : ''}`);
  console.log(`[data] ${app.paths.dataDir}`);
});
// Browsers may resolve "localhost" to ::1 first — also listen on IPv6 loopback (optional)
http.createServer(app.handleRequest).on('error', () => {}).listen(PORT, '::1');
