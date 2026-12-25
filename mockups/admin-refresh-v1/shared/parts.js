// Content blocks every version composes in its own layout (each version owns its frame, its pages and its look).
// Same rules as the app: ≥ 80% = warn, ≥ 95% = danger; nothing is shown that the app does not have. Exposes window.P.
(function () {
  const { esc, level, tailPath } = H, st = { sort: 't', dir: -1, filter: 'all', q: '', pick: 'work', sel: 'c1', closed: {}, range: '7d' };

  // ---- controls ----
  /** A command of the app. In the mockup it answers with one line saying what happens (SAYS below). */
  const btn = (act, ic, label, cls = '', extra = '') => `<button class="btn ${cls}" data-act="${act}" ${extra}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;
  const iconBtn = (attr, ic, label) => `<button class="btn ico" ${attr} aria-label="${label}" title="${label}">${icon(ic)}</button>`;
  const SAYS = {
    open: () => _('Opens a terminal with claude', 'Mở terminal chạy claude'), resume: () => _('Opens a terminal: claude --resume', 'Mở terminal: claude --resume'), copy: () => _('Opens a copy, the original stays', 'Mở bản sao, bản gốc giữ nguyên'),
    refresh: () => _('Reads the limits again', 'Đọc lại hạn mức'), reconnect: () => _('Opens the login for the same account', 'Mở đăng nhập cho đúng account cũ'), start: () => _('Starts a 5-hour session', 'Bắt đầu phiên 5 giờ'), logout: () => _('Asks for Windows Hello, then signs out', 'Hỏi Windows Hello rồi đăng xuất'),
    remove: () => _('Asks for Windows Hello, then removes', 'Hỏi Windows Hello rồi xoá'), path: () => _('Path copied', 'Đã copy đường dẫn'), fix: () => _('Opens the folder picker', 'Mở hộp chọn thư mục'), connect: () => _('Opens the login of a new account', 'Mở đăng nhập account mới'),
    add: () => _('Opens the folder picker', 'Mở hộp chọn thư mục'), vscode: () => _('Opens VS Code', 'Mở VS Code'), star: () => _('Starred', 'Đã gắn sao'), hide: () => _('Hidden from the list', 'Đã ẩn khỏi danh sách'), older: () => _('Loads the turns before these', 'Tải các lượt trước đó'),
    fork: () => _('New conversation up to this turn', 'Conversation mới tới hết lượt này'), settings: () => _('PowerShell or Windows Terminal', 'PowerShell hoặc Windows Terminal'), ui: () => _('The page reloads in that interface', 'Trang tải lại ở giao diện đó'),
  };
  const langSeg = () => `<div class="seg lang" role="group" aria-label="${_('Language', 'Ngôn ngữ')}">${[['vi', 'VI', 'Tiếng Việt'], ['en', 'EN', 'English']].map(([k, l, full]) => `<button data-lang="${k}" aria-pressed="${Mock.lang === k}" title="${full}" lang="${k}">${l}</button>`).join('')}</div>`;
  const themeBtn = () => { const dark = document.documentElement.dataset.theme === 'dark'; return iconBtn('data-theme-toggle', dark ? 'sun' : 'moon', dark ? _('Light theme', 'Giao diện sáng') : _('Dark theme', 'Giao diện tối')); };
  /** Language, theme, lock: the same three tools on every page of a version, the homepage included. */
  const tools = (locked) => `${langSeg()}${themeBtn()}${locked ? '' : iconBtn('data-go="lock"', 'lock', _('Lock', 'Khoá'))}`;
  const search = () => `<button class="find" data-go="command">${icon('search')}<span>${_('Search', 'Tìm')}</span><kbd>Ctrl K</kbd></button>`;
  const readAt = () => `<span class="read">${document.documentElement.dataset.view === 'loading' ? _(`From ${CAD.staleAt}, updating…`, `Lúc ${CAD.staleAt}, đang cập nhật…`) : _(`Read ${CAD.fetchedAt}`, `Đọc lúc ${CAD.fetchedAt}`)}</span>${iconBtn('data-act="refresh"', 'refresh', _('Read the limits again', 'Đọc lại hạn mức'))}`;
  const MENU = () => [['home', 'home', _('Overview', 'Tổng quan')], ['accounts', 'users', 'Accounts'], ['projects', 'folder', 'Projects'], ['usage', 'chart', 'Usage']];
  const title = (p) => (p === 'conversations' ? 'Conversation' : MENU().find(([k]) => k === p)[2]);

  // ---- clock ----
  const digits = (s) => [...s].map((d) => `<span class="dg" data-v="${d}"><i>${d}</i></span>`).join('');
  function clock(cls = '', seconds = true) {
    const t = Time.facts(), [h, m, s] = [t.digits.slice(0, 2), t.digits.slice(2, 4), t.digits.slice(4)];
    return `<div class="clk ${cls}" role="timer" aria-live="off" aria-label="${h}:${m}" data-flip="clock" data-clock><span>${digits(h)}</span><b>:</b><span>${digits(m)}</span>${seconds ? `<em>${digits(s)}</em>` : ''}</div>`;
  }

  // ---- limits ----
  const NAME = () => ({ session: _('Session', 'Phiên'), week: _('Week', 'Tuần') });
  const num = (v) => (Mock.lang === 'vi' ? String(v).replace('.', ',') : String(v));
  const n = (v, unit = '%') => `<span data-n="${v}">${num(v)}</span>${unit}`;
  const pc = (l) => (l ? `<b class="pc ${level(l.percent)}">${n(l.percent)}</b>` : '<b class="pc none">–</b>');
  const gone = (l) => (l?.start ? Math.min(100, ((Time.now() - l.start) / (l.end - l.start)) * 100) : null);
  /** The notch = how much of the 5 hours / 7 days has passed (printed by /usage). */
  const bar = (l, notch = false) => `<span class="bar ${l ? level(l.percent) : 'none'}"><i style="--v:${l ? l.percent : 0}%"></i>${notch && l && gone(l) !== null ? `<u style="left:${gone(l).toFixed(1)}%" title="${_('Time passed in this window', 'Thời gian đã qua của phiên / tuần này')}"></u>` : ''}</span>`;
  const limitsOf = (a) => [...['session', 'week'].filter((k) => a[k]).map((k) => ({ k, name: NAME()[k], l: a[k] })), ...a.extra.map((x) => ({ k: 'extra', name: x.label.replace('Week', NAME().week).replace(' · ', ' '), l: x }))];
  const limit = (x) => `<div class="lim"><span class="l-name">${x.name}</span>${pc(x.l)}${bar(x.l, true)}<small>${x.l.end ? Fmt.reset(x.l.end) : ''}</small><small class="r" ${x.l.end ? `data-left="${x.l.end}"` : ''}>${x.l.end ? Fmt.left(x.l.end) : ''}</small></div>`;
  const limits = (a) => (a.state === 'disconnected' ? `<p class="empty">${_('Signed out. Reconnect to see its limits.', 'Đã đăng xuất. Kết nối lại để xem hạn mức.')}</p>` : limitsOf(a).map(limit).join(''));
  const pair = (a) => `<div class="pair"><span>${NAME().session}</span>${bar(a.session)}${pc(a.session)}<span>${NAME().week}</span>${bar(a.week)}${pc(a.week)}</div>`;

  // ---- accounts ----
  const word = (a) => ({ active: _('In use', 'Đang dùng'), ready: _('Ready', 'Sẵn sàng'), disconnected: _('Signed out', 'Mất kết nối') })[a.state];
  const state = (a) => `<span class="stt ${a.state}"><i></i>${word(a)}</span>`;
  const act = (a, cls = '') => (a.state === 'active' ? btn('open', 'terminal', _('Open Claude', 'Mở Claude'), `pri ${cls}`) : a.state === 'ready' ? `<button class="btn ${cls}" data-use="${a.id}">${icon('swap')}<span>${_('Use', 'Dùng')}</span></button>` : btn('reconnect', 'key', _('Reconnect', 'Kết nối lại'), cls));
  const accountsTable = (list = CAD.accounts, { reset = true } = {}) => `<table class="tb acc"><thead><tr><th>Account</th><th>${_('Session, 5 hours', 'Phiên, 5 giờ')}</th><th>${_('Week, 7 days', 'Tuần, 7 ngày')}</th>${reset ? `<th class="c-reset">${_('Next reset', 'Reset gần nhất')}</th>` : ''}<th></th></tr></thead><tbody>${list.map((a) => {
    const next = [a.session, a.week].filter(Boolean).sort((x, y) => x.end - y.end)[0];
    return `<tr data-key="a-${a.id}" data-pick="${a.id}" class="${a.state}"><td><button class="nm" data-pick="${a.id}">${esc(a.name)}</button><small>${esc(a.email)}</small></td>${a.state === 'disconnected' ? `<td colspan="${reset ? 3 : 2}" class="mut c-off">${_('Token expired', 'Token hết hạn')}</td>` : `<td><span class="mt">${bar(a.session, true)}${pc(a.session)}</span></td><td><span class="mt">${bar(a.week, true)}${pc(a.week)}</span></td>${reset ? `<td class="c-reset"><span data-left="${next.end}">${Fmt.left(next.end)}</span><small>${next === a.session ? NAME().session : NAME().week}, ${Fmt.when(next.end)}</small></td>` : ''}`}<td class="r">${act(a, a.state === 'active' ? '' : '')}</td></tr>`;
  }).join('')}</tbody></table>`;

  /** What the owner should act on, from states the app has (≥ 80%, signed out, folder missing). One line per account. */
  function attention() {
    const out = [];
    for (const a of CAD.accounts) {
      const hot = limitsOf(a).filter((x) => x.l.end && x.l.percent >= 80);
      if (hot.length) out.push({ lv: hot.some((x) => x.l.percent >= 95) ? 'bad' : 'warn', ic: 'alert', t: a.name, s: `${hot.map((x) => `${x.name.toLowerCase()} ${x.l.percent}%`).join(', ')}. ${Fmt.reset(hot[0].l.end)}`, b: `<button class="btn" data-pick="${a.id}"><span>${_('View', 'Xem')}</span></button>` });
      if (a.state === 'disconnected') out.push({ lv: 'bad', ic: 'key', t: a.name, s: _('Token expired. Log in again.', 'Token hết hạn. Đăng nhập lại.'), b: btn('reconnect', '', _('Reconnect', 'Kết nối lại')) });
    }
    for (const p of CAD.projects) if (p.missing) out.push({ lv: 'bad', ic: 'folder', t: p.name, s: _('Folder moved or deleted', 'Thư mục đã dời hoặc bị xoá'), b: btn('fix', '', _('Fix path', 'Sửa đường dẫn')) });
    return out;
  }
  const attentionList = () => `<ul class="att">${attention().map((x) => `<li class="${x.lv}">${icon(x.ic)}<div><b>${esc(x.t)}</b><span>${esc(x.s)}</span></div>${x.b}</li>`).join('')}</ul>`;

  // ---- conversations ----
  const running = () => CAD.conversations.filter((c) => c.running);
  const mark = (c) => (c.running ? `<i class="live" title="${_('Running', 'Đang chạy')}"></i>` : c.starred ? icon('star', 'star') : '<i class="idle"></i>');
  function rows() {
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^\x20-\x7e]/g, ''), q = plain(st.q);
    return CAD.conversations.filter((c) => (st.filter === 'all' || c[st.filter]) && (!q || plain(`${c.title} ${c.project} ${c.branch}`).includes(q))).sort((a, b) => (a[st.sort] > b[st.sort] ? 1 : a[st.sort] < b[st.sort] ? -1 : 0) * st.dir);
  }
  const COL = {
    mark: ['', (c) => mark(c)], title: ['Conversation', (c) => `<button class="nm" data-row="${c.id}">${esc(c.title)}</button>`], project: ['Project', (c) => c.project], branch: ['Branch', (c) => `<code>${c.branch}</code>`, 'nhánh'],
    turns: ['Turns', (c) => c.turns], source: ['Opened in', (c) => c.source], t: ['Last activity', (c) => Fmt.when(c.t)], act: ['', () => btn('resume', '', _('Resume', 'Tiếp tục'), 'sm')],
  };
  const HEAD = () => ({ mark: '', title: 'Conversation', project: 'Project', branch: _('Branch', 'Nhánh'), turns: _('Turns', 'Lượt'), source: _('Opened in', 'Mở bằng'), t: _('Last activity', 'Lần cuối'), act: '' });
  function sessions({ cols = ['mark', 'title', 'project', 't'], list = rows(), sortable = false, grouped = false } = {}) {
    if (!list.length) return `<p class="empty">${_('Nothing matches.', 'Không có kết quả.')} <button class="lk" data-reset>${_('Clear the filter', 'Bỏ lọc')}</button></p>`;
    const hide = innerWidth <= 640 ? ['project', 'branch', 'turns', 'source', 'act'] : innerWidth <= 1180 ? ['branch', 'source'] : [];
    cols = cols.filter((k) => !hide.includes(k));
    const h = HEAD(), tr = (c) => `<tr data-key="${c.id}" data-row="${c.id}">${cols.map((k) => `<td class="c-${k}">${COL[k][1](c)}</td>`).join('')}</tr>`;
    const th = (k) => `<th class="c-${k}" ${sortable && h[k] ? `aria-sort="${st.sort === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"` : ''}>${sortable && h[k] ? `<button data-sort="${k}">${h[k]}${st.sort === k ? icon('chevronDown', st.dir > 0 ? 'up' : '') : ''}</button>` : h[k]}</th>`;
    const body = !grouped ? list.map(tr).join('') : CAD.projects.map((p) => {
      const l = list.filter((c) => c.project === p.id), shut = st.closed[p.id];
      if (!l.length && (st.q || st.filter !== 'all')) return '';
      return `<tr class="grp" data-key="g-${p.id}"><td colspan="${cols.length}"><div><button class="fold" data-group="${p.id}" aria-expanded="${!shut}">${icon('chevronDown', shut ? 'shut' : '')}<b>${p.name}</b></button><span class="${p.missing ? 'badt' : 'mut'}">${p.missing ? _('Folder missing', 'Mất thư mục') : l.length}</span><code>${esc(tailPath(p.path, 2))}</code><span class="sp"></span>${p.missing ? btn('fix', '', _('Fix path', 'Sửa đường dẫn'), 'sm') : `${btn('vscode', '', 'VS Code', 'sm ghost')}${btn('open', 'plus', _('New', 'Mới'), 'sm ghost')}`}</div></td></tr>${shut ? '' : l.map(tr).join('')}`;
    }).join('');
    return `<table class="tb ses"><thead><tr>${cols.map(th).join('')}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const filters = () => `<label class="flt">${icon('search')}<input data-q value="${esc(st.q)}" placeholder="${_('Filter', 'Lọc')}" aria-label="${_('Filter conversations', 'Lọc conversation')}"><kbd>/</kbd></label><div class="seg" role="group" aria-label="${_('Show', 'Hiện')}">${[['all', _('All', 'Tất cả')], ['running', _('Running', 'Đang chạy')], ['starred', _('Starred', 'Gắn sao')]].map(([k, l]) => `<button data-filter="${k}" aria-pressed="${st.filter === k}">${l} <span>${CAD.conversations.filter((c) => k === 'all' || c[k]).length}</span></button>`).join('')}</div>`;
  const conv = () => CAD.conversations.find((c) => c.id === st.sel) || CAD.conversations[0];
  const facts = (c) => `<dl class="facts"><dt>Project</dt><dd>${c.project}</dd><dt>${_('Branch', 'Nhánh')}</dt><dd><code>${c.branch}</code></dd><dt>${_('Turns', 'Số lượt')}</dt><dd>${c.turns}</dd><dt>${_('Opened in', 'Mở bằng')}</dt><dd>${c.source}</dd><dt>${_('Last activity', 'Lần cuối')}</dt><dd>${Fmt.when(c.t)}</dd></dl>`;
  const turns = (c) => (c.id !== CAD.openConversation ? `<p class="empty">${_('The sample holds the turns of one conversation.', 'Dữ liệu mẫu chỉ có lượt của một conversation.')} <button class="lk" data-row="c1">${_('Open it', 'Mở nó')}</button></p>` : `${btn('older', '', _(`Show ${CAD.olderTurns} earlier turns`, `Xem ${CAD.olderTurns} lượt trước`), 'ghost sm')}${CAD.turns.map((t) => `<article class="turn"><header><b>${_('Turn', 'Lượt')} ${t.n}</b><span>${t.at}</span><span class="sp"></span>${btn('fork', 'branch', _('Branch from here', 'Rẽ nhánh từ đây'), 'sm ghost')}</header><p class="prompt">${esc(t.prompt)}</p><p class="used">${t.tools.map((x) => `<span>${x.kind} <code>${esc(x.target)}</code>${x.result ? ` ${esc(x.result)}` : ''}</span>`).join('')}</p><div class="answer">${H.answer(t.answer)}</div></article>`).join('')}`);
  const turnActs = () => `${btn('resume', 'play', _('Resume', 'Tiếp tục'), 'pri')}${btn('copy', 'fork', _('Copy', 'Bản sao'))}${iconBtn('data-act="star"', 'star', _('Star', 'Gắn sao'))}${iconBtn('data-act="hide"', 'eye', _('Hide', 'Ẩn'))}`;

  // ---- usage ----
  const WIN = () => ({ today: _('Today', 'Hôm nay'), '7d': _('7 days', '7 ngày'), '30d': _('30 days', '30 ngày') });
  const totals = () => CAD.usage.windows.map((w) => `<div class="tot"><span>${WIN()[w.key]}</span><b>${n(parseFloat(w.total), 'M')}</b><small>${_(`${w.sessions} sessions, ${w.responses} responses`, `${w.sessions} session, ${w.responses.replace(',', '.')} trả lời`)}</small></div>`).join('');
  const days = () => { const max = Math.max(...CAD.usage.daily.map((d) => d.v)); return `<div class="days">${CAD.usage.daily.map((d, i) => `<div class="${i === 13 ? 'now' : ''}"><span>${d.v ? num(d.v.toFixed(1)) : ''}</span><i style="--h:${((d.v / max) * 100).toFixed(1)}%"></i><small>${i === 13 ? _('Now', 'Nay') : new Date(d.t).getDate()}</small></div>`).join('')}</div>`; };
  const models = () => `<ul class="shares">${CAD.usage.byModel.map((m) => `<li><span>${m.model.replace('claude-', '').replace(/-(\d)-(\d)/, ' $1.$2')}</span><span class="bar ok"><i style="--v:${m.share}%"></i></span><b>${m.share}%</b><small>${num(m.value)}</small></li>`).join('')}</ul>`;
  const parts = () => `<dl class="facts nums">${CAD.usage.todayParts.map((p) => `<dt>${p.label}</dt><dd>${num(p.value)}</dd>`).join('')}</dl>`;
  /** Claude's own hints, word for word (decision 70). */
  const tips = (i) => { const p = CAD.contributors.periods[i]; return `<ul class="tips">${[...p.tips.map((t) => [t.percent, t.text, t.detail]), ...p.top.flatMap((g) => g.items.map(([name, v]) => [v, name, g.kind]))].map(([v, t, d]) => `<li><b>${v}%</b><div lang="en">${esc(t)}<small>${esc(d)}</small></div></li>`).join('')}</ul>`; };

  const h = (t, right = '', sub = '') => `<header class="sh"><h2>${t}</h2>${sub ? `<span class="mut">${sub}</span>` : ''}<span class="sp"></span>${right}</header>`;
  const go = (route, label) => `<button class="lk" data-go="${route}">${label}</button>`;
  const rangeSeg = () => `<div class="seg">${[['24h', _('Session, 24h', 'Phiên, 24 giờ')], ['7d', _('Week, 7 days', 'Tuần, 7 ngày')]].map(([k, l]) => `<button data-range="${k}" aria-pressed="${st.range === k}">${l}</button>`).join('')}</div>`;
  window.P = { st, num, btn, iconBtn, SAYS, tools, search, readAt, MENU, title, clock, digits, NAME, n, pc, bar, limits, limitsOf, limit, pair, word, state, act, accountsTable, attention, attentionList, running, mark, rows, sessions, filters, conv, facts, turns, turnActs, totals, days, models, parts, tips, h, go, rangeSeg };
})();
