// For the tool-like versions (v10–v12): sample history + activity, and real charts (step history with a probe, ring gauge,
// sparkline, day bars). Sources in the app: `/usage` history in app.db (30 days, a row when a figure changes), the audit
// log (switch, connect, sign out, start session), launches (terminals opened), turn_branches (forks). Exposes window.Tool.
(function () {
  const { esc, level } = H;
  const HOUR = 3600e3, DAY = 24 * HOUR, now = TimeFacts.now().date.getTime();
  const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();

  // ---- sample history: windows with the figure they ended at ----
  const WIN = {
    work: { s: [[at(21, 15, 10), 72], [at(21, 20, 30), 54], [at(22, 10, 40), 38]], w: [[at(12, 9), 83], [at(19, 9), 61]] },
    personal: { s: [[at(21, 14, 0), 88], [at(21, 19, 40), 95], [at(22, 10, 5), 91]], w: [[at(9, 21), 74], [at(16, 21), 88]] },
    team: { s: [[at(21, 15, 30), 31], [at(22, 11, 10), 64]], w: [[at(11, 7), 52], [at(18, 7), 35]] },
    side: { s: [[at(21, 16, 0), 22]], w: [[at(11, 7), 40], [at(18, 7), 12]] },
    lab: { s: [], w: [] },
  };
  /** Steps of one limit: [[t, %], …]. Uneven on purpose: usage comes in bursts. */
  function series(id, key) {
    const len = key === 's' ? 5 * HOUR : 7 * DAY, out = [];
    WIN[id][key].forEach(([t0, peak], k, all) => {
      const last = k === all.length - 1, end = t0 + len, stop = Math.min(now, end), n = key === 's' ? 11 : 24;
      out.push([t0, 0]);
      for (let i = 1; i <= n; i++) {
        const f = i / n, wob = 0.5 + 0.5 * Math.sin(i * 2.3 + id.length + k), g = Math.pow(f, 0.8 + wob * 0.5);
        out.push([t0 + (stop - t0) * f * 0.97, Math.round(peak * Math.min(1, g))]);
      }
      if (stop === end || !last) out.push([end, 0]);
    });
    return out;
  }
  const HIST = Object.fromEntries(CAD.accounts.map((a) => [a.id, { s: series(a.id, 's'), w: series(a.id, 'w') }]));
  const valueAt = (pts, t) => { let v = null; for (const [x, y] of pts) { if (x > t) break; v = y; } return v; };

  const LOG = [
    ['14:02', 'terminal', 'Opened a terminal', 'sample-app'], ['11:47', 'terminal', 'Opened a terminal', 'sample-app'], ['11:20', 'terminal', 'Opened a terminal', 'landing-site'],
    ['11:10', 'session', 'Started a session', 'Team'], ['10:38', 'switch', 'Switched account', 'Personal to Work'], ['10:05', 'session', 'Started a session', 'Personal'],
    ['Yesterday 22:14', 'terminal', 'Opened a terminal', 'data-pipeline'], ['Yesterday 19:38', 'switch', 'Switched account', 'Work to Personal'], ['Fri 17:29', 'fork', 'Forked a conversation at turn 12', 'sample-app'],
    ['Fri 09:04', 'signout', 'Signed out', 'Lab'], ['Thu 08:40', 'connect', 'Reconnected', 'Side'],
  ].map(([when, kind, what, on]) => ({ when, kind, what, on }));
  const LOG_ICON = { terminal: 'terminal', session: 'bolt', switch: 'swap', fork: 'branch', signout: 'logout', connect: 'key' };

  // ---- step history chart: gridlines, axis labels, a probe that reads every series at the pointer ----
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], pad = (n) => String(n).padStart(2, '0');
  const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const RANGE = { '24h': { from: now - DAY, key: 's', step: 4 * HOUR, label: hm }, '7d': { from: now - 7 * DAY, key: 'w', step: DAY, label: (t) => `${WD[new Date(t).getDay()]} ${new Date(t).getDate()}` } };
  function history(ids, range, { main = ids[0] } = {}) {
    const R = RANGE[range], to = now + (now - R.from) * 0.02, X = (t) => ((t - R.from) / (to - R.from)) * 1000, Y = (v) => 100 - v;
    const lines = ids.map((id) => {
      const pts = HIST[id][R.key];
      if (!pts.length) return '';
      let d = `M0 ${Y(valueAt(pts, R.from) ?? 0)}`;
      for (const [t, v] of pts) if (t > R.from && t <= now) d += `H${X(t).toFixed(1)}V${Y(v)}`;
      d += `H${X(now).toFixed(1)}`;
      return `${id === main ? `<path class="area" d="${d}V100H0Z"/>` : ''}<path class="ln ${id === main ? 'main' : ''}" data-id="${id}" d="${d}"/>`;
    }).join('');
    let ticks = '';
    const first = new Date(R.from); first.setMinutes(0, 0, 0); if (R.step >= DAY) first.setHours(0); else first.setHours(Math.ceil(first.getHours() / 4) * 4);
    for (let t = first.getTime(); t < to; t += R.step) if (X(t) > 12 && X(t) < 965) ticks += `<span style="left:${(X(t) / 10).toFixed(2)}%">${R.label(t)}</span>`;
    return `<div class="hist" data-range="${range}" data-ids="${ids.join()}"><div class="plot"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><g class="grid"><path d="M0 20H1000M0 50H1000"/></g><g class="draw">${lines}</g><path class="nowl" d="M${X(now)} 0V100"/></svg><i class="y" style="top:0">100%</i><i class="y" style="top:20%">80%</i><i class="y" style="top:50%">50%</i><div class="probe" hidden><b></b></div></div><div class="xt">${ticks}</div></div>`;
  }
  addEventListener('pointermove', (e) => {
    const plot = e.target.closest?.('.plot');
    document.querySelectorAll('.probe:not([hidden])').forEach((p) => { if (!plot || !plot.contains(p)) p.hidden = true; });
    if (!plot) return;
    const box = plot.closest('.hist'), R = RANGE[box.dataset.range], r = plot.getBoundingClientRect(), f = (e.clientX - r.left) / r.width, t = Math.min(now, R.from + f * (now - R.from) * 1.02);
    const p = plot.querySelector('.probe');
    p.hidden = false;
    p.style.left = `${f * 100}%`;
    p.classList.toggle('flip', f > 0.62);
    p.firstChild.innerHTML = `<span>${WD[new Date(t).getDay()]} ${hm(t)}</span>${box.dataset.ids.split(',').map((id) => { const v = valueAt(HIST[id][R.key], t); return v === null ? '' : `<span><i class="sw" data-id="${id}"></i>${esc(H.account(id).name)}<em>${v}%</em></span>`; }).join('')}`;
  });

  /** Small line for a table cell. */
  function spark(id, key) {
    const pts = HIST[id][key], from = now - (key === 's' ? DAY : 7 * DAY);
    if (!pts.length) return '<span class="spark none"></span>';
    const X = (t) => ((t - from) / (now - from)) * 100;
    let d = `M0 ${20 - (valueAt(pts, from) ?? 0) / 5}`;
    for (const [t, v] of pts) if (t > from && t <= now) d += `H${X(t).toFixed(1)}V${(20 - v / 5).toFixed(1)}`;
    return `<svg class="spark" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${d}H100V20H0Z"/><path class="ln" d="${d}H100"/></svg>`;
  }

  /** Ring gauge, 270°: one ring per limit, ticks every 5%, a notch = how much of the window has passed. */
  function gauge(a) {
    const C = 150, rings = Say.limits(a).filter((x) => x.l || x.id === 's').slice(0, 3), R0 = 118, W = [15, 15, 9], GAP = 7;
    const pt = (r, deg) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)];
    const arc = (r) => { const [x0, y0] = pt(r, 135), [x1, y1] = pt(r, 405); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 1 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
    let t = '';
    for (let i = 0; i <= 100; i += 2.5) { const big = i % 10 === 0, deg = 135 + i * 2.7, [x0, y0] = pt(133, deg), [x1, y1] = pt(big ? 142 : 137, deg); t += `<path class="tk ${big ? 'big' : ''} ${i >= 80 ? 'hi' : ''}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}"/>`; }
    let r = R0;
    const body = rings.map((x, i) => {
      const rr = r - W[i] / 2, p = x.l ? x.l.percent : 0;
      r -= W[i] + GAP;
      let notch = '';
      if (x.l?.start) { const f = Math.min(1, (now - x.l.start) / (x.l.end - x.l.start)), deg = 135 + f * 270, [a0, b0] = pt(rr - W[i] / 2 - 2, deg), [a1, b1] = pt(rr + W[i] / 2 + 2, deg); notch = `<path class="notch" d="M${a0.toFixed(1)} ${b0.toFixed(1)}L${a1.toFixed(1)} ${b1.toFixed(1)}"/>`; }
      return `<path class="rg" stroke-width="${W[i]}" d="${arc(rr)}"/><path class="rv r${i} ${x.l ? level(p) : 'none'}" stroke-width="${W[i]}" pathLength="100" stroke-dasharray="${p} 200" d="${arc(rr)}"/>${notch}`;
    }).join('');
    return `<svg class="gauge" viewBox="0 0 300 268" role="img" aria-label="${rings.map((x) => `${x.name} ${x.l ? x.l.percent + '%' : 'not started'}`).join(', ')}">${t}${body}</svg>`;
  }
  const dayBars = () => { const max = Math.max(...CAD.usage.daily.map((d) => d.v)); return `<div class="dbars">${CAD.usage.daily.map((d, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${d.d}: ${d.v}M"><span>${d.v || 0}</span><i style="--h:${(d.v / max).toFixed(4)}"></i><small>${i === 13 ? 'now' : d.d.slice(0, 2)}</small></div>`).join('')}</div>`; };

  // ---- pieces of a tool: rows, meters, log ----
  const bar = (l) => `<span class="bar ${l ? level(l.percent) : 'none'}"><i style="width:${l ? l.percent : 0}%"></i></span>`;
  const pc = (l) => (l ? `<b class="pc ${level(l.percent)}">${l.percent}%</b>` : '<b class="pc none">none</b>');
  const stateWord = (a) => ({ active: 'In use', ready: 'Ready', disconnected: 'Signed out' })[a.state];
  const state = (a) => `<span class="stt ${a.state}"><i></i>${stateWord(a)}</span>`;
  const procs = () => (CAD.conversations.some((c) => c.running) ? `<table class="tb"><thead><tr><th>PID</th><th>Process</th><th>Where</th><th class="r">Since</th></tr></thead><tbody>${CAD.running.map((p) => `<tr><td class="mono">${p.pid}</td><td>${esc(p.label)}</td><td>${p.kind}</td><td class="mono r">${p.since}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No Claude Code process is running.</p>');
  const log = (n = 99) => `<ol class="log">${LOG.slice(0, n).map((l) => `<li><time class="mono">${l.when}</time>${icon(LOG_ICON[l.kind])}<b>${l.what}</b><span>${l.on}</span></li>`).join('')}</ol>`;

  /** Body of the switch, same facts in every version; the frame around it differs. */
  function swap() {
    const { from, to, others } = Quiet.pair();
    const card = (a, w, id) => `<div class="sw ${id}"><small>${w}</small><b>${esc(a.name)}</b><span>${esc(a.email)}</span><div class="two"><span>Session</span>${bar(a.session)}${pc(a.session)}<span>Week</span>${bar(a.week)}${pc(a.week)}</div></div>`;
    return `<div class="swbody"><div class="swpair">${card(from, 'In use now', 'a')}<div class="link"><i></i><em>${icon('key')}</em></div>${card(to, 'Next', 'b')}</div>${Quiet.otherPicks(others)}
      <h3>${CAD.running.length} Claude Code processes will close</h3>${procs().replace('<table class="tb">', '<table class="tb procs2">')}<p class="note">Conversations stay on disk. Resume them after the switch.</p><h3>Steps</h3><ol class="steps">${Parts.switchSteps(from, to).map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
      <footer class="swf"><button class="btn" data-close>Cancel<kbd>Esc</kbd></button><button class="btn pri" id="do-switch">Close them and switch</button></footer>`;
  }
  function wireSwap(root) {
    const { to } = Quiet.pair(), b = root.querySelector('#do-switch');
    b.focus({ preventScroll: true });
    b.onclick = () => { root.classList.add('go'); Quiet.runSwitch(root, to, (i) => { root.dataset.step = i; if (i === 0) root.querySelectorAll('.procs2 tbody tr').forEach((r, n) => setTimeout(() => r.classList.add('gone'), n * 160)); }); };
  }
  /** Only the main screen is drawn so far: other screens say so instead of pretending. */
  const later = (name) => Motion.toast(`${name}: drawn after you pick a direction`);
  window.Tool = { HIST, LOG, now, history, spark, gauge, dayBars, bar, pc, state, stateWord, procs, log, swap, wireSwap, later, valueAt, RANGE };
})();
