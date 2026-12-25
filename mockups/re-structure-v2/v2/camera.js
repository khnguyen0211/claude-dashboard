// The plane and its camera. Every region is exactly one screen big, so at zoom 1 it IS the page. Flights go out, across and
// in (the further, the higher); a new target always starts from where the camera is now, so nothing has to be waited for.
(function () {
  const stage = document.getElementById('stage'), world = document.getElementById('world');
  /** Place on the plane: [column, row]. Accounts → machine → projects → the open project reads left to right. */
  const MAP = {
    accounts: { at: [-1, 0], name: 'Accounts' },
    home: { at: [0, 0], name: 'Machine' },
    projects: { at: [1, 0], name: 'Projects' },
    usage: { at: [0, -1], name: 'Usage' },
    harness: { at: [2, 0], name: 'Harness' },
    conversations: { at: [1, 1], name: 'Conversations' },
    source: { at: [2, 1], name: 'Source' },
  };
  const LINKS = [['accounts', 'home'], ['home', 'projects'], ['usage', 'home'], ['projects', 'conversations'], ['projects', 'harness'], ['conversations', 'source']];
  const g = { sw: 1, sh: 1, pad: 34, rw: 1, rh: 1, gx: 0, gy: 0, far: 0.2 };
  let cam = { x: 0, y: 0, z: 1 }, stop = () => {}, flying = false;
  const seen = [];

  function layout() {
    g.sw = stage.clientWidth;
    g.sh = stage.clientHeight;
    g.pad = innerWidth <= 640 ? 0 : 34;
    g.rw = g.sw - 2 * g.pad;
    g.rh = g.sh - 2 * g.pad;
    g.gx = g.rw * 0.13;
    const LABEL = 58;
    g.far = Math.min((g.sw - 56) / (4 * g.rw + 3 * g.gx), (g.sh - 24 - 3 * LABEL) / (3 * g.rh));
    g.gy = LABEL / g.far;
    for (const el of world.querySelectorAll('.region')) {
      const r = rect(el.dataset.r);
      Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${g.rw}px`, height: `${g.rh}px` });
    }
    trunk();
  }
  /** World rectangle of a region or of a free cell [col, row] (a span of columns is allowed). */
  function rect(key, span = 1) {
    const [c, r] = Array.isArray(key) ? key : MAP[key].at;
    return { x: c * (g.rw + g.gx), y: r * (g.rh + g.gy), w: g.rw * span + g.gx * (span - 1), h: g.rh };
  }
  const centre = (key) => { const r = rect(key); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
  /** Screen rectangle for the current camera. */
  const project = (r) => ({ x: (r.x - cam.x) * cam.z + g.sw / 2, y: (r.y - cam.y) * cam.z + g.sh / 2, w: r.w * cam.z, h: r.h * cam.z });
  const pose = {
    at: (key, z = 1) => ({ ...centre(key), z }),
    far: () => { const a = rect('accounts'), b = rect('source'), top = rect('usage'); return { x: (a.x + b.x + b.w) / 2, y: (top.y + b.y + b.h) / 2 - 26 / g.far, z: g.far }; },
    locked: () => { const f = pose.far(); return { ...f, z: g.far * 1.5 }; },
  };

  function apply() {
    world.style.transform = `translate(${(g.sw / 2 - cam.x * cam.z).toFixed(2)}px, ${(g.sh / 2 - cam.y * cam.z).toFixed(2)}px) scale(${cam.z.toFixed(5)})`;
    for (const el of world.querySelectorAll('.region')) {
      const p = project(rect(el.dataset.r));
      const vis = p.x < g.sw && p.y < g.sh && p.x + p.w > 0 && p.y + p.h > 0;
      el.style.visibility = vis ? '' : 'hidden';
    }
    stage.style.setProperty('--z', cam.z);
    seen.forEach((f) => f(cam, flying));
  }

  function fly(to, { jump = false, done } = {}) {
    stop();
    const from = { ...cam };
    const d = Math.hypot((to.x - from.x) / (g.rw + g.gx), (to.y - from.y) / (g.rh + g.gy));
    if (jump || !Motion.on() || (d < 0.001 && Math.abs(from.z - to.z) < 0.001)) { cam = { ...to }; flying = false; apply(); done?.(); return; }
    const dip = 1 - 0.42 * Math.min(1, d / 1.6) * Math.min(1, Math.min(from.z, to.z) / 0.6);
    const lz0 = Math.log(from.z), lz1 = Math.log(to.z), ld = Math.log(dip);
    flying = true;
    // one GPU layer per region while the text is already drawn sharp; from far away let it redraw, else it would arrive blurred
    world.classList.toggle('flying', from.z > 0.5);
    stop = Motion.tween(620 + 260 * Math.min(2.4, d) + 170 * Math.abs(lz1 - lz0), (k) => {
      const z = Math.exp(lz0 + (lz1 - lz0) * k + ld * Math.sin(Math.PI * k));
      // while zooming in a lot, the place is reached early (else the target would run off the screen)
      const m = Math.abs(lz1 - lz0) < 0.05 ? k : (1 / from.z - 1 / Math.exp(lz0 + (lz1 - lz0) * k)) / (1 / from.z - 1 / to.z);
      cam = { x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m, z };
      if (k >= 1) { cam = { ...to }; flying = false; world.classList.remove('flying'); }
      apply();
    }, Motion.ease.inOut, done);
  }

  /** Cables between regions, drawn in world units (behind the regions). */
  function trunk() {
    let svg = document.getElementById('trunk');
    if (!svg) {
      world.insertAdjacentHTML('afterbegin', '<svg id="trunk" aria-hidden="true"></svg>');
      svg = document.getElementById('trunk');
    }
    const paths = LINKS.map(([a, b]) => {
      const A = rect(a), B = rect(b), [ac, ar] = MAP[a].at, [bc, br] = MAP[b].at;
      const horizontal = ar === br && ac !== bc;
      const p = horizontal ? `M${A.x + A.w} ${A.y + A.h / 2}H${B.x}` : `M${A.x + A.w / 2} ${A.y + A.h}V${B.y}`;
      const live = (a === 'home' && b === 'projects') || (a === 'projects' && b === 'conversations');
      return `<path class="cable ${live ? 'live' : ''}" pathLength="1" d="${p}"/>`;
    });
    svg.innerHTML = paths.join('');
  }
  const neighbour = (key, dx, dy) => { const [c, r] = MAP[key].at; return Object.keys(MAP).find((k) => MAP[k].at[0] === c + dx && MAP[k].at[1] === r + dy); };

  window.Cam = { MAP, LINKS, g, layout, rect, project, pose, fly, apply, neighbour, onMove: (f) => seen.push(f), get now() { return cam; }, get flying() { return flying; } };
})();
