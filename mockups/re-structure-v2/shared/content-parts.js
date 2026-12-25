// Text-heavy content that is the same in every version (turns, file, tree, harness, finder results, switch steps).
// Only semantic markup: each version styles it and decides where it goes. Exposes window.Parts.
(function () {
  const { esc, answer } = H;

  /** One turn: prompt verbatim, tool lines, Claude's Markdown. "Fork from here" on every turn except the last. */
  function turn(t, last) {
    const tools = t.tools
      .map((x) => `<li><b>${esc(x.kind)}</b><span>${esc(x.target)}</span>${x.diff ? `<em>${esc(x.diff)}</em>` : ''}${x.result ? `<em>${esc(x.result)}</em>` : ''}</li>`)
      .join('');
    return `<article class="turn" data-turn="${t.n}" data-in>
      <header><b>Turn ${t.n}</b><time>${t.at}</time>${last ? '' : `<button class="btn quiet" data-act="fork" data-n="${t.n}">${icon('branch')}Fork from here</button>`}</header>
      <p class="prompt">${esc(t.prompt)}</p>
      <ul class="tools">${tools}</ul>
      <div class="answer">${answer(t.answer)}</div>
    </article>`;
  }
  const turns = () => CAD.turns.map((t, i) => turn(t, i === CAD.turns.length - 1)).join('');

  /** Very small highlighter for the sample file (comments, strings, keywords). */
  function hl(line) {
    if (/^\s*\/\//.test(line)) return `<i class="cm">${esc(line)}</i>`;
    return esc(line)
      .replace(/(&#39;.*?&#39;|`.*?`)/g, '<i class="st">$1</i>')
      .replace(/\b(import|type|from|export|class|readonly|constructor|async|await|const|if|return|null|true|false)\b(?![^<]*<\/i>)/g, '<i class="kw">$1</i>');
  }
  const file = () => `<ol class="file">${CAD.openFile.lines.map((l) => `<li><code>${hl(l) || ' '}</code></li>`).join('')}</ol>`;

  const tree = () =>
    `<ul class="tree" role="tree">${CAD.tree
      .map(
        (n) => `<li role="treeitem" style="--d:${n.depth}" class="${n.type}${n.selected ? ' sel' : ''}" ${n.selected ? 'aria-selected="true"' : ''} tabindex="0">${icon(n.type === 'dir' ? (n.open ? 'folderOpen' : 'folder') : 'file')}<span>${esc(n.name)}</span>${n.tag ? '<em>Claude</em>' : ''}</li>`,
      )
      .join('')}</ul>`;

  const preview = () => `<ol class="file">${CAD.harnessPreview.lines.map((l) => `<li><code>${/^#/.test(l) ? `<i class="kw">${esc(l)}</i>` : esc(l) || ' '}</code></li>`).join('')}</ol>`;

  /** Ctrl K: accounts, projects, conversations, actions; no-diacritics match. */
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const items = () => [
    ...CAD.projects.filter((p) => !p.missing).map((p) => ({ kind: 'Project', icon: 'folder', title: p.name, sub: p.last, go: 'conversations', place: 'projects' })),
    ...CAD.accounts.map((a) => ({ kind: 'Account', icon: 'user', title: a.name, sub: a.email, go: 'accounts', place: 'accounts' })),
    ...CAD.conversations.slice(0, 6).map((c) => ({ kind: 'Conversation', icon: 'chat', title: c.title, sub: `${c.project} · ${c.at}`, go: 'conversations', place: 'conversations' })),
    { kind: 'Action', icon: 'swap', title: 'Switch account', sub: 'closes every Claude Code process', go: 'switch', place: 'accounts' },
    { kind: 'Action', icon: 'chart', title: 'Token usage', sub: 'today, 7 days, 30 days', go: 'usage', place: 'usage' },
    { kind: 'Action', icon: 'lock', title: 'Lock', sub: 'Windows Hello to come back', go: 'lock', place: 'home' },
  ];
  const find = (q) => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return items().filter((i) => words.every((w) => plain(`${i.kind} ${i.title} ${i.sub}`).includes(w))).slice(0, 8);
  };
  const results = (list, sel = 0) =>
    list.length
      ? list.map((i, n) => `<button class="res" role="option" data-n="${n}" aria-selected="${n === sel}">${icon(i.icon)}<b>${esc(i.title)}</b><span>${esc(i.sub)}</span><em>${i.kind}</em></button>`).join('')
      : '<p class="none">No match</p>';

  /** Wires an input + list: typing filters, ↑ ↓ choose, Enter opens. onPick(item) also sees every selection change. */
  function finder(root, { onSelect } = {}) {
    const input = root.querySelector('input'), box = root.querySelector('[role=listbox]');
    let list = find(''), sel = 0;
    const draw = () => { box.innerHTML = results(list, sel); onSelect?.(list[sel], list); };
    const open = (i) => i && Mock.go(i.go);
    input.oninput = () => { list = find(input.value); sel = 0; draw(); };
    input.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % (list.length || 1); draw(); }
      if (e.key === 'Enter') { e.preventDefault(); open(list[sel]); }
    };
    box.onclick = (e) => { const b = e.target.closest('.res'); if (b) open(list[+b.dataset.n]); };
    draw();
    input.focus({ preventScroll: true });
  }

  const processes = () => CAD.running.map((p) => `<li><b>${esc(p.label)}</b><span>${esc(p.kind)}</span><span>since ${p.since}</span><code>${p.pid}</code></li>`).join('');
  /** The real saga of a switch, for the chosen target. */
  const switchSteps = (from, to) => [`Close ${CAD.running.length} Claude Code processes`, 'Snapshot ~/.claude (journal)', `Move ${from.name} token to its vault`, `Move ${to.name} token to ~/.claude`, `Verify ${to.email}`];

  /** Buttons whose popup is not drawn in this mockup answer with what the app would do. */
  const SAY = {
    open: 'Opens a terminal with Claude Code here', resume: 'Resumes this conversation in a terminal', fork: 'Creates a new conversation up to this turn',
    copy: 'Forks the whole conversation', connect: 'Opens the Claude login', reconnect: 'Opens the login; must be the same account', start: 'Sends "Hi" so the 5-hour window starts',
    logout: 'Signs this account out', remove: 'Asks for Windows Hello, then removes', add: 'Opens the Windows folder picker', vscode: 'Opens in VS Code', explorer: 'Opens in Explorer',
    path: 'Path copied', refresh: 'Reads /usage again', star: 'Starred', hide: 'Hidden from the list', edit: 'Rename, colour, pin, folder', settings: 'Terminal: PowerShell or Windows Terminal',
  };
  addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b && SAY[b.dataset.act]) Motion.toast(SAY[b.dataset.act]);
  });
  addEventListener('click', (e) => {
    const b = e.target.closest('[data-switch]');
    if (b) { CAD.switchTarget = b.dataset.switch; Mock.go('switch'); }
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'm' && !e.target.closest('input') && !e.ctrlKey && !e.metaKey) Motion.toggle(); });

  window.Parts = { turns, file, tree, preview, finder, processes, switchSteps, plain };
})();
