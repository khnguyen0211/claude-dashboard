// How the switch popup names each Claude Code process it will close. Pure, unit-tested in Node.
import type { ClaudeSession } from '../shared/api-types.ts';

const KIND_LABELS: Readonly<Record<string, string>> = {
  interactive: 'Session',
  background: 'Session chạy nền',
  'chrome-bridge': 'Cầu nối Claude in Chrome',
  process: 'Tiến trình Claude Code',
};

export interface SessionRow {
  /** "Session · proj-1", "Cầu nối Claude in Chrome"… */
  readonly title: string;
  /** Folder, else the command line. */
  readonly where: string;
  /** The session this dashboard runs inside (it will be closed too). */
  readonly isAncestor: boolean;
}

export function sessionRows(sessions: readonly ClaudeSession[]): SessionRow[] {
  return sessions.map((s) => {
    const kind = KIND_LABELS[s.kind] ?? s.kind;
    return { title: s.name ? `${kind} · ${s.name}` : kind, where: s.cwd || s.commandLine, isAncestor: s.isAncestor };
  });
}
