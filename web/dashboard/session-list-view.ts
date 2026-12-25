// How the switch popup names each Claude Code process it will close. Pure, unit-tested in Node.
import type { ClaudeSession } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';

const KIND_LABELS: Readonly<Record<string, string>> = {
  interactive: 'Session',
  background: tr('Background session', 'Session chạy nền'),
  'chrome-bridge': tr('Claude in Chrome bridge', 'Cầu nối Claude in Chrome'),
  process: tr('Claude Code process', 'Tiến trình Claude Code'),
};

export interface SessionRow {
  /** "Session · proj-1", "Session · proj-1 · b@example.com" (an account in a terminal of its own), "Cầu nối Claude in Chrome"… */
  readonly title: string;
  /** Folder, else the command line. */
  readonly where: string;
  /** The session this dashboard runs inside (it will be closed too). */
  readonly isAncestor: boolean;
}

export function sessionRows(sessions: readonly ClaudeSession[]): SessionRow[] {
  return sessions.map((s) => {
    const kind = KIND_LABELS[s.kind] ?? s.kind;
    return { title: [kind, s.name, s.account?.email].filter(Boolean).join(' · '), where: s.cwd || s.commandLine, isAncestor: s.isAncestor };
  });
}
