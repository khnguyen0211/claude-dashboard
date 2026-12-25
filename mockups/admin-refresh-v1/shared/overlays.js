// The two popups every version draws with its own tokens: switch account (the owner sees every process that will close
// first: AGENTS.md rule 4) and Ctrl K. Exposes window.Overlays.
(function () {
  const { esc } = H;
  let target = 'team';
  const to = () => CAD.accounts.find((a) => a.id === target && a.state === 'ready') || CAD.accounts.find((a) => a.state === 'ready');

  function switchBox() {
    const a = H.active(), b = to(), alive = P.running().length > 0;
    const side = (x, label, cls) => `<div class="who ${cls}"><small>${label}</small><b>${esc(x.name)}</b><span>${esc(x.email)}</span>${P.pair(x)}</div>`;
    return `<section class="dlg" role="dialog" aria-modal="true" aria-label="${_('Switch account', 'Đổi account')}"><header><h2>${_('Switch account', 'Đổi account')}</h2><span class="sp"></span>${P.iconBtn('data-close', 'x', _('Close', 'Đóng'))}</header>
      <div class="swap">${side(a, _('In use now', 'Đang dùng'), 'from')}<div class="wire" aria-hidden="true"><i></i><em>${icon('key')}</em></div>${side(b, _('Next', 'Chuyển sang'), 'to')}</div>
      <h3>${alive ? _(`${CAD.running.length} Claude Code processes will close`, `${CAD.running.length} tiến trình Claude Code sẽ đóng`) : _('No Claude Code process is running', 'Không có tiến trình Claude Code nào')}</h3>
      ${alive ? `<ul class="procs">${CAD.running.map((p) => `<li><code>${p.pid}</code><span>${esc(p.label)}</span><span class="mut">${p.kind}</span><span class="mut">${_('since', 'từ')} ${p.since}</span></li>`).join('')}</ul>` : ''}
      <footer><span class="mut">${_('Conversations stay on disk.', 'Conversation vẫn còn trên máy.')}</span><span class="sp"></span><button class="btn" data-close><span>${_('Cancel', 'Huỷ')}</span></button><button class="btn pri" data-switch-go><span>${alive ? _('Close them and switch', 'Đóng hết và chuyển') : _('Switch', 'Chuyển')}</span></button></footer></section>`;
  }
  /** The processes leave one by one, the key travels, the two names trade places. */
  function runSwitch() {
    const box = document.querySelector('.dlg'), b = to(), step = Mock.motion() ? 240 : 0, items = [...box.querySelectorAll('.procs li')];
    box.classList.add('busy');
    box.querySelector('[data-switch-go]').disabled = true;
    items.forEach((li, i) => setTimeout(() => li.classList.add('gone'), i * step));
    setTimeout(() => box.classList.add('go'), items.length * step + step);
    setTimeout(() => {
      CAD.switchTo(b.id);
      P.st.pick = b.id;
      Mock.close();
      App.toast(_(`${b.name} is now in use on this machine`, `Cả máy đang dùng ${b.name}`));
    }, items.length * step + step * 5);
  }

  let q = '';
  function hits() {
    const all = [...P.MENU().map(([k, ic, l]) => ({ ic, l, s: _('Page', 'Trang'), go: k })), ...CAD.projects.filter((p) => !p.missing).map((p) => ({ ic: 'folder', l: p.name, s: 'Project', go: 'projects' })), ...CAD.conversations.map((c) => ({ ic: 'chat', l: c.title, s: c.project, row: c.id }))];
    return all.filter((x) => x.l.toLowerCase().includes(q.toLowerCase())).slice(0, 9);
  }
  const list = () => hits().map((x, i) => `<button role="option" class="${i ? '' : 'on'}" ${x.row ? `data-row="${x.row}"` : `data-go="${x.go}"`}>${icon(x.ic)}<span>${esc(x.l)}</span><small>${x.s}</small></button>`).join('') || `<p class="empty">${_('Nothing found', 'Không tìm thấy')}</p>`;
  const commandBox = () => { q = ''; return `<section class="dlg cmd" role="dialog" aria-modal="true" aria-label="${_('Search', 'Tìm')}"><label>${icon('search')}<input data-cmd placeholder="${_('Page, project or conversation', 'Trang, project hoặc conversation')}" aria-label="${_('Search', 'Tìm')}"><kbd>Esc</kbd></label><div class="res" role="listbox">${list()}</div></section>`; };

  addEventListener('input', (e) => { if (e.target.matches('[data-cmd]')) { q = e.target.value; document.querySelector('.res').innerHTML = list(); } });
  addEventListener('keydown', (e) => {
    if (!e.target.matches?.('[data-cmd]')) return;
    const all = [...document.querySelectorAll('.res button')], i = all.findIndex((x) => x.classList.contains('on')), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && all.length) { e.preventDefault(); all[i].classList.remove('on'); all[(i + d + all.length) % all.length].classList.add('on'); }
    if (e.key === 'Enter') all[i]?.click();
  });
  addEventListener('click', (e) => {
    const use = e.target.closest('[data-use]');
    if (use) { target = use.dataset.use; Mock.go('switch'); }
    if (e.target.closest('[data-switch-go]')) runSwitch();
  });
  window.Overlays = { switch: switchBox, command: commandBox };
})();
