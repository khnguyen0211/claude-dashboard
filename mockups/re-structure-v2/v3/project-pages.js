// Projects and the open project in v3: 1 dot = 1 turn. Opening a conversation = its dots leave the group and become the
// rail beside the text. Also the switch (tokens are two dots that really change place) and Ctrl K.
(function () {
  const { esc, convsOf, tailPath, active, account } = H;
  const { st, head, btn, convTile, turnsSlot } = Units;
  const { slot } = Swarm;

  function projects() {
    const title = `${CAD.projects.length} projects`, opts = [['project', 'project'], ['day', 'day']];
    const add = btn('add', 'plus', 'Add a project', 'pri');
    if (st.projects === 'day') {
      const days = [...new Set(CAD.conversations.map((c) => c.day))].sort((a, b) => Math.max(...CAD.conversations.filter((c) => c.day === b).map((c) => c.t)) - Math.max(...CAD.conversations.filter((c) => c.day === a).map((c) => c.t)));
      return `${head(title, '1 dot = 1 turn', 'projects', opts, add)}<div class="bydays">${days.map((d) => `<section><h2>${d}</h2>${CAD.conversations.filter((c) => c.day === d).map((c) => `<div class="in"><em>${c.project}</em>${convTile(c, 10)}</div>`).join('')}</section>`).join('')}</div>`;
    }
    return `${head(title, '1 dot = 1 turn', 'projects', opts, add)}<div class="prows">${CAD.projects.map((p) => `<section class="prow ${p.missing ? 'missing' : ''}"><div class="pn"><button data-go="${p.missing ? 'projects' : 'conversations'}"><b>${esc(p.name)}</b></button><small title="${esc(p.path)}">${esc(tailPath(p.path, 1))}</small><small>${p.branch ? icon('branch') + esc(p.branch) : 'no git'} · ${p.last}</small></div>
        <div class="tiles">${p.missing ? `<p class="lost">This folder moved or was deleted. ${btn('edit', 'folder', 'Fix the path')}</p>` : convsOf(p.id).map((c) => convTile(c)).join('') || '<p class="lost">No conversation yet.</p>'}</div>
        <div class="acts">${p.missing ? '' : btn('open', 'plus', 'New')}<button class="btn icon" data-act="edit" aria-label="Edit ${esc(p.name)}">${icon('more')}</button></div></section>`).join('')}</div>`;
  }

  const TABS = [['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']];
  function phead(tab, unit) {
    return `<div class="head ph"><h1>sample-app</h1><nav class="tabs" aria-label="Project">${TABS.map(([r, l]) => `<button data-go="${r}" ${r === tab ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><p class="unit"><i></i>${unit}</p><div class="acts">${btn('vscode', 'vscode', 'VS Code')}${btn('explorer', 'external', 'Explorer')}${btn('open', 'plus', 'New', 'pri')}</div></div>`;
  }

  function conversations() {
    const cs = convsOf('sample-app'), c = H.conversation(st.conv), first = c.turns - CAD.turns.length;
    const strip = cs.map((x) => `<button class="tile ${x.id === c.id ? 'cur' : ''}" data-conv="${x.id}" title="${esc(x.title)}">${x.id === c.id ? '<span class="hole">open below</span>' : turnsSlot(x, 9)}<span><b>${esc(x.title)}</b><small>${x.running ? '<em>running</em> · ' : ''}${x.day === 'Today' ? x.at : x.day} · ${x.turns}${x.starred ? icon('star', 'st') : ''}</small></span></button>`).join('');
    const rail = Array.from({ length: c.turns }, (_, i) => `<button class="${c.id === 'c1' && i >= first ? 'has' : ''}" data-seg="${i + 1}" aria-label="Turn ${i + 1}"><i class="d" data-k="${c.id}" data-n="1" data-i="${i}" data-c="${c.running ? 'live' : 'ink'}" data-cols="1"></i><span>${i + 1}</span></button>`).join('');
    return `${phead('conversations', '1 dot = 1 turn')}<div class="strip" data-scrollx><label class="find">${icon('search')}<input placeholder="Find" aria-label="Find a conversation"></label>${strip}</div>
      <div class="read"><div class="rail" role="group" aria-label="Turns">${rail}</div><article class="text"><h2>${esc(c.title)}</h2>${c.id === 'c1' ? `<button class="btn older" data-act="refresh-older">${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : `<p class="lost">Turns of this conversation are not sampled in the mockup. <button class="btn" data-conv="c1">Open the sampled one</button></p>`}</article>
        <aside class="side"><div class="acts">${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork all')}${btn('star', 'star', 'Star')}${btn('hide', 'eye', 'Hide')}</div><dl><dt>Last</dt><dd>${c.day} ${c.at}</dd><dt>Branch</dt><dd>${c.branch}</dd><dt>From</dt><dd>${c.source}</dd><dt>State</dt><dd>${c.running ? 'running' : 'idle'}</dd>${c.branchedFrom ? `<dt>Forked</dt><dd>after turn ${c.branchedFrom.turn}</dd>` : ''}</dl></aside></div>`;
  }

  /** The open file also as its silhouette: 1 dot = 4 characters. */
  function source() {
    const shape = CAD.openFile.lines.map((l, i) => { const ind = Math.floor((l.length - l.trimStart().length) / 4), n = Math.ceil(l.trim().length / 4); return `<div style="--ind:${ind}">${n ? slot(`ln${i}`, n, n, /^\s*\/\//.test(l) ? 'off' : 'ink', `data-cols="${n}"`) : ''}</div>`; }).join('');
    return `${phead('source', '1 dot = 4 characters')}<div class="read src"><div class="tcol">${Parts.tree()}</div><article class="text code"><h2>${CAD.openFile.path}</h2>${Parts.file()}</article><aside class="side"><div class="acts">${btn('vscode', 'vscode', 'Open in VS Code')}${btn('path', 'copy', 'Copy path')}</div><p>${CAD.openFile.size}, read only</p><div class="shape">${shape}</div></aside></div>`;
  }
  function harness() {
    let n = 0;
    const groups = CAD.harness.map((g) => `<section><h3>${g.group}</h3>${g.items.map((i) => `<button class="${i.name === 'CLAUDE.md' ? 'cur' : ''}">${slot(`hf${n++}`, 1, 1, i.name === 'CLAUDE.md' ? 'live' : 'ink', 'data-cols="1"')}<b>${esc(i.name)}</b><span>${esc(i.meta)}</span></button>`).join('')}</section>`).join('');
    return `${phead('harness', '1 dot = 1 file Claude Code loads')}<div class="read har"><div class="tcol files">${groups}</div><article class="text code"><h2>${CAD.harnessPreview.name}</h2><p class="lost">Claude Code reads this in every session of the project.</p>${Parts.preview()}</article><aside class="side"><div class="acts">${btn('vscode', 'vscode', 'Open in VS Code')}</div></aside></div>`;
  }

  const box = document.getElementById('overlay');
  let timers = [];
  const wait = (f, ms) => timers.push(setTimeout(f, ms));
  /** where = place of each token dot: 'machine' | 'from' | 'to' (its own vault) */
  function switchHtml(from, to, w, procs, step) {
    const tok = (id, place) => (w[id] === place ? `<span class="tk">${slot(`token-${id}`, 1, 1, 'live', 'data-cols="1" data-r="0.94"')}<b>${account(id).name}</b></span>` : '<span class="tk none"></span>');
    const vault = (a, side) => `<section class="vlt"><h2>${esc(a.name)}’s vault</h2>${tok(a.id, side)}<p>${esc(a.email)}<br>S ${a.session ? a.session.percent + '%' : '—'} &nbsp; W ${a.week.percent}%</p></section>`;
    const ready = CAD.accounts.filter((a) => a.state === 'ready');
    return `<section class="sw" role="dialog" aria-modal="true" aria-label="Switch account"><div class="head"><h1>${step < 0 ? `Use ${esc(to.name)} on this machine` : step > 4 ? `${esc(to.name)} is active` : 'Switching'}</h1><p class="unit"><i></i>The large dots are the tokens. Each is in one place only.</p></div>
      <div class="trio">${vault(from, 'from')}<section class="mach"><h2>~/.claude, this machine</h2><div class="hold">${tok(from.id, 'machine')}${tok(to.id, 'machine')}</div><div class="pr">${procs ? CAD.running.slice(0, procs).map((p) => `<span>${slot(`pid${p.pid}`, 1, 1, 'ink', 'data-cols="1" data-live')}${esc(p.label)}, ${p.kind}, since ${p.since}</span>`).join('') : '<span>No Claude Code process</span>'}</div></section>${vault(to, 'to')}</div>
      <ol class="steps">${Parts.switchSteps(from, to).map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'doing' : ''}">${esc(s)}</li>`).join('')}</ol>
      <footer>${step < 0 ? `<div class="pickto">${ready.map((a) => `<button data-switch="${a.id}" aria-pressed="${a === to}">${a.name}</button>`).join('')}</div><button class="btn" data-close>Cancel</button><button class="btn pri" id="do-switch">${icon('swap')}Close ${CAD.running.length} processes and switch</button>` : ''}</footer></section>`;
  }
  function openSwitch() {
    const from = active(), t = account(CAD.switchTarget), to = t && t.state === 'ready' ? t : CAD.accounts.find((a) => a.state === 'ready');
    const show = (w, procs, step) => { box.innerHTML = switchHtml(from, to, w, procs, step); Swarm.arrange(box, { calm: true }); };
    const w0 = { [from.id]: 'machine', [to.id]: 'to' };
    show(w0, 3, -1);
    const b = document.getElementById('do-switch');
    b.focus({ preventScroll: true });
    b.onclick = () => {
      const ms = Motion.on() ? 1050 : 40;
      const seq = [() => { show(w0, 3, 0); [2, 1, 0].forEach((n, i) => wait(() => show(w0, n, 0), ms * 0.2 * (i + 1))); }, () => show(w0, 0, 1), () => show({ [from.id]: 'from', [to.id]: 'to' }, 0, 2), () => show({ [from.id]: 'from', [to.id]: 'machine' }, 0, 3), () => show({ [from.id]: 'from', [to.id]: 'machine' }, 0, 4)];
      seq.forEach((f, i) => wait(f, i * ms));
      wait(() => { CAD.switchTo(to.id); st.account = to.id; Motion.toast(`${to.name} is now active on this machine`); Mock.go('home'); }, seq.length * ms);
    };
  }
  function openCommand() {
    box.innerHTML = `<div class="veil" data-close></div><section class="cmd" role="dialog" aria-modal="true" aria-label="Find"><label class="find">${icon('search')}<input placeholder="Project, account, conversation, action" aria-label="Find"></label><div role="listbox" class="results" aria-label="Results"></div><footer><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></footer></section>`;
    Parts.finder(box, {
      // every result keeps one dot; typing sends the freed dots to the results that stay
      onSelect(sel, list) {
        box.querySelectorAll('.res').forEach((r, i) => { r.querySelector('svg').outerHTML = slot(`res-${list[i].kind}-${list[i].title}`.replace(/"/g, ''), 1, 1, list[i] === sel ? 'live' : 'ink', 'data-cols="1"'); });
        Swarm.arrange(box, { calm: true });
      },
    });
  }
  function close() { timers.forEach(clearTimeout); timers = []; box.innerHTML = ''; }
  window.ProjectPages = { projects, conversations, source, harness, openSwitch, openCommand, close };
})();
