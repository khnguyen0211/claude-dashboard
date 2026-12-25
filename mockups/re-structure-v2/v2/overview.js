// What is drawn in SCREEN space over the plane: names of the places while the camera is far, the free cells of the homepage
// (clock, elapsed time, coming apps), the signs at the four edges, the small map in the bar, the locked screen, Ctrl K.
(function () {
  const $ = (id) => document.getElementById(id);
  const { active } = H;
  const { MAP } = Cam;
  let mode = 'page', place = 'home';

  const summary = {
    accounts: () => `${CAD.accounts.length} accounts · ${CAD.accounts.filter((a) => a.state === 'ready').length} ready`,
    home: () => { const a = active(); return `${a.name} active · S ${a.session ? a.session.percent + '%' : '—'} W ${a.week.percent}%`; },
    projects: () => `${CAD.projects.length} projects · ${CAD.conversations.filter((c) => c.running).length} running`,
    usage: () => `${CAD.usage.windows[0].total} today`,
    harness: () => 'sample-app',
    conversations: () => `${H.convsOf('sample-app').length} in sample-app`,
    source: () => 'sample-app',
  };
  function tags() {
    $('tags').innerHTML = Object.keys(MAP).map((k) => `<button class="tag" data-go="${k}" data-k="${k}"><b>${MAP[k].name}</b><span>${summary[k]()}</span></button>`).join('');
  }

  const READ = [['hour', 'Hour'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']];
  function readouts(t) {
    const left = { hour: `${t.hour.left} left`, day: `${t.day.left} left`, week: `W${t.week.iso}, ${t.week.left} left`, month: `${t.month.day}/${t.month.days}, ${t.month.daysLeft}d left`, year: `day ${t.year.day}/${t.year.days}` };
    return READ.map(([k, n]) => `<li><span>${n}</span><i style="--p:${t[k].pct / 100}"></i><b class="fig">${t[k].pct.toFixed(1)}%</b><em>${left[k]}</em></li>`).join('');
  }
  const clockHtml = (t) => `<b class="clk">${t.hh}:${t.mm}<i>${t.ss}</i></b><p>${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}<br>${t.period.label}</p>`;
  const soon = () => CAD.upcoming.map((u) => `<li>${icon({ terminal: 'terminal', handbook: 'book', backup: 'archive' }[u.id])}<b>${u.label}</b><span>${u.note}</span><em>Soon</em></li>`).join('');

  function free() {
    const t = TimeFacts.now();
    if (mode === 'start') $('free').innerHTML = `<div class="cell clock" data-cell="-1,-1,1">${clockHtml(t)}</div><ul class="cell reads" data-cell="1,-1,2">${readouts(t)}</ul><ul class="cell soon" data-cell="-1,1,2">${soon()}</ul>
        <nav class="places" aria-label="Places">${['home', 'accounts', 'projects', 'usage'].map((k) => `<button data-go="${k}"><b>${k === 'home' ? 'Claude Management' : MAP[k].name}</b><span>${summary[k]()}</span>${icon('arrowRight')}</button>`).join('')}</nav>`;
    else if (mode === 'lock') $('free').innerHTML = `<div class="gate">${Brand.lockup()}<div class="clock">${clockHtml(t)}</div><ul class="reads">${readouts(t)}</ul><button class="btn pri huge" data-unlock>${icon('fingerprint')}Unlock with Windows Hello</button></div>`;
    else $('free').innerHTML = '';
  }
  TimeFacts.onTick((t) => {
    const c = $('free').querySelector('.clock'), r = $('free').querySelector('.reads');
    if (c) c.innerHTML = clockHtml(t);
    if (r) r.innerHTML = readouts(t);
  });

  const DIR = { l: [-1, 0, 'arrowLeft'], r: [1, 0, 'arrowRight'], t: [0, -1, 'arrowLeft'], b: [0, 1, 'arrowRight'] };
  function edges() {
    $('edges').innerHTML = mode === 'page' ? Object.entries(DIR).map(([side, [dx, dy, ic]]) => { const k = Cam.neighbour(place, dx, dy); return k ? `<button class="edge ${side}" data-go="${k}">${icon(ic)}<span>${MAP[k].name}</span></button>` : ''; }).join('') : '';
  }

  /** Keeps screen-space things glued to the plane, every camera frame. */
  function follow(cam) {
    const far = Cam.g.far, show = mode === 'lock' ? 0 : Math.max(0, Math.min(1, (0.62 - cam.z) / 0.2));
    $('tags').style.opacity = show;
    $('tags').style.visibility = show ? '' : 'hidden';
    if (show) for (const el of $('tags').children) {
      const p = Cam.project(Cam.rect(el.dataset.k));
      Object.assign(el.style, { transform: `translate(${p.x.toFixed(1)}px, ${(p.y - 50).toFixed(1)}px)`, width: `${p.w.toFixed(1)}px`, height: `${(p.h + 50).toFixed(1)}px` });
    }
    for (const el of document.querySelectorAll('[data-cell]')) {
      const [c, r, s] = el.dataset.cell.split(',').map(Number), p = Cam.project(Cam.rect([c, r], s));
      Object.assign(el.style, { left: `${p.x}px`, top: `${p.y - 44}px`, width: `${p.w}px`, height: `${p.h + 44}px`, opacity: Math.max(0, Math.min(1, (far * 1.6 - cam.z) / (far * 0.5))) });
    }
    const view = $('map-view');
    if (view) {
      const w = 1 / cam.z, x = cam.x / (Cam.g.rw + Cam.g.gx), y = cam.y / (Cam.g.rh + Cam.g.gy);
      const cx = x * 16 + 8 + 16, cy = y * 11 + 5.5 + 11, vw = Math.min(64, 14 * w), vh = Math.min(33, 9.4 * w);
      view.setAttribute('x', Math.max(0, cx - vw / 2 - 0.9)); view.setAttribute('y', Math.max(0, cy - vh / 2 - 0.6)); view.setAttribute('width', vw); view.setAttribute('height', vh);
    }
  }
  const minimap = () => `<button class="minimap" data-go="start" aria-label="Whole plane (homepage)"><svg viewBox="-1 -1 66 35" aria-hidden="true">${Object.entries(MAP).map(([, m]) => `<rect class="mm" x="${(m.at[0] + 1) * 16 + 1}" y="${(m.at[1] + 1) * 11 + 1}" width="13" height="8"/>`).join('')}<rect id="map-view" x="0" y="0" width="14" height="9"/></svg></button>`;

  function openCommand() {
    $('overlay').innerHTML = `<section class="cmd" role="dialog" aria-modal="true" aria-label="Find"><label class="find">${icon('search')}<input placeholder="Where to?" aria-label="Find a project, account, conversation or action" /></label><div role="listbox" class="results" aria-label="Results"></div><footer><span><kbd>↑</kbd> <kbd>↓</kbd> the camera follows</span><span><kbd>Enter</kbd> go</span><span><kbd>Esc</kbd> back</span></footer></section>`;
    Parts.finder($('overlay'), {
      onSelect(i) {
        const k = i && MAP[i.place] ? i.place : null;
        document.querySelectorAll('.tag').forEach((t) => t.classList.toggle('aim', t.dataset.k === k));
        const p = k ? Cam.pose.at(k, 0.42) : Cam.pose.far();
        if (k && innerWidth > 900) p.x -= 210 / p.z; // the finder stands at the left
        Cam.fly(p);
      },
    });
  }

  window.Over = { set(m, p) { mode = m; place = p; document.body.dataset.mode = m; tags(); free(); edges(); }, follow, minimap, openCommand };
  Cam.onMove(follow);
})();
