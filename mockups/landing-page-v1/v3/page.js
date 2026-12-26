// v3: the lens turns when another account is chosen, the beam uncovers the screens, light finds its way through the glass once.
(() => {
  const $ = (s, at = document) => at.querySelector(s);
  const $$ = (s, at = document) => [...at.querySelectorAll(s)];
  const { START } = LensScene;
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    return el;
  };

  /* ---- The lens. The panel on duty rests at the left, just off the eye ---- */
  const ASIDE = 1.28;
  const HOME = { ...START, zoom: 1.84, py: -0.045, turn: ASIDE, duty: 0, lamp: 1 };
  const stage = LensScene.createStage(() => {
    if (Landing.calm.matches) return lens.set(HOME);
    // The opening: the lamp is lit, the drum turns once and the beam passes the reader
    lens.go({ lamp: 1 }, 1700, { delay: 300 });
    lens.go({ turn: HOME.turn }, 4600, { delay: 300, ease: GlStage.soft });
    lens.go({ zoom: HOME.zoom }, 4600, { ease: GlStage.soft });
  });
  const lens = stage.frame($('#lens-scene'), { ...HOME, turn: ASIDE - 6, lamp: 0, zoom: 1.45 });
  Object.assign(lens, { narrowAt: [0, -0.02], narrowZoom: 1.18 });
  const names = UI.accounts.slice(0, 3);
  const pick = $('#pick');
  const drawPick = () => {
    pick.innerHTML = names.map((a) => `<button type="button" data-use="${a.id}" aria-pressed="${a.id === UI.active}"><i></i>${a.name}<small>${a.id === UI.active ? Landing.tr('in use', 'đang dùng') : Landing.tr(`week ${a.week}%`, `tuần ${a.week}%`)}</small></button>`).join('');
  };
  let duty = 0;
  UI.onUse((id) => {
    const now = Math.max(0, UI.accounts.findIndex((a) => a.id === id));
    // The next panel comes round, after one whole turn: the beam passes the reader on its way
    const steps = ((now - (((duty % 6) + 6) % 6) + 6) % 6) + 6;
    duty += steps;
    lens.go({ turn: duty + ASIDE }, 3600);
    lens.go({ duty }, 1500);
    const held = document.activeElement?.closest('#pick') ? id : null;
    drawPick();
    if (held) $(`[data-use="${held}"]`, pick)?.focus({ preventScroll: true });
  });

  /* ---- Four screens: the beam passes, the screen is there ---- */
  const view = $('#window');
  const tabs = $$('[data-tab]');
  let shown = null;
  function open(name, sweep = true) {
    if (name === shown) return;
    shown = name;
    tabs.forEach((t) => {
      t.setAttribute('aria-selected', String(t.dataset.tab === name));
      t.tabIndex = t.dataset.tab === name ? 0 : -1;
    });
    $$('.screen').forEach((s) => {
      const on = s.dataset.screen === name;
      s.classList.toggle('is-now', on);
      s.classList.toggle('is-new', on && sweep);
    });
    view.classList.remove('is-sweeping');
    void view.offsetWidth;
    view.classList.toggle('is-sweeping', sweep);
    tellWindow();
  }
  const tellWindow = () => ($('#window-name').textContent = $(`[data-tab="${shown}"] b`)?.textContent ?? '');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => open(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!to) return;
      e.preventDefault();
      const next = tabs[(i + to + tabs.length) % tabs.length];
      next.focus();
      open(next.dataset.tab);
    });
  });
  open('overview', false);
  Landing.whenSeen(view, () => {
    view.classList.remove('is-sweeping');
    const now = $('.screen.is-now');
    now.classList.remove('is-new');
    void view.offsetWidth;
    now.classList.add('is-new');
    view.classList.add('is-sweeping');
  }, { part: 0.3 });

  /* ---- Light through the glass: seven prisms, seven things that stay ---- */
  const SHARED = [['Conversation history', 'Lịch sử conversation'], ['Memory', 'Memory'], ['Folder trust', 'Quyền tin cậy thư mục'], ['CLAUDE.md', 'CLAUDE.md'], ['MCP servers', 'MCP servers'], ['Settings', 'Settings'], ['Skills, plugins', 'Skills, plugins']];
  const optics = $('#optics-map');
  function drawOptics() {
    const [lx, ly, gx] = [170, 242, 520];
    optics.replaceChildren();
    const defs = svg('defs', {});
    defs.innerHTML = '<radialGradient id="halo"><stop offset="0" stop-color="#ffc46b" stop-opacity=".75"/><stop offset=".35" stop-color="#ffc46b" stop-opacity=".22"/><stop offset="1" stop-color="#ffc46b" stop-opacity="0"/></radialGradient>';
    optics.append(defs, svg('circle', { class: 'halo', cx: lx, cy: ly, r: 170 }), svg('path', { class: 'axis', d: 'M40 242H1200' }));
    SHARED.forEach((name, i) => {
      const n = i - 3;
      const y = ly + n * 63;
      const h = 29;
      // The further from the axis, the steeper the prism; the middle one is a plain lens
      const lean = Math.abs(n) * 15;
      const d = n === 0 ? `M${gx} ${y - h}h14Q${gx + 58} ${y} ${gx + 14} ${y + h}h-14z` : n < 0 ? `M${gx} ${y - h}h12L${gx + 26 + lean} ${y + h}H${gx}z` : `M${gx} ${y - h}H${gx + 26 + lean}L${gx + 12} ${y + h}H${gx}z`;
      const mid = gx + 14 + lean / 2 + (n === 0 ? 14 : 0);
      for (const o of [-17, 0, 17]) optics.append(svg('path', { class: 'ray', pathLength: 100, style: `--n:${Math.abs(n)};opacity:${o ? 0.45 : 1}`, d: `M${lx} ${ly}L${gx} ${y + o * 0.8}L${mid} ${y + o}H840` }));
      optics.append(svg('path', { class: 'glass', d }));
      optics.append(svg('text', { x: 868, y: y + 8, style: `--n:${Math.abs(n)}` }, Landing.tr(...name)));
      if (i < 6) optics.append(svg('path', { class: 'rule', d: `M868 ${y + 31.5}H1200` }));
    });
    optics.append(svg('path', { class: 'brass', d: 'M150 280h40l8 26h-56zM128 310h84v14h-84z' }), svg('path', { class: 'flame', d: 'M170 198c22 26 28 40 28 52a28 28 0 0 1-56 0c0-12 6-26 28-52z' }), svg('rect', { class: 'brass', x: gx - 6, y: 12, width: 44, height: 9, rx: 4 }), svg('rect', { class: 'brass', x: gx - 6, y: 463, width: 44, height: 9, rx: 4 }));
    $('#optics-list').innerHTML = SHARED.map((name) => `<li>${Landing.tr(...name)}</li>`).join('');
  }
  Landing.whenSeen(optics, () => optics.classList.add('is-on'), { leave: () => optics.classList.remove('is-on') });

  const scale = $('#scale');
  $$('li', scale).forEach((li, i) => li.style.setProperty('--n', i));
  Landing.whenSeen(scale, () => scale.classList.add('is-on'), { leave: () => scale.classList.remove('is-on'), part: 0.5 });

  /* ---- Two beams, one to each side ---- */
  const two = stage.frame($('#two-scene'), { ...START, zoom: 1.75, py: 0.02, turn: 0, duty: 0, lamp: 0.0, pitch: 0.02 });
  Object.assign(two, { second: 3, dark: true, narrowAt: [0, 0.02], narrowZoom: 1.4 });
  Landing.whenSeen($('#two-scene'), () => {
    two.go({ lamp: 1 }, 1400);
    two.go({ turn: 1.5 }, 3400, { ease: GlStage.soft });
  }, { leave: () => two.set({ lamp: 0, turn: 0 }) });

  /* ---- Close to the glass ---- */
  const near = stage.frame($('#near-scene'), { ...START, zoom: 0.92, px: 0.16, py: -0.04, turn: -0.9, duty: 0, fog: 0.5 });
  Object.assign(near, { narrowAt: [0, -0.02], narrowZoom: 0.9 });
  Landing.whenSeen($('#near-scene'), () => near.go({ turn: 0.42 }, 5200, { ease: GlStage.soft }), { leave: () => near.set({ turn: -0.9 }) });

  Landing.onChange(() => {
    drawPick();
    drawOptics();
    tellWindow();
    stage.frames.forEach((f) => f.touch());
  });
  window.PAGE = { stage, lens, two, near };
})();
