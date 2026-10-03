// Detail panel for a clicked box of the setup map: what is on THIS machine (paths, names,
// counts) plus scope notes. The widget appends the component's mechanism card below.
// Every dynamic value goes through esc().
import { esc } from './html-escape.js';
import { KNOWLEDGE } from './setup-map-knowledge.js';
import { skillCollisions } from './setup-map-view-model.js';
import { planLabel } from './account-list-renderer.js';
import { mechanismCardHtml } from './component-mechanism-card.js';

const path = (p) => `<code class="sm-path">${esc(p)}</code>`;
const section = (title, body) => (body ? `<h4>${title}</h4>${body}` : '');
const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`;

function itemList(items, empty = 'Không có') {
  if (!items.length) return `<p class="muted">${empty}</p>`;
  return `<ul class="sm-items">${items.map((i) => `<li><b>${esc(i.name)}</b>${i.description ? `<span>${esc(i.description)}</span>` : ''}</li>`).join('')}</ul>`;
}

const instructionsFile = (f) => (f ? `<p>${path(f.path)} · ${f.lines} dòng</p>${f.headings.length ? `<p class="muted">Mục: ${esc(f.headings.join(' · '))}</p>` : ''}` : '');

function settingsSummary(s) {
  if (!s) return '';
  if (s.invalid) return `<p>${path(s.path)} <span class="chip warn">JSON lỗi</span></p>`;
  const parts = [`Key: ${s.keys.map((k) => `<code>${esc(k)}</code>`).join(', ') || '—'}`];
  if (s.model) parts.push(`model: <code>${esc(s.model)}</code>`);
  if (s.permissions) parts.push(`permissions: ${s.permissions.allow} allow · ${s.permissions.deny} deny · ${s.permissions.ask} ask`);
  if (s.hooks.length) parts.push(`hooks: ${s.hooks.map((h) => `${esc(h.event)} (${h.count})`).join(', ')}`);
  if (s.autoMemoryDirectory) parts.push(`autoMemoryDirectory: ${path(s.autoMemoryDirectory)}`);
  return `<p>${path(s.path)}</p><ul class="sm-facts">${parts.map((p) => `<li>${p}</li>`).join('')}</ul>`;
}

const accountName = (map, id) => {
  const a = map.accounts.find((x) => x.id === id);
  return a ? a.email || a.displayName || id : id;
};

function accountDetails(map, a, leaf) {
  const name = `${a.displayName || a.email}${planLabel(a) ? ` · ${planLabel(a)}` : ''}`;
  if (leaf === 'login') return { title: 'Đăng nhập', html: `<p>${path(`${a.configDir}\\.credentials.json`)}</p><p>${a.connected ? chip('Đang kết nối', 'ok') : chip('Mất kết nối', 'warn')}</p>${KNOWLEDGE.login}` };
  if (leaf === 'mcp') {
    const others = map.accounts.filter((x) => x.id !== a.id).map((x) => `<li>${esc(x.email || x.id)}: ${x.mcpServers.length ? x.mcpServers.map(esc).join(', ') : '<i>không có</i>'}</li>`).join('');
    return { title: 'MCP cá nhân', html: `<p>Lưu trong ${path(a.stateFile)}</p>${itemList(a.mcpServers.map((n) => ({ name: n })), 'Account này chưa có MCP cấp user.')}${section('So với account khác', others ? `<ul class="sm-facts">${others}</ul>` : '')}${KNOWLEDGE.mcp}` };
  }
  if (leaf === 'history') return { title: 'Lịch sử & memory riêng', html: `<p>${path(`${a.configDir}\\projects\\`)}</p>${KNOWLEDGE.history}` };
  if (leaf === 'copies') {
    const rows = a.copies.map((c) => `<li><code>${esc(c.name)}</code>: ${c.state === 'same' ? chip('giống ~/.claude', 'ok') : chip(c.state === 'missing' ? 'không có' : 'khác ~/.claude', 'warn')}</li>`).join('');
    const model = a.settings?.model && map.global.settings?.model && a.settings.model !== map.global.settings.model
      ? `<p class="sm-warn">Ví dụ: model ở account này là <code>${esc(a.settings.model)}</code>, ở <code>~/.claude</code> là <code>${esc(map.global.settings.model)}</code>.</p>` : '';
    return { title: 'Bản copy', html: `<ul class="sm-facts">${rows}</ul>${model}${KNOWLEDGE.copies}` };
  }
  const links = a.isDefault
    ? `<p>Account mặc định: chính là ${path(a.configDir)}.</p>`
    : `<ul class="sm-facts">${a.shared.map((s) => `<li><code>${esc(s.name)}/</code>: ${s.kind === 'junction' ? chip('junction → ~/.claude', 'ok') : chip(s.kind === 'missing' ? 'chưa link' : 'thư mục riêng', 'warn')}</li>`).join('')}</ul>`;
  return {
    title: name,
    html: `<p>${esc(a.email || '')}</p><p>Thư mục config: ${path(a.configDir)}${a.isDefault ? ' (mặc định, không cần biến)' : ` → <code>CLAUDE_CONFIG_DIR</code>`}</p>
      <p>State: ${path(a.stateFile)}</p>${section('Liên kết với global', links)}${KNOWLEDGE.account}`,
  };
}

function globalDetails(map, leaf) {
  const g = map.global;
  const known = {
    claudeMd: () => ({ title: 'CLAUDE.md (global)', html: `${instructionsFile(g.claudeMd)}` }),
    settings: () => ({ title: 'settings.json (global)', html: `${settingsSummary(g.settings)}` }),
    skills: () => ({
      title: `Skills global · ${g.skills.length}`,
      html: `<p>${path(`${g.claudeDir}\\skills\\`)} · dùng được ở <b>mọi dự án</b>, mọi account dùng chung qua junction.</p>${itemList(g.skills)}
        ${section('Thư mục bị bỏ qua (không có SKILL.md)', g.ignoredSkillDirs.length ? `<p>${g.ignoredSkillDirs.map((n) => `<code>${esc(n)}</code>`).join(', ')}</p>` : '')}`,
    }),
    synced: () => ({ title: `Skills claude.ai · ${g.syncedSkills.length}`, html: `<p>${path(`${g.claudeDir}\\skills\\synced\\`)}</p>${itemList(g.syncedSkills)}${KNOWLEDGE.synced}` }),
    plugins: () => ({ title: 'Plugins', html: `${itemList(g.plugins.map((p) => ({ name: p.name, description: `v${p.version || '?'} · scope ${p.scope || '?'}` })))}` }),
    agents: () => ({ title: 'Agents (global)', html: `${itemList(g.agents)}` }),
    rules: () => ({ title: 'Rules (global)', html: `${itemList(g.rules.map((r) => ({ name: r.name, description: r.pathScoped ? 'theo đường dẫn (paths:)' : 'luôn nạp' })))}` }),
    commands: () => ({ title: 'Commands (global)', html: `${itemList(g.commands)}` }),
    hooks: () => ({ title: 'Hooks (global)', html: `${settingsSummary(g.settings)}` }),
    unused: () => ({ title: 'Chưa dùng ở global', html: `${KNOWLEDGE.unused}${mechanismCardHtml('agents', { withStages: false })}${mechanismCardHtml('rules', { withStages: false })}${mechanismCardHtml('hooks', { withStages: false })}` }),
  };
  return known[leaf]?.() || { title: 'Global · ~/.claude', html: `<p>${path(g.claudeDir)}</p>${KNOWLEDGE.global}` };
}

/** What actually applies when running `claude` in this project. */
function effectiveProject(map, p) {
  const collisions = skillCollisions(p, map.global);
  const won = new Set(collisions.filter((c) => c.withPersonal).map((c) => c.name));
  const skillRows = [
    ...map.global.skills.map((s) => ({ name: s.name, from: 'Global', note: won.has(s.name) ? 'thắng bản dự án cùng tên' : '' })),
    ...p.skills.map((s) => ({ name: s.name, from: 'Dự án', note: won.has(s.name) ? 'BỊ ĐÈ bởi bản global' : '' })),
  ];
  const skills = `<table class="sm-table"><tr><th>/skill</th><th>Nguồn</th></tr>${skillRows.map((r) => `<tr class="${r.note.startsWith('BỊ') ? 'is-warn' : ''}"><td>${esc(r.name)}${r.note ? `<span class="sm-note">${esc(r.note)}</span>` : ''}</td><td>${r.from}</td></tr>`).join('')}</table>
    <p class="muted">+ ${map.global.syncedSkills.length} skill claude.ai, + skill của ${map.global.plugins.length} plugin.</p>`;
  const instructions = [
    map.global.claudeMd && `${path(map.global.claudeMd.path)} (global)`,
    ...p.ancestorInstructions.map((f) => `${path(f)} (thư mục cha)`),
    p.claudeMd && `${path(p.claudeMd.path)} (dự án)`,
    p.claudeLocalMd && `${path(p.claudeLocalMd.path)} (cá nhân)`,
    !p.claudeMd && !p.claudeLocalMd && p.agentsMd && `${path(p.agentsMd.path)} (vì không có CLAUDE.md)`,
  ].filter(Boolean);
  const settingsLayers = [
    p.settingsLocal && `${path(p.settingsLocal.path)}: ${esc(p.settingsLocal.keys.join(', '))}`,
    p.settings && `${path(p.settings.path)}: ${esc(p.settings.keys.join(', '))}`,
    map.global.settings && `${path(map.global.settings.path)}: ${esc(map.global.settings.keys.join(', '))}`,
  ].filter(Boolean);
  const perAccount = p.accounts.map((a) => {
    const acc = map.accounts.find((x) => x.id === a.id);
    const mcp = [...(acc?.mcpServers || []), ...a.mcpServers, ...p.mcpServers];
    return `<li><b>${esc(accountName(map, a.id))}</b>: ${a.trusted ? chip('đã trust', 'ok') : chip('chưa trust', 'warn')} · MCP: ${mcp.length ? esc([...new Set(mcp)].join(', ')) : 'không có'}</li>`;
  }).join('');
  const memory = p.memory?.shared
    ? `<p>Dùng chung: ${path(p.memory.sharedDir)} · ${p.memory.sharedFiles} file</p>`
    : `<p>Riêng từng account: ${p.memory ? p.memory.accounts.map((a) => `${esc(a.email || a.id)} (${a.files} file)`).join(', ') : '—'}</p>`;
  return section('Hướng dẫn được nạp (theo thứ tự, nối lại)', `<ol class="sm-facts">${instructions.map((i) => `<li>${i}</li>`).join('')}</ol>`)
    + section(`Skills gọi được · ${skillRows.length - won.size}`, skills)
    + section('Settings (trên thắng dưới, danh sách gộp)', `<ol class="sm-facts">${settingsLayers.map((s) => `<li>${s}</li>`).join('')}</ol>`)
    + section('Theo từng account', `<ul class="sm-facts">${perAccount}</ul>`)
    + section('Auto memory', memory);
}

function projectDetails(map, index, leaf) {
  const p = map.projects[index];
  if (!p) return null;
  const known = {
    claudeMd: () => ({ title: 'CLAUDE.md (dự án)', html: `${instructionsFile(p.claudeMd)}` }),
    claudeLocalMd: () => ({ title: 'CLAUDE.local.md', html: `${instructionsFile(p.claudeLocalMd)}${KNOWLEDGE.claudeLocalMd}` }),
    agentsMd: () => ({ title: 'AGENTS.md', html: `${instructionsFile(p.agentsMd)}${KNOWLEDGE.agentsMd}` }),
    skills: () => {
      const collisions = skillCollisions(p, map.global);
      const warn = collisions.length
        ? `<div class="sm-warn"><b>Trùng tên với global:</b> ${collisions.map((c) => `<code>/${esc(c.name)}</code>`).join(', ')}. Khi gõ lệnh, bản <b>global</b> chạy, bản của dự án bị bỏ qua.</div>` : '';
      return { title: `Skills của ${p.name} · ${p.skills.length}`, html: `<p>${path(`${p.claudeDir}\\skills\\`)} · <b>chỉ</b> dùng được khi chạy claude trong dự án này.</p>${warn}${itemList(p.skills)}` };
    },
    agents: () => ({ title: 'Agents (dự án)', html: `${itemList(p.agents)}` }),
    rules: () => ({ title: 'Rules (dự án)', html: `${itemList(p.rules.map((r) => ({ name: r.name, description: r.pathScoped ? 'theo đường dẫn (paths:)' : 'luôn nạp' })))}` }),
    commands: () => ({ title: 'Commands (dự án)', html: `${itemList(p.commands)}` }),
    settings: () => ({ title: 'settings.json (team)', html: `${settingsSummary(p.settings)}` }),
    settingsLocal: () => ({ title: 'settings.local.json (cá nhân)', html: `${settingsSummary(p.settingsLocal)}` }),
    mcp: () => ({ title: '.mcp.json', html: `${itemList(p.mcpServers.map((n) => ({ name: n })))}${KNOWLEDGE.mcpProject}` }),
    memory: () => ({ title: 'Memory chung', html: `<p>${path(p.memory.sharedDir)} · ${p.memory.sharedFiles} file</p>${KNOWLEDGE.memory}` }),
  };
  return known[leaf]?.() || { title: p.name, html: `<p>${path(p.dir)}</p>${KNOWLEDGE.project}${effectiveProject(map, p)}` };
}

/** ref = node id ("account:a:mcp", "global:skills", "project:3", …) or null for the intro. */
export function nodeDetails(map, ref) {
  const [kind, id, leaf] = String(ref || '').split(':');
  if (kind === 'account') {
    const a = map.accounts.find((x) => x.id === id);
    if (a) return accountDetails(map, a, leaf);
  }
  if (kind === 'global') return globalDetails(map, id);
  if (kind === 'project') return projectDetails(map, Number(id), leaf) || null;
  if (kind === 'projects') return { title: 'Dự án', html: KNOWLEDGE.projects };
  if (kind === 'others') return { title: `Dự án chỉ dùng global · ${map.globalOnlyProjects.length}`, html: `${KNOWLEDGE.others}<ul class="sm-facts">${map.globalOnlyProjects.map((p) => `<li>${path(p)}</li>`).join('')}</ul>` };
  return { title: 'Cách đọc sơ đồ', html: KNOWLEDGE.intro };
}
