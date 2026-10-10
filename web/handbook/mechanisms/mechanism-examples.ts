// "Trên máy bạn" lines for each component, computed from the setup map data
// (GET /api/handbook/setup-map). Plain text; the caller escapes it.
import { skillCollisions } from '../setup-map/setup-map-view-model.ts';
import type { SetupMap, SetupMapProject } from '../setup-map/setup-map-types.ts';
import type { ComponentKey } from './claude-component-mechanisms.ts';

const names = (list: readonly string[], max = 4) => list.slice(0, max).join(', ') + (list.length > max ? `… (+${list.length - max})` : '');
const projectsWith = (map: SetupMap, pick: (p: SetupMapProject) => unknown) => map.projects.filter(pick).map((p) => p.name);

export function mechanismExamples(map: SetupMap): Record<ComponentKey, string[]> {
  const g = map.global;
  const hookCount = (g.settings?.hooks ?? []).reduce((n, h) => n + h.count, 0);
  const collisions = map.projects.flatMap((p) =>
    skillCollisions(p, g)
      .filter((c) => c.withPersonal)
      .map((c) => `${p.name}/${c.name}`),
  );
  const mdProjects = projectsWith(map, (p) => p.claudeMd);
  const skillProjects = map.projects.filter((p) => p.skills.length).map((p) => `${p.name} (${p.skills.length})`);
  const permProjects = projectsWith(map, (p) => p.settingsLocal?.permissions || p.settings?.permissions);
  const style = [g.settings, ...map.projects.flatMap((p) => [p.settings, p.settingsLocal])].some((s) => s?.keys.includes('outputStyle'));

  return {
    account: [`${map.accounts.length} account: ${names(map.accounts.map((a) => a.email || a.id))}`],
    claudeMd: [
      g.claudeMd ? `Global: ~/.claude/CLAUDE.md ${g.claudeMd.lines} dòng — nằm trong MỌI session` : 'Chưa có ~/.claude/CLAUDE.md',
      mdProjects.length ? `${mdProjects.length} dự án có CLAUDE.md riêng: ${names(mdProjects)}` : 'Chưa dự án nào có CLAUDE.md',
    ],
    rules: [
      g.rules.length ? `Global: ${g.rules.length} rule` : 'Chưa có rule nào trong ~/.claude/rules/',
      ...projectsWith(map, (p) => p.rules.length).map((n) => `Dự án ${n} có rule riêng`),
    ],
    autoMemory: [
      ...projectsWith(map, (p) => p.memory?.shared).map((n) => `${n}: memory dùng chung mọi account`),
      'Các dự án khác: memory trong ~/.claude/projects/ (dùng chung mọi account)',
    ],
    outputStyle: [
      style ? 'Có settings đặt outputStyle' : 'Không settings nào đặt outputStyle → đang dùng Default (không tốn thêm context)',
    ],
    permissions: [
      g.settings ? `~/.claude/settings.json: ${g.settings.keys.join(', ')}` : 'Chưa có ~/.claude/settings.json',
      permProjects.length ? `Có permissions riêng: ${names(permProjects)}` : 'Chưa dự án nào có permissions riêng',
    ],
    skills: [
      `Global: ${g.skills.length} skill (${names(g.skills.map((s) => s.name))}) + ${g.syncedSkills.length} từ claude.ai`,
      skillProjects.length ? `Chỉ trong dự án: ${names(skillProjects)}` : 'Chưa dự án nào có skill riêng',
      ...(collisions.length ? [`⚠ Bị bản global đè (không bao giờ chạy): ${names(collisions)}`] : []),
      ...(g.ignoredSkillDirs.length ? [`⚠ Không phải skill (thiếu SKILL.md): ${names(g.ignoredSkillDirs)}`] : []),
    ],
    agents: [
      g.agents.length
        ? `Global: ${g.agents.length} agent`
        : 'Chưa có subagent tự viết (chỉ dùng agent có sẵn như Explore, Plan, general-purpose)',
      ...projectsWith(map, (p) => p.agents.length).map((n) => `Dự án ${n} có agent riêng`),
    ],
    hooks: [
      hookCount
        ? `Global: ${hookCount} hook (${(g.settings?.hooks ?? []).map((h) => h.event).join(', ')})`
        : 'Chưa có hook nào trong ~/.claude/settings.json (thư mục ~/.claude/hooks/ chỉ chứa script, không tự chạy)',
    ],
    mcp: [
      ...map.accounts.map((a) => `${a.email || a.id}: ${a.mcpServers.length ? a.mcpServers.join(', ') : 'không có MCP cá nhân'}`),
      ...projectsWith(map, (p) => p.mcpServers.length).map((n) => `Dự án ${n} có .mcp.json`),
    ],
    plugins: [g.plugins.length ? `Đã cài: ${names(g.plugins.map((p) => p.name))}` : 'Chưa cài plugin nào'],
  };
}
