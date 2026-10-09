// /api/system/* (session required): facts about this machine the dashboard shows as a banner.
//   GET /api/system/compatibility -> does Claude Code still match what the switch assumes?
import type { ClaudeCompatibility } from '../../../application/ports/claude-compatibility.ts';
import { describeCompatibilityIssue } from '../../../i18n/compatibility-messages-vi.ts';
import { ok, type Router } from '../router.ts';

export interface SystemRouteDeps {
  readonly compatibility: ClaudeCompatibility;
}

export function registerSystemRoutes(router: Router, { compatibility }: SystemRouteDeps): void {
  router.get('/api/system/compatibility', async () => {
    const report = await compatibility.report();
    return ok({
      ...report,
      issues: report.issues.map((issue) => ({ ...issue, message: describeCompatibilityIssue(issue, report.verifiedUpTo) })),
    });
  });
}
