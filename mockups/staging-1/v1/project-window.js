// v11 "TTY" — window 4:sample-app: a head pane whose title holds the sub-tabs (conversations | source | harness |
// terminal soon), then Conversations (day list + pager reading c1 like a shell session), Source (tree output +
// bat-like viewer) or Harness (ls-style grouped .claude listing + CLAUDE.md preview).
(function () {
  const { esc } = H;
  const { key, pane, hlTs, hlMd, treePrefix } = TTY;
  const P = () => H.project('sample-app');

  function head(tab) {
    const p = P();
    const tabs = [['conversations', 'conversations'], ['source', 'source'], ['harness', 'harness']]
      .map(([r, l]) => `<button type="button" class="ptab" data-go="${r}" ${tab === r ? 'aria-current="page"' : ''}>${l}</button>`)
      .join('');
    const titleHtml = `<span class="tt">${esc(p.name)}</span><span class="ptabs" role="tablist" aria-label="Project tabs">${tabs}<span class="ptab soon" aria-disabled="true">terminal <i>soon</i></span></span>`;
    const body = `<div class="phead"><span class="path">${esc(p.path)}</span><span class="dim">branch</span> <span class="path">${esc(p.branch)}</span><span class="run"><span class="dot"></span>${p.running} running</span><span class="dim">last ${esc(p.last)}</span>
      <span class="phk">${key('o|pen claude here', 'data-act="open"', 'pri')}${key('enter| resume', 'data-act="resume"')}${key('2| projects', 'data-go="projects"')}</span></div>`;
    return pane({ id: 'head', title: p.name, titleHtml, body, cls: 'p-head' });
  }

  /* ----- conversations ----- */
  function convList() {
    const groups = H.byDay(H.convsOf('sample-app'));
    const body = groups
      .map(
        (g) => `<div class="lbl"><b>${esc(g.day.toLowerCase())}</b> ${g.items.length}</div>${g.items
          .map(
            (c) => `<button type="button" class="tr tr2 ${c.id === CAD.openConversation ? 'cur' : ''}" data-conv="${c.id}">
            <span class="cmk">${SysWin.starMark(c)}${c.running ? '<span class="run"><span class="dot"></span></span>' : ''}</span>
            <span>${esc(c.title)}<span class="l2">${esc(c.at)} · ${c.turns} turns · ${esc(c.source)}${c.branch !== 'develop' ? ` · <span class="path">${esc(c.branch)}</span>` : ''}${c.branchedFrom ? ` · fork @${c.branchedFrom.turn}` : ''}</span></span></button>`
          )
          .join('')}`
      )
      .join('');
    return pane({ id: 'list', title: 'conversations', count: H.convsOf('sample-app').length, body: `<div class="tbl" style="--cols: 4ch minmax(0,1fr)">${body}</div>`, keys: key('enter| read') + key('r|esume', 'data-act="resume"') + key('*| star', 'data-act="star"') + key('/| find', 'data-go="command"'), cls: 'p-list' });
  }

  function answerHtml(blocks) {
    return blocks
      .map((b) => (b.code ? `<pre class="code" data-lang="${esc(b.code)}"><span class="lang">${esc(b.code)}</span><code>${b.text.split('\n').map((l) => hlTs(l)).join('\n')}</code></pre>` : H.answer([b])))
      .join('');
  }

  function pager() {
    const c = H.conversation(CAD.openConversation);
    const turns = CAD.turns
      .map(
        (t) => `<article class="turn" aria-label="Turn ${t.n}">
        <div class="t-rule"><span>turn ${t.n} · ${esc(t.at)}</span><span class="t-k">${key('f|ork from here', `data-act="fork" data-turn="${t.n}"`)}${key('c|opy', 'data-act="copy"')}</span></div>
        <p class="t-prompt"><span class="g">❯</span><span>${esc(t.prompt)}</span></p>
        <div class="t-tools">${t.tools.map((x) => `<div class="tool"><span class="g">⏺</span><b>${esc(x.kind)}</b> <span class="${/^(Read|Edit|Write)$/.test(x.kind) ? 'path' : ''}">${esc(x.target)}</span>${x.diff ? ` <span class="diff">${esc(x.diff).replace(/(\+\d+)/, '<span class="add">$1</span>').replace(/(−\d+)/, '<span class="del">$1</span>')}</span>` : ''}${x.result ? `<span class="res"><span class="g2">⎿</span>${esc(x.result)}</span>` : ''}</div>`).join('')}</div>
        <div class="t-ans md">${answerHtml(t.answer)}</div>
      </article>`
      )
      .join('');
    const body = `<div class="pg">
      <div class="pg-meta"><span class="path">${esc(c.branch)}</span><span>${esc(c.source)}</span><span class="dim">via</span> ${esc(c.via)}<span class="run"><span class="dot"></span>running</span><span class="dim">last ${esc(c.at)}</span></div>
      <button type="button" class="earlier" data-act="earlier"><span class="acc">↑</span> ${CAD.olderTurns} earlier turns <span class="dim">· turns 1–${CAD.olderTurns}</span></button>
      ${turns}
      <div class="pg-end"><span class="dim">(END)</span> turn ${CAD.turns.at(-1).n} of ${c.turns}</div>
    </div>`;
    const keys = key('r|esume', 'data-act="resume"', 'pri') + key('f|ork from turn 18', 'data-act="fork"') + key('c|opy', 'data-act="copy"') + key('*| star', 'data-act="star"') + key('k|/j scroll') + `<span class="sp">${c.turns} turns · 3 shown</span>`;
    return pane({ id: 'pager', title: `${c.id} · ${c.title}`, count: `${c.turns} turns`, body, keys, cls: 'p-pager' });
  }

  function conversations() {
    return `<div class="wgrid w-proj">${head('conversations')}${convList()}${pager()}</div>`;
  }

  /* ----- source ----- */
  function treeRows() {
    const t = CAD.tree;
    const isLast = (i) => {
      for (let j = i + 1; j < t.length; j++) { if (t[j].depth < t[i].depth) return true; if (t[j].depth === t[i].depth) return false; }
      return true;
    };
    const lastAt = [];
    return t
      .map((e, i) => {
        const last = isLast(i);
        lastAt[e.depth] = last;
        const lines = [];
        for (let k = 0; k < e.depth; k++) lines.push(lastAt[k] ? 'blank' : 'pipe');
        return `<button type="button" class="tree-row ${e.selected ? 'cur' : ''}">${treePrefix(lines, last ? 'elbow' : 'tee')}<span class="nm ${e.type}">${esc(e.name)}</span>${e.tag ? `<span class="tag">${e.tag.toLowerCase()}</span>` : ''}</button>`;
      })
      .join('');
  }
  function source() {
    const f = CAD.openFile;
    const dirs = CAD.tree.filter((e) => e.type === 'dir').length, files = CAD.tree.length - dirs;
    const treeBody = `<div class="tree-root"><span class="path"><b>sample-app</b></span><span class="dim">/</span></div>${treeRows()}<div class="tree-sum dim">${dirs} directories, ${files} files shown</div>`;
    const lines = f.lines.map((l, i) => `<div class="vl"><span class="ln">${i + 1}</span><code>${hlTs(l) || ' '}</code></div>`).join('');
    const viewBody = `<div class="bat"><div class="bat-h"><span class="ln"></span><span>File: <b>${esc(f.path)}</b><span class="dim">  ${esc(f.size)}  ts</span></span></div>${lines}</div>`;
    return `<div class="wgrid w-proj">${head('source')}
      ${pane({ id: 'tree', title: 'tree', sub: 'read-only', count: `${CAD.tree.length}`, body: treeBody, keys: key('enter| open') + key('/| find', 'data-go="command"'), cls: 'p-list' })}
      ${pane({ id: 'viewer', title: f.path.split('/').pop(), sub: `${f.size} · ts`, count: `${f.lines.length} lines`, body: viewBody, keys: key('c|opy path', 'data-act="copy"') + key('o|pen claude here', 'data-act="open"') + '<span class="sp">read-only</span>', cls: 'p-pager' })}
    </div>`;
  }

  /* ----- harness ----- */
  const HPATH = { Instructions: './', Rules: '.claude/rules/', Skills: '.claude/skills/', Agents: '.claude/agents/', Commands: '.claude/commands/', Settings: '.claude/' };
  function harness() {
    const hp = CAD.harnessPreview;
    const ls = CAD.harness
      .map((g) => `<div class="lbl"><b>${esc(g.group.toLowerCase())}</b> <span class="path">${HPATH[g.group]}</span> ${g.items.length}</div>${g.items
        .map((it) => `<button type="button" class="tr ${it.name === hp.name ? 'cur' : ''}"><span class="dim">${/^\//.test(it.name) ? 'cmd' : /\.(md|json)$/.test(it.name) ? '-rw' : 'dir'}</span><span>${esc(it.name)}</span><span class="r dim">${esc(it.meta)}</span></button>`)
        .join('')}`)
      .join('');
    const src = hp.lines.map((l, i) => `<div class="vl"><span class="ln">${i + 1}</span><code>${hlMd(l) || ' '}</code></div>`).join('');
    const rendered = `<div class="md rendered"><h3>sample-app</h3><p>Shop backend (Node 24, TypeScript). Read README.md first.</p><h4>Rules</h4><ul><li>Never log payment tokens.</li><li>Tests first for bugs: <code>npm test -- &lt;file&gt;</code>.</li><li>Payments go through <code>src/payments/gateway.ts</code> only.</li></ul></div>`;
    const total = CAD.harness.reduce((n, g) => n + g.items.length, 0);
    return `<div class="wgrid w-proj">${head('harness')}
      ${pane({ id: 'ls', title: 'ls', sub: 'harness', count: total, body: `<div class="tbl" style="--cols: 4ch minmax(19ch,1fr) minmax(0,auto)">${ls}</div>`, keys: key('enter| preview') + key('/| find', 'data-go="command"'), cls: 'p-list' })}
      ${pane({ id: 'preview', title: hp.name, sub: CAD.harness[0].items[0].meta, body: `<div class="lbl"><b>source</b></div><div class="bat">${src}</div><div class="lbl"><b>rendered</b></div>${rendered}`, keys: key('c|opy', 'data-act="copy"') + '<span class="sp">read-only · loaded by Claude Code at start</span>', cls: 'p-pager' })}
    </div>`;
  }

  window.ProjWin = { conversations, source, harness };
})();
