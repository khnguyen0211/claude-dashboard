// Setup map data (GET /api/handbook/setup-map) -> rows of boxes for the HTML diagram:
// Accounts -> Global (~/.claude) -> Projects. Every leaf names the Claude Code component it
// is (`component`, see claude-component-mechanisms.ts), so the map can colour by mechanism.
import { planLabel } from '../../shared/account-format.ts';
import type { ComponentKey } from '../mechanisms/claude-component-mechanisms.ts';
import type { GlobalScope, SetupMap, SetupMapAccount, SetupMapProject } from './setup-map-types.ts';

export type LeafTone = '' | 'warn' | 'muted';

export interface Leaf {
  readonly key: string;
  readonly component: ComponentKey | null;
  readonly title: string;
  readonly meta: string;
  readonly tone: LeafTone;
}

export interface Box {
  readonly ref: string;
  readonly title: string;
  readonly subtitle?: string | null;
  /** Account boxes: how the account uses ~/.claude (label of its wire). */
  readonly link?: string;
  readonly leaves: ReadonlyArray<Leaf & { readonly ref: string }>;
}

export interface SetupView {
  readonly accounts: Box[];
  readonly global: Box;
  readonly projects: Box[];
  readonly others: { readonly ref: 'others'; readonly count: number } | null;
}

/** Project skill names that also exist globally ("personal over project": the global one runs). */
export function skillCollisions(
  project: Pick<SetupMapProject, 'skills'>,
  global: Pick<GlobalScope, 'skills' | 'syncedSkills'>,
): Array<{ name: string; withPersonal: boolean }> {
  const globalNames = new Set(global.skills.map((s) => s.name));
  const syncedNames = new Set(global.syncedSkills.map((s) => s.name));
  return project.skills
    .filter((s) => globalNames.has(s.name) || syncedNames.has(s.name))
    .map((s) => ({ name: s.name, withPersonal: globalNames.has(s.name) }));
}

const leaf = (key: string, component: ComponentKey | null, title: string, meta: string, tone: LeafTone = ''): Leaf => ({
  key,
  component,
  title,
  meta,
  tone,
});
const present = (leaves: ReadonlyArray<Leaf | false | null | undefined | 0 | ''>): Leaf[] => leaves.filter((l): l is Leaf => Boolean(l));

// Single-active-account model: only the active account is plugged into ~/.claude; the others
// just park their token in a vault until the next switch.
function accountLeaves(a: SetupMapAccount): Leaf[] {
  const login = leaf('login', 'account', 'Đăng nhập', a.connected ? 'đang kết nối' : 'mất kết nối', a.connected ? '' : 'warn');
  if (!a.isActive) return [login, leaf('vault', 'account', 'Token cất trong kho', 'chờ claude-switch', 'muted')];
  return [
    login,
    leaf(
      'mcp',
      'mcp',
      `MCP cá nhân · ${a.mcpServers.length}`,
      a.mcpServers.length ? a.mcpServers.join(', ') : 'chưa có',
      a.mcpServers.length ? '' : 'muted',
    ),
    leaf('history', 'account', 'Lịch sử & memory', 'projects/ · dùng chung'),
  ];
}

