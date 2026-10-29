// `npm run test:ui:console` (plan 08): every UI test again, in the "Bàn điều khiển" UI. The test server saves
// ui = console as soon as it starts (test/support/test-server.js); screenshots go to test-output/ui-console/.
//   node scripts/test-ui-console.mjs [test/ui/<file>.ui.js ...]   (default: every UI test)
import { spawnSync } from 'node:child_process';

const files = process.argv.slice(2);
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...(files.length ? files : ['test/ui/*.ui.js'])], {
  stdio: 'inherit',
  env: { ...process.env, CAD_UI_THEME: 'console' },
});
process.exit(result.status ?? 1);
