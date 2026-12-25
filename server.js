// Local-only dashboard server for multiple Claude Code accounts. Everything is wired in
// src/composition-root.ts; this file only reads the command line and listens.
//
// Node 24+ runs the TypeScript sources directly. An older Node fails on the first `.ts` import with an
// obscure ERR_UNKNOWN_FILE_EXTENSION, so the version is checked first and the sources are imported
// dynamically after it (static imports are loaded before any line of this file runs). That one message
// is written here because src/i18n cannot be loaded on such a Node.
const NODE_MAJOR = Number(process.versions.node.split('.')[0]);
if (NODE_MAJOR < 24) {
  console.error(`Node.js 24 or newer is needed (this machine runs ${process.version}). Install Node.js 24 LTS from https://nodejs.org, then run: npm install, npm start`);
  process.exit(1);
}

const { default: http } = await import('node:http');
const { composeServer } = await import('./src/composition-root.ts');
const { describeStartupFailure } = await import('./src/interfaces/http/server-startup-failure.ts');

const PORT = Number(process.env.PORT) || 4317;
// `npm run dev`: node --watch restarts on server code changes; pages live-reload on frontend changes
const DEV = process.argv.includes('--dev');

/** Cannot start (corrupt data file, newer app.db, busy port…): say why, exit 1 (no raw stack). */
function failStartup(err) {
  console.error(`\nThe dashboard could not start.\n${describeStartupFailure(err, PORT)}\n`);
  process.exit(1);
}

let app;
try {
  app = composeServer({ port: PORT, dev: DEV });
} catch (err) {
  failStartup(err);
}

// Startup work (crash recovery, passkey setup code, warm-ups) runs only once the port is ours: a second
// copy started by mistake stops at the busy port without touching any state.
http
  .createServer(app.handleRequest)
  .on('error', failStartup)
  .listen(PORT, '127.0.0.1', () => {
    try {
      app.start();
    } catch (err) {
      failStartup(err);
    }
    console.log(`Claude account dashboard: http://localhost:${PORT}${DEV ? '  [dev: restarts and reloads pages by itself]' : ''}`);
    console.log(`[data] ${app.paths.dataDir}`);
    // Browsers may resolve "localhost" to ::1 first — also listen on IPv6 loopback (optional)
    http.createServer(app.handleRequest).on('error', () => {}).listen(PORT, '::1');
  });
