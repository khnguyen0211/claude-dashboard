// /api/system/* (session required): facts about this machine the dashboard shows as a banner.
//   GET /api/system/compatibility -> does Claude Code still match what the switch assumes?
import type { ClaudeCompatibility } from '../../../application/ports/claude-compatibility.ts';
import { describeCompatibilityIssueEn } from '../../../i18n/compatibility-messages-en.ts';
import { describeCompatibilityIssue } from '../../../i18n/compatibility-messages-vi.ts';
import type { ManageSettings } from '../../../application/settings/manage-settings.ts';
import { ok, type Router } from '../router.ts';

export interface SystemRouteDeps {
  readonly compatibility: ClaudeCompatibility;
  readonly settings: Pick<ManageSettings, 'get'>;
}

export function registerSystemRoutes(router: Router, { compatibility, settings }: SystemRouteDeps): void {
  router.get('/api/system/compatibility', async () => {
    const report = await compatibility.report();
    const describe = settings.get().language === 'en' ? describeCompatibilityIssueEn : describeCompatibilityIssue;
    return ok({
      ...report,
      issues: report.issues.map((issue) => ({ ...issue, message: describe(issue, report.verifiedUpTo) })),
    });
  });
}
