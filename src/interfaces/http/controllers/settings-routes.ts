// /api/settings (session required): the owner's dashboard settings (e.g. which terminal opens Claude Code).
//   GET  -> every setting, defaults filled in
//   POST -> { <key>: <value>, ... }; any unknown key or value is SETTING_INVALID and nothing is saved
import type { ManageSettings } from '../../../application/settings/manage-settings.ts';
import { ok, type Router } from '../router.ts';

export interface SettingsRouteDeps {
  readonly settings: Pick<ManageSettings, 'get' | 'update'>;
}

export function registerSettingsRoutes(router: Router, { settings }: SettingsRouteDeps): void {
  router.get('/api/settings', () => ok(settings.get())).post('/api/settings', async (ctx) => ok(settings.update(await ctx.body())));
}
