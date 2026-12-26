// Every API route of the app, read from the controllers' source, so a test can say "each route is …" and a new one cannot be
// forgotten (plan 19: route-kinds.test.js, api-contract.test.js).
import fs from 'node:fs';
import path from 'node:path';
import { APP_ROOT } from './sandbox.js';

const CONTROLLERS = path.join(APP_ROOT, 'src', 'interfaces', 'http', 'controllers');

/** "GET /api/accounts", "POST /api/accounts/:id/switch"… */
export function apiRoutes() {
  const routes = fs.readdirSync(CONTROLLERS).flatMap((name) => {
    const source = fs.readFileSync(path.join(CONTROLLERS, name), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    return [...source.matchAll(/\.(get|post)\(\s*'(\/api\/[^']+)'/g)].map(([, method, url]) => `${method.toUpperCase()} ${url}`);
  });
  return routes.sort();
}
