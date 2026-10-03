// Setup map data (GET /api/handbook/setup-map) -> rows of boxes for the HTML diagram:
// Accounts -> Global (~/.claude) -> Projects. Every leaf names the Claude Code component it
// is (`component`, see claude-component-mechanisms.js), so the map can colour by mechanism.
import { planLabel } from './account-list-renderer.js';

/** Project skill names that also exist globally ("personal over project": the global one runs). */
export function skillCollisions(project, global) {
  const globalNames = new Set(global.skills.map((s) => s.name));
  const syncedNames = new Set(global.syncedSkills.map((s) => s.name));
  return project.skills
    .filter((s) => globalNames.has(s.name) || syncedNames.has(s.name))
    .map((s) => ({ name: s.name, withPersonal: globalNames.has(s.name) }));
}

const leaf = (key, component, title, meta, tone = '') => ({ key, component, title, meta, tone });

function accountLeaves(a) {
  const leaves = [
    leaf('login', 'account', 'Đăng nhập', a.connected ? 'đang kết nối' : 'mất kết nối', a.connected ? '' : 'warn'),
    leaf('mcp', 'mcp', `MCP cá nhân · ${a.mcpServers.length}`, a.mcpServers.length ? a.mcpServers.join(', ') : 'chưa có', a.mcpServers.length ? '' : 'muted'),
    leaf('history', 'account', 'Lịch sử & memory riêng', 'projects/'),
  ];
  if (!a.isDefault) {
    const drift = a.copies.some((c) => c.state !== 'same');
    leaves.push(leaf('copies', 'permissions', 'settings.json + CLAUDE.md', drift ? 'bản copy · ĐÃ LỆCH' : 'bản copy · giống gốc', drift ? 'warn' : ''));
  }
  return leaves;
}

function globalLeaves(g) {
  const hookCount = (g.settings?.hooks || []).reduce((n, h) => n + h.count, 0);
  const unused = [['agents', g.agents], ['rules', g.rules], ['commands', g.commands], ['output-styles', g.outputStyles]]
    .filter(([, list]) => !list.length).map(([name]) => name);
  if (!hookCount) unused.push('hooks');
  return [
    g.claudeMd && leaf('claudeMd', 'claudeMd', 'CLAUDE.md', `${g.claudeMd.lines} dòng`),
    g.rules.length && leaf('rules', 'rules', `Rules · ${g.rules.length}`, 'theo chủ đề'),
    g.settings && leaf('settings', 'permissions', 'settings.json', g.settings.model ? `model: ${g.settings.model}` : `${g.settings.keys.length} key`),
    hookCount && leaf('hooks', 'hooks', `Hooks · ${hookCount}`, (g.settings.hooks || []).map((h) => h.event).join(', ')),
    leaf('skills', 'skills', `Skills · ${g.skills.length}`, g.ignoredSkillDirs.length ? `+${g.ignoredSkillDirs.length} thư mục bị bỏ qua` : 'mọi dự án', g.ignoredSkillDirs.length ? 'warn' : ''),
    g.syncedSkills.length && leaf('synced', 'skills', `Skills claude.ai · ${g.syncedSkills.length}`, 'đồng bộ từ account'),
    g.agents.length && leaf('agents', 'agents', `Agents · ${g.agents.length}`, 'subagent'),
    g.plugins.length && leaf('plugins', 'plugins', `Plugins · ${g.plugins.length}`, g.plugins.map((p) => p.name.split('@')[0]).join(', ')),
    unused.length && leaf('unused', null, 'Chưa dùng', unused.join(', '), 'muted'),
  ].filter(Boolean);
}

function projectLeaves(p, global) {
  const collisions = skillCollisions(p, global);
  return [
    p.claudeMd && leaf('claudeMd', 'claudeMd', 'CLAUDE.md', `${p.claudeMd.lines} dòng`),
    p.claudeLocalMd && leaf('claudeLocalMd', 'claudeMd', 'CLAUDE.local.md', `${p.claudeLocalMd.lines} dòng · cá nhân`),
    p.agentsMd && leaf('agentsMd', 'claudeMd', 'AGENTS.md', `${p.agentsMd.lines} dòng`),
    p.rules.length && leaf('rules', 'rules', `Rules · ${p.rules.length}`, 'theo chủ đề'),
    p.skills.length && leaf('skills', 'skills', `Skills · ${p.skills.length}`, collisions.length ? `⚠ ${collisions.length} trùng tên global` : 'chỉ dự án này', collisions.length ? 'warn' : ''),
    p.agents.length && leaf('agents', 'agents', `Agents · ${p.agents.length}`, 'subagent'),
    p.commands.length && leaf('commands', 'skills', `Commands · ${p.commands.length}`, 'lệnh kiểu cũ'),
    p.settings && leaf('settings', 'permissions', 'settings.json', `team · ${p.settings.keys.join(', ') || 'trống'}`),
    p.settingsLocal && leaf('settingsLocal', 'permissions', 'settings.local.json', p.settingsLocal.keys.join(', ') || 'trống'),
    p.mcpServers.length && leaf('mcp', 'mcp', `.mcp.json · ${p.mcpServers.length}`, p.mcpServers.join(', ')),
    p.memory?.shared && leaf('memory', 'autoMemory', 'Memory chung', `${p.memory.sharedFiles} file · mọi account`),
  ].filter(Boolean);
}

/** Leaves get a stable `ref` ("<box ref>:<key>") used for selection and the detail panel. */
const withRefs = (box) => ({ ...box, leaves: box.leaves.map((l) => ({ ...l, ref: `${box.ref}:${l.key}` })) });

export function buildSetupView(map) {
  return {
    accounts: map.accounts.map((a) => withRefs({
      ref: `account:${a.id}`,
      title: `${planLabel(a) ? `${planLabel(a)} · ` : ''}${a.displayName || a.email}`,
      subtitle: a.email,
      link: a.isDefault ? 'dùng trực tiếp ~/.claude' : `junction: ${a.shared.filter((s) => s.kind === 'junction').map((s) => s.name).join(', ') || '—'}`,
      leaves: accountLeaves(a),
    })),
    global: withRefs({ ref: 'global', title: '~/.claude', subtitle: map.global.claudeDir, leaves: globalLeaves(map.global) }),
    projects: map.projects.map((p, i) => withRefs({ ref: `project:${i}`, title: p.name, subtitle: p.dir, leaves: projectLeaves(p, map.global) })),
    others: map.globalOnlyProjects.length ? { ref: 'others', count: map.globalOnlyProjects.length } : null,
  };
}