function globalLeaves(g: GlobalScope): Leaf[] {
  const hooks = g.settings?.hooks ?? [];
  const hookCount = hooks.reduce((n, h) => n + h.count, 0);
  const unused = (
    [
      ['agents', g.agents],
      ['rules', g.rules],
      ['commands', g.commands],
      ['output-styles', g.outputStyles],
    ] as const
  )
    .filter(([, list]) => !list.length)
    .map(([name]) => name as string);
  if (!hookCount) unused.push('hooks');
  return present([
    g.claudeMd && leaf('claudeMd', 'claudeMd', 'CLAUDE.md', `${g.claudeMd.lines} dòng`),
    g.rules.length && leaf('rules', 'rules', `Rules · ${g.rules.length}`, 'theo chủ đề'),
    g.settings &&
      leaf('settings', 'permissions', 'settings.json', g.settings.model ? `model: ${g.settings.model}` : `${g.settings.keys.length} key`),
    hookCount && leaf('hooks', 'hooks', `Hooks · ${hookCount}`, hooks.map((h) => h.event).join(', ')),
    leaf(
      'skills',
      'skills',
      `Skills · ${g.skills.length}`,
      g.ignoredSkillDirs.length ? `+${g.ignoredSkillDirs.length} thư mục bị bỏ qua` : 'mọi dự án',
      g.ignoredSkillDirs.length ? 'warn' : '',
    ),
    g.syncedSkills.length && leaf('synced', 'skills', `Skills claude.ai · ${g.syncedSkills.length}`, 'đồng bộ từ account'),
    g.agents.length && leaf('agents', 'agents', `Agents · ${g.agents.length}`, 'subagent'),
    g.plugins.length && leaf('plugins', 'plugins', `Plugins · ${g.plugins.length}`, g.plugins.map((p) => p.name.split('@')[0]).join(', ')),
    unused.length && leaf('unused', null, 'Chưa dùng', unused.join(', '), 'muted'),
  ]);
}

function projectLeaves(p: SetupMapProject, global: GlobalScope): Leaf[] {
  const collisions = skillCollisions(p, global);
  return present([
    p.claudeMd && leaf('claudeMd', 'claudeMd', 'CLAUDE.md', `${p.claudeMd.lines} dòng`),
    p.claudeLocalMd && leaf('claudeLocalMd', 'claudeMd', 'CLAUDE.local.md', `${p.claudeLocalMd.lines} dòng · cá nhân`),
    p.agentsMd && leaf('agentsMd', 'claudeMd', 'AGENTS.md', `${p.agentsMd.lines} dòng`),
    p.rules.length && leaf('rules', 'rules', `Rules · ${p.rules.length}`, 'theo chủ đề'),
    p.skills.length &&
      leaf(
        'skills',
        'skills',
        `Skills · ${p.skills.length}`,
        collisions.length ? `⚠ ${collisions.length} trùng tên global` : 'chỉ dự án này',
        collisions.length ? 'warn' : '',
      ),
    p.agents.length && leaf('agents', 'agents', `Agents · ${p.agents.length}`, 'subagent'),
    p.commands.length && leaf('commands', 'skills', `Commands · ${p.commands.length}`, 'lệnh kiểu cũ'),
    p.settings && leaf('settings', 'permissions', 'settings.json', `team · ${p.settings.keys.join(', ') || 'trống'}`),
    p.settingsLocal && leaf('settingsLocal', 'permissions', 'settings.local.json', p.settingsLocal.keys.join(', ') || 'trống'),
    p.mcpServers.length && leaf('mcp', 'mcp', `.mcp.json · ${p.mcpServers.length}`, p.mcpServers.join(', ')),
    p.memory?.shared && leaf('memory', 'autoMemory', 'Memory chung', `${p.memory.sharedFiles} file · mọi account`),
  ]);
}

/** Leaves get a stable `ref` ("<box ref>:<key>") used for selection and the detail panel. */
const withRefs = (box: Omit<Box, 'leaves'> & { leaves: readonly Leaf[] }): Box => ({
  ...box,
  leaves: box.leaves.map((l) => ({ ...l, ref: `${box.ref}:${l.key}` })),
});

export function buildSetupView(map: SetupMap): SetupView {
  return {
    accounts: map.accounts.map((a) =>
      withRefs({
        ref: `account:${a.id}`,
        title: `${planLabel(a) ? `${planLabel(a)} · ` : ''}${a.displayName || a.email}`,
        subtitle: a.email,
        link: a.isActive ? 'ĐANG DÙNG · token trong ~/.claude' : 'không dùng · token trong kho',
        leaves: accountLeaves(a),
      }),
    ),
    global: withRefs({ ref: 'global', title: '~/.claude', subtitle: map.global.claudeDir, leaves: globalLeaves(map.global) }),
    projects: map.projects.map((p, i) =>
      withRefs({ ref: `project:${i}`, title: p.name, subtitle: p.dir, leaves: projectLeaves(p, map.global) }),
    ),
    others: map.globalOnlyProjects.length ? { ref: 'others', count: map.globalOnlyProjects.length } : null,
  };
}
