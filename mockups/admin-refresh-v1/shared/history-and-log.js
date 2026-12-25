// Sample history: how the limits filled up (the app keeps every /usage reading for 30 days in app.db) and the activity log
// (audit log + terminal launches). Exposes window.Hist: { series, valueAt, chart, log }.
(function () {
  const HOUR = 3600e3, DAY = 24 * HOUR, at = (d, h, m = 0) => new Date(2026, 10, d, h, m).getTime();
  // Windows of each account: [start, the figure it ended at]
  const WIN = {
    work: { s: [[at(21, 15, 10), 72], [at(21, 20, 30), 54], [at(22, 10, 40), 38]], w: [[at(12, 9), 83], [at(19, 9), 61]] },
    personal: { s: [[at(21, 14, 0), 88], [at(21, 19, 40), 95], [at(22, 10, 5), 91]], w: [[at(9, 21), 74], [at(16, 21), 88]] },
    team: { s: [[at(21, 15, 30), 31], [at(22, 11, 10), 64]], w: [[at(11, 7), 52], [at(18, 7), 35]] },
    side: { s: [[at(21, 16, 0), 22]], w: [[at(11, 7), 40], [at(18, 7), 12]] },
    lab: { s: [], w: [] },
  };
  /** Readings of one limit: [[t, %], …], uneven on purpose (usage comes in bursts). */
  function series(id, key) {
    const len = key === 's' ? 5 * HOUR : 7 * DAY, n = key === 's' ? 11 : 24, now = Time.now(), out = [];
    for (const [t0, peak] of WIN[id][key]) {
      const end = t0 + len, stop = Math.min(now, end);
      out.push([t0, 0]);
      for (let i = 1; i <= n; i++) {
        const f = i / n, wob = 0.5 + 0.5 * Math.sin(i * 2.3 + id.length);
        out.push([t0 + (stop - t0) * f * 0.97, Math.round(peak * Math.min(1, Math.pow(f, 0.8 + wob * 0.5)))]);
      }
      if (stop === end) out.push([end, 0]);
    }
    return out;
  }
  const valueAt = (pts, t) => { let v = null; for (const [x, y] of pts) { if (x > t) break; v = y; } return v; };
  const range = (r) => ({ from: Time.now() - (r === '24h' ? DAY : 7 * DAY), key: r === '24h' ? 's' : 'w', step: r === '24h' ? 4 * HOUR : DAY });

  /** Step chart of one account, with an 80% line and a probe under the pointer. */
  function chart(id, r = '7d') {
    const R = range(r), now = Time.now(), pts = series(id, R.key), X = (t) => ((t - R.from) / (now - R.from)) * 1000, Y = (v) => 100 - v;
    if (!pts.length) return '';
    let d = `M0 ${Y(valueAt(pts, R.from) ?? 0)}`, ticks = '';
    for (const [t, v] of pts) if (t > R.from && t <= now) d += `H${X(t).toFixed(1)}V${Y(v)}`;
    const first = new Date(R.from);
    first.setMinutes(0, 0, 0);
    first.setHours(R.step >= DAY ? 24 : Math.ceil((first.getHours() + 1) / 4) * 4);
    for (let t = first.getTime(); t < now; t += R.step) if (X(t) > 25 && X(t) < 955) ticks += `<span style="left:${X(t) / 10}%">${r === '24h' ? Fmt.hm(t) : Fmt.axis(t)}</span>`;
    return `<div class="hist" data-chart="${id}" data-range="${r}"><div class="plot"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="grid" d="M0 50H1000"/><path class="grid hi" d="M0 20H1000"/><path class="area" d="${d}H1000V100H0Z"/><path class="ln" d="${d}H1000"/></svg><i class="y" style="top:20%">80%</i><i class="y" style="top:50%">50%</i><div class="probe" hidden><b></b></div></div><div class="xt">${ticks}</div></div>`;
  }
  addEventListener('pointermove', (e) => {
    const plot = e.target.closest?.('.plot');
    document.querySelectorAll('.probe:not([hidden])').forEach((p) => { if (!plot?.contains(p)) p.hidden = true; });
    if (!plot || plot.closest('.mini')) return;
    const box = plot.closest('.hist'), R = range(box.dataset.range), r = plot.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), t = R.from + f * (Time.now() - R.from), v = valueAt(series(box.dataset.chart, R.key), t), p = plot.querySelector('.probe');
    p.hidden = v === null;
    p.style.cssText = `left:${f * 100}%;--y:${100 - v}%`;
    p.classList.toggle('flip', f > 0.7);
    p.firstChild.textContent = `${v}%  ${Fmt.when(t)}`;
  });

  // [time, kind, English, Vietnamese, about]
  const LOG = [
    [at(22, 14, 2), 'terminal', 'Opened a terminal', 'Mở terminal', 'sample-app'], [at(22, 11, 47), 'code', 'Session in VS Code', 'Session trong VS Code', 'sample-app'],
    [at(22, 11, 20), 'terminal', 'Opened a terminal', 'Mở terminal', 'landing-site'], [at(22, 11, 10), 'bolt', 'Started a session', 'Bắt đầu phiên', 'Team'],
    [at(22, 10, 38), 'swap', 'Switched account', 'Đổi account', 'Personal → Work'], [at(22, 10, 5), 'bolt', 'Started a session', 'Bắt đầu phiên', 'Personal'], [at(22, 9, 15), 'terminal', 'Opened a terminal', 'Mở terminal', 'sample-app'],
  ];
  window.Hist = { series, valueAt, chart, log: () => LOG.map(([t, kind, en, vi, on]) => ({ t, kind, what: _(en, vi), on })) };
})();
