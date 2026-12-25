// `npm run test:ui:console` (plan 08): every UI test again, in the "Bàn điều khiển" UI. The test server saves
// ui = console as soon as it starts (test/support/test-server.js); screenshots go to test-output/ui-console/.
//   node scripts/test-ui-console.mjs [test/ui/<file>.ui.js ...]   (default: every UI test)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

// "Hải đăng" has scenarios of its own (test/ui/admin-*.ui.js, plan 11): they always run in that UI, under `npm run test:ui`
const shared = fs.readdirSync('test/ui').filter((f) => f.endsWith('.ui.js') && !f.startsWith('admin-'));
const asked = process.argv.slice(2);
const files = asked.length ? asked : shared.map((f) => `test/ui/${f}`);
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], {
  stdio: 'inherit',
  env: { ...process.env, CAD_UI_THEME: 'console' },
});
process.exit(result.status ?? 1);
