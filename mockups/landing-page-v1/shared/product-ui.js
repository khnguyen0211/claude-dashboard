// The app's own screens as small live pieces. A page writes <div data-ui="now"></div>; the piece is drawn in the page's language, again when it
// changes. "Use" works here too: UI.use(id) hands the light over, and every scene that listens does the same.
(() => {
  const icon = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    term: icon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m7.500 10 2.500 2-2.500 2M12.500 15h4"/>'),
    play: icon('<path d="M8 5.500v13l10-6.500z"/>'),
    swap: icon('<path d="M4 8.500h15M15.500 5 19 8.500 15.500 12M20 15.500H5M8.500 12 5 15.500 8.500 19"/>'),
    file: icon('<path d="M7 3.500h7l4 4v13H7zM14 3.500v4h4"/>'),
    dir: icon('<path d="M3.500 6.500h6l2 2.500h9v10h-17z"/>'),
    copy: icon('<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 5.500h-9a2 2 0 0 0-2 2v9"/>'),
  };
  const accounts = [
    { id: 'work', name: 'Work', email: 'work.demo@example.com', plan: 'MAX', session: 62, week: 84, at: ['resets 13:50 today', 'reset 13:50 hôm nay'], wk: ['resets Sat 09:00', 'reset 09:00 thứ Bảy'] },
    { id: 'personal', name: 'Personal', email: 'personal.demo@example.com', plan: 'PRO', session: 12, week: 31, at: ['resets 16:20 today', 'reset 16:20 hôm nay'], wk: ['resets Mon 14:00', 'reset 14:00 thứ Hai'] },
    { id: 'team', name: 'Team', email: 'team.demo@example.com', plan: 'TEAM', session: 38, week: 22, at: ['resets 15:05 today', 'reset 15:05 hôm nay'], wk: ['resets Wed 08:00', 'reset 08:00 thứ Tư'] },
    { id: 'side', name: 'Side', email: 'side.demo@example.com', plan: 'PRO', session: 5, week: 47, at: ['resets 17:40 today', 'reset 17:40 hôm nay'], wk: ['resets Fri 10:00', 'reset 10:00 thứ Sáu'] },
  ];
  let active = 'work';
  const heard = new Set();
  const by = (id) => accounts.find((a) => a.id === id);
  const tr = (en, vi) => Landing.tr(en, vi);
  const hot = (n) => (n >= 80 ? ' is-warn' : '');
  const meter = (n) => `<span class="mtr${hot(n)}"><i style="--to:${n}%"></i></span>`;
  const limit = (name, n, foot) => `<div class="lm"><b>${name}</b><span class="pc${hot(n)}">${n}%</span>${meter(n)}<small>${foot}</small></div>`;

  const pieces = {
    now({ keys }) {
      const a = by(active);
      return `<section class="ui ui-sheet u-now is-use"><header><div><small>${tr('In use on this machine', 'Đang dùng cho cả máy')}</small><span class="nm cut">${a.name}</span><small class="cut">${a.email} · ${a.plan}</small></div>${keys === 'no' ? '' : `<span class="b is-main">${I.term}${tr('Open Claude', 'Mở Claude')}</span>`}</header>
        <div class="two">${limit(tr('Current session', 'Phiên hiện tại'), a.session, tr(...a.at))}${limit(tr('Week · all models', 'Tuần · mọi model'), a.week, tr(...a.wk))}</div></section>`;
    },
    others({ count = 3 }) {
      const list = accounts.slice(0, Number(count) + 1).filter((a) => a.id !== active).slice(0, Number(count));
      return `<section class="ui ui-sheet u-others"><header><h3>${tr('Other accounts', 'Account khác')}</h3><small>${tr('week', 'tuần')}</small></header><ul>${list
        .map((a) => `<li><span class="nm cut">${a.name}</span>${meter(a.week)}<span class="pc${hot(a.week)}">${a.week}%</span><button class="b" type="button" data-use="${a.id}" aria-label="${tr(`Use ${a.name}`, `Dùng ${a.name}`)}">${tr('Use', 'Dùng')}</button></li>`)
        .join('')}</ul></section>`;
    },
    recent() {
      const rows = [[tr('Filter and sort the table', 'Bảng: lọc và sắp xếp'), 'sample-app', '14:02', 1], [tr('New home page', 'Trang chủ mới'), 'landing-site', '13:20', 1], [tr('Fix the sign-in error', 'Sửa lỗi đăng nhập'), 'sample-app', '11:47', 0]];
      return `<section class="ui ui-sheet u-proj u-recent"><h3>${tr('Recent conversations', 'Conversation gần đây')}</h3>${rows.map(([a, b, c, live]) => `<div class="row"><i class="dot${live ? ' is-live' : ''}"></i><span class="cut">${a}</span><code>${b}</code><time>${c}</time><span class="b">${tr('Resume', 'Tiếp tục')}</span></div>`).join('')}</section>`;
    },
    table({ count = 4 }) {
      const cell = (n) => `<div class="bar2">${meter(n)}<span class="pc${hot(n)}">${n}%</span></div>`;
      return `<table class="ui u-table"><thead><tr><th>Account</th><th class="hide">${tr('Session, 5 hours', 'Phiên, 5 giờ')}</th><th>${tr('Week, 7 days', 'Tuần, 7 ngày')}</th><th><span hidden>·</span></th></tr></thead><tbody>${accounts
        .slice(0, Number(count))
        .map((a) => `<tr class="${a.id === active ? 'is-use' : ''}"><td><b>${a.name}</b><small class="hide">${a.email}</small></td><td class="hide">${cell(a.session)}</td><td>${cell(a.week)}</td><td>${a.id === active ? `<span class="u-on"><i></i>${tr('In use', 'Đang dùng')}</span>` : `<button class="b" type="button" data-use="${a.id}" aria-label="${tr(`Use ${a.name}`, `Dùng ${a.name}`)}">${I.swap}${tr('Use', 'Dùng')}</button>`}</td></tr>`)
        .join('')}</tbody></table>`;
    },
    switch() {
      const rows = [
        [tr('Filter and sort the table', 'Bảng: lọc và sắp xếp'), 'C:\\Users\\owner\\code\\sample-app'],
        [tr('New home page', 'Trang chủ mới'), 'C:\\Users\\owner\\code\\landing-site'],
        ['VS Code', 'C:\\Users\\owner\\code\\sample-app'],
      ];
      return `<section class="ui ui-sheet u-dlg"><h3>${tr('Switch the machine to', 'Chuyển cả máy sang')} personal.demo@example.com?</h3><p>${tr('Every terminal, VS Code and new session will use this account until the next switch.', 'Mọi terminal, VS Code và session mới sẽ dùng account này tới lần chuyển sau.')}</p>
        <ul class="u-procs">${rows.map(([a, b]) => `<li><span>${a}</span><code>${b}</code></li>`).join('')}</ul><div class="foot"><span class="b">${tr('Cancel', 'Hủy')}</span><span class="b is-main">${tr('Close them and switch', 'Đóng hết & chuyển')}</span></div></section>`;
    },
    launch() {
      const row = (a, note, on) => `<label><input type="radio" name="launch" ${on ? 'checked' : ''}><b class="cut">${a.name}<small class="cut" style="font-weight:400">${note}</small></b><span>${tr('Session', 'Phiên')} <b>${a.session}%</b></span><span>${tr('Week', 'Tuần')} <b class="${hot(a.week)}">${a.week}%</b></span></label>`;
      return `<section class="ui ui-sheet u-dlg"><h3>${tr('New conversation', 'Conversation mới')} · landing-site</h3><div class="u-pick">${row(by('work'), tr('In use on this machine · 1 running', 'Đang dùng cho cả máy · 1 đang chạy'))}${row(by('personal'), tr('Ready', 'Sẵn sàng'), true)}${row(by('team'), tr('Ready', 'Sẵn sàng'))}</div><div class="foot"><span class="b">${tr('Cancel', 'Huỷ')}</span><span class="b is-main">${tr('Open', 'Mở')}</span></div></section>`;
    },
    projects() {
      const row = (title, branch, at, live) => `<div class="row"><i class="dot${live ? ' is-live' : ''}"></i><span class="cut">${title}</span><code>${branch}</code><time>${at}</time><span class="b">${tr('Resume', 'Tiếp tục')}</span></div>`;
      const head = (sq, name, colour) => `<div class="grp"><i class="sq" style="--sq:${colour}">${sq}</i><h4>${name}</h4><code>C:\\Users\\owner\\code\\${name}</code><span class="b">+ ${tr('New', 'Mới')}</span></div>`;
      return `<section class="ui ui-sheet u-proj">${head('SA', 'sample-app', '#b8563c')}${row(tr('Filter and sort the table', 'Bảng: lọc và sắp xếp'), 'develop', '14:02', true)}${row(tr('Fix the sign-in error', 'Sửa lỗi đăng nhập'), 'fix/sign-in', '11:47')}${row(tr('Read the orders faster', 'Đọc đơn hàng nhanh hơn'), 'feat/orders', tr('Yesterday', 'Hôm qua'))}${head('LS', 'landing-site', '#2f6fb5')}${row(tr('New home page', 'Trang chủ mới'), 'main', '13:20', true)}${row(tr('Pictures load late', 'Ảnh tải chậm'), 'main', '22/12')}</section>`;
    },
    files() {
      const rows = [[I.file, 'CLAUDE.md', '2.1 KB'], [I.file, 'AGENTS.md', '9.4 KB'], [I.dir, '.claude/rules', '5'], [I.dir, '.claude/skills', '4'], [I.dir, '.claude/agents', '2'], [I.file, '.claude/settings.json', '1.3 KB']];
      return `<section class="ui ui-sheet u-files"><ul>${rows.map(([i, n, s]) => `<li>${i}<span class="cut">${n}</span><small>${s}</small></li>`).join('')}</ul></section>`;
    },
    resume() {
      return `<section class="u-term"><header>${I.term}sample-app</header><div><span class="d">PS C:\\Users\\owner\\code\\sample-app&gt;</span> claude --continue<br><span class="r">&gt; ${tr('Sort the rows by the column I click', 'Sắp xếp các dòng theo cột tôi bấm')}</span><br><span class="g">●</span> ${tr('Done. The table keeps the order when you filter it.', 'Xong. Bảng giữ nguyên thứ tự khi bạn lọc.')}<br><span class="y">&gt;</span> ${tr('Now remember it for each project', 'Giờ nhớ thứ tự đó cho từng project')}</div></section>`;
    },
    cache() {
      return `<section class="u-term"><div><span class="g">●</span> cache warm · 42 min left · 690K<br><span class="y">◐</span> cache expires in 3 min<br><span class="d">○</span> cache cold · next turn rewrites 664K</div></section>`;
    },
    install() {
      return `<section class="u-term"><header class="u-code">${I.term}PowerShell<button type="button" data-copy="#install-code">${I.copy}<span class="do">${tr('Copy', 'Sao chép')}</span><span class="done">${tr('Copied', 'Đã chép')}</span></button></header><div><pre id="install-code">git clone https://github.com/khnguyen0211/claude-dashboard.git\ncd claude-dashboard\nnpm install\nnpm start</pre></div></section>`;
    },
  };

  const draw = (host) => {
    host.innerHTML = pieces[host.dataset.ui](host.dataset);
  };
  const drawAll = () => document.querySelectorAll('[data-ui]').forEach(draw);

  window.UI = {
    accounts,
    icons: I,
    get active() {
      return active;
    },
    /** `by` = who asked: the page's own scenes answer to it. */
    use(id) {
      if (id === active || !by(id)) return;
      const from = active;
      active = id;
      // Figures and bars go from the old account's to the new one's
      const was = new Map([...document.querySelectorAll('[data-ui]')].map((host) => [host, [...host.querySelectorAll('.mtr i')].map((i) => i.style.getPropertyValue('--to'))]));
      drawAll();
      for (const [host, widths] of was) {
        const bars = [...host.querySelectorAll('.mtr i')].slice(0, widths.length);
        const to = bars.map((i) => i.style.getPropertyValue('--to'));
        bars.forEach((i, n) => i.style.setProperty('--to', widths[n]));
        void host.offsetWidth;
        bars.forEach((i, n) => i.style.setProperty('--to', to[n]));
      }
      heard.forEach((fn) => fn(id, from));
    },
    onUse: (fn) => heard.add(fn),
  };
  document.addEventListener('click', (e) => {
    const key = e.target.closest('[data-use]');
    if (!key) return;
    const place = key.closest('[data-ui]');
    UI.use(key.dataset.use);
    place?.querySelector('[data-use]')?.focus({ preventScroll: true });
  });
  document.addEventListener('DOMContentLoaded', () => {
    let lang = null;
    Landing.onChange((s) => {
      if (s.lang !== lang) drawAll();
      lang = s.lang;
    });
  });
})();
