// v2: the map that can be pressed, the tide, the two boats, four seasons. Every picture is the same world from another place.
(() => {
  const $ = (s, at = document) => at.querySelector(s);
  const { START, ISLES, project, round, leave } = MapScene;
  const { accounts } = UI;
  const at = (id) => accounts.findIndex((a) => a.id === id);
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    return el;
  };

  /* ---- The map ---- */
  const HOME = { ...START, x: 0.4, y: 16.5, z: 19.5, ax: 0.4, az: -3.8, px: 0.16, py: -0.115, fov: 1.52 };
  const stage = MapScene.createStage(() => {
    pins.classList.add('is-set');
    if (Landing.calm.matches) return map.set(HOME);
    // The opening: down from high above to the island that has the light, once
    map.go({ x: HOME.x, y: HOME.y, z: HOME.z }, 4200, { ease: GlStage.soft });
    map.go({ turn: 0 }, 5200, { ease: GlStage.soft });
  });
  const map = stage.frame($('#map-scene'), { ...HOME, y: 25, z: 24, turn: -0.7 });
  Object.assign(map, { sway: true, from: 0, to: 0, look: 'summer', narrowBack: 1.42, narrowUp: -0.2, hazeFrom: 1.08, hazeTo: 1.72, boats: [round(0, 0, 5.6, 5.1, 2.2, 0.035), round(8.7, -5.2, 4.4, 4, 0.4, -0.04), round(-3.4, -6.4, 2.6, 1.7, 1.2, 0.05)] });

  const pins = $('#pins');
  function drawPins() {
    pins.innerHTML = accounts
      .map((a) => {
        const on = a.id === UI.active;
        const week = Landing.tr(`week ${a.week}%`, `tuần ${a.week}%`);
        const body = `<b>${a.name}</b><span class="${a.week >= 80 ? 'is-warn' : ''}">${week}</span><em>${on ? Landing.tr('In use', 'Đang dùng') : Landing.tr('Use', 'Dùng')}</em>`;
        return on ? `<div class="pin is-on" data-id="${a.id}">${body}</div>` : `<button class="pin" type="button" data-id="${a.id}" data-use="${a.id}" aria-label="${Landing.tr(`Use ${a.name}`, `Dùng ${a.name}`)}">${body}</button>`;
      })
      .join('');
    placePins();
  }
  function placePins() {
    const [w, h] = map.box;
    for (const pin of pins.children) {
      const [x, z, , tall] = ISLES[at(pin.dataset.id)];
      const [px, py] = project(map, [x - 0.1, 0.82 + tall + 1.05, z - 0.25]);
      const half = pin.offsetWidth / 2;
      const left = Math.min(w - half - 10, Math.max(half + 10, px * w));
      pin.style.transform = `translate(${Math.round(left - half)}px, ${Math.round(py * h - pin.offsetHeight)}px)`;
    }
  }
  const step = map.step.bind(map);
  map.step = (now) => {
    const was = map.moving;
    step(now);
    if (was) placePins();
  };
  new ResizeObserver(placePins).observe($('#map-scene'));

  /* ---- The light flies over ---- */
  UI.onUse((id, from) => {
    Object.assign(map, { from: at(from), to: at(id) });
    map.values.pass = 0;
    map.go({ pass: 1 }, 2600, { ease: (x) => x });
    drawPins();
    pins.querySelector('button')?.blur();
    showTide(2200);
  });

  /* ---- The tide: the account in use, the more it has used the lower the water ---- */
  const tide = stage.frame($('#tide-scene'), { ...START, x: 0.3, y: 10.6, z: 11.6, ax: 0.1, az: 0.2, px: 0.05, py: -0.12, fov: 1.72, tide: 0.16 });
  Object.assign(tide, { look: 'summer', hazeFrom: 3, hazeTo: 6, narrowBack: 1, narrowUp: -0.12, boats: [null, null, null] });
  const gauge = $('.gauge');
  const level = (used) => 0.17 - used * 0.0056;
  const usedAt = (y) => (0.17 - y) / 0.0056;
  const tideStep = tide.step.bind(tide);
  tide.step = (now) => {
    tideStep(now);
    const used = Math.round(usedAt(tide.values.tide));
    gauge.style.setProperty('--at', `${Math.max(8, used)}%`);
    $('#gauge').textContent = `${used}%`;
  };
  function showTide(ms) {
    const i = at(UI.active);
    const [x, z] = ISLES[i];
    Object.assign(tide, { from: i, to: i });
    tide.go({ x: x + 0.3, z: z + 11.6, ax: x + 0.1, az: z + 0.2, tide: level(accounts[i].week) }, ms);
  }
  Landing.whenSeen($('.tide-view'), () => showTide(3400), { leave: () => tide.set({ tide: level(0) }) });

  /* ---- What crosses over ---- */
  const crossing = $('#crossing');
  Landing.whenSeen(crossing, () => crossing.classList.add('is-on'), { leave: () => crossing.classList.remove('is-on') });

  /* ---- Two boats leave their piers, once ---- */
  const boats = stage.frame($('#boats-scene'), { ...START, x: 3.6, y: 9.6, z: 14.6, ax: 3.6, az: -0.6, px: -0.08, py: 0.02, fov: 1.72 });
  Object.assign(boats, { look: 'summer', hazeFrom: 1.6, hazeTo: 3.4, narrowBack: 1.35, narrowUp: 0.05, boats: [leave([0.95, 3.6], [1.5, 6.4], [-2.8, 5.4]), leave([9.5, -2.2], [7.6, 1.2], [3.7, 2.4]), round(14, -9, 3, 2, 1, 0.03)] });
  Landing.whenSeen($('#boats-scene'), () => boats.go({ sail: 1 }, 7000, { ease: GlStage.soft }), { leave: () => boats.set({ sail: 0 }) });

  /* ---- The route: five turns, a second route after the third ---- */
  const chart = $('#chart');
  for (const [cx, cy, n] of [[235, 150, 4], [985, 270, 5], [470, 440, 3]]) for (let i = 1; i <= n; i++) {
    const r = i * 34;
    let d = '';
    for (let a = 0; a <= 36; a++) {
      const t = (a / 36) * Math.PI * 2;
      const k = r * (1 + 0.16 * Math.sin(t * 2 + cx) + 0.09 * Math.sin(t * 3 - cy + i * 0.3));
      d += `${a ? 'L' : 'M'}${(cx + Math.cos(t) * k * 1.35).toFixed(1)} ${(cy + Math.sin(t) * k * 0.82).toFixed(1)}`;
    }
    $('.depth', chart).append(svg('path', { d: `${d}Z` }));
  }
  for (let x = 120; x < 1200; x += 120) $('.grid', chart).append(svg('path', { d: `M${x} 0V14M${x} 506V520` }));
  for (let y = 80; y < 520; y += 90) $('.grid', chart).append(svg('path', { d: `M0 ${y}H14M1186 ${y}H1200` }));
  const MARKS = [[90, 372, 1, 200], [340, 280, 2, 650], [600, 196, 3, 1050], [850, 190, 4, 1500], [1110, 110, 5, 2000], [830, 404, 6, 2900], [1100, 352, 7, 3300]];
  function drawMarks() {
    const box = $('.marks', chart);
    box.replaceChildren();
    for (const [x, y, n, ms] of MARKS) {
      const g = svg('g', { class: n === 3 ? 'is-from' : n > 5 ? 'is-new' : '', style: `--at:${ms}` });
      g.append(svg('circle', { cx: x, cy: y, r: 25 }), svg('text', { x, y: y + 7 }, String(n)));
      if (n === 3) g.append(svg('text', { class: 'note', x: x - 60, y: y - 42 }, Landing.tr('Branch from here', 'Rẽ nhánh từ đây')));
      box.append(g);
    }
  }
  Landing.whenSeen(chart, () => chart.classList.add('is-on'), { leave: () => chart.classList.remove('is-on') });

  /* ---- Four seasons ---- */
  const NAMES = { spring: ['Spring', 'Xuân'], summer: ['Summer', 'Hạ'], autumn: ['Autumn', 'Thu'], winter: ['Winter', 'Đông'] };
  const row = $('#year-row');
  const player = new AppParts.MusicPlayer(() => tellSeasons());
  row.innerHTML = Object.keys(NAMES).map((id) => `<button class="season" type="button" data-season="${id}" aria-pressed="false"><i class="scene"></i><span><b></b><svg class="ic on-key" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l10-6.500z"/></svg><svg class="ic off" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 6v12M15.500 6v12"/></svg></span></button>`).join('');
  [...row.children].forEach((key, i) => {
    const [x, z] = ISLES[1];
    const frame = stage.frame($('.scene', key), { ...START, x: x + 0.3, y: 8.6, z: z + 11.4, ax: x + 0.1, az: z, px: 0, py: -0.03, fov: 1.9 });
    Object.assign(frame, { from: 1, to: 1, look: key.dataset.season, hazeFrom: 3, hazeTo: 6, narrowBack: 1.12, narrowUp: -0.05, boats: [null, null, null] });
    frame.lived = i * 7;
  });
  function tellSeasons() {
    const on = player.on && document.documentElement.dataset.scenery;
    for (const key of row.children) {
      const [en, vi] = NAMES[key.dataset.season];
      $('b', key).textContent = Landing.tr(en, vi);
      key.setAttribute('aria-pressed', String(on === key.dataset.season));
      key.setAttribute('aria-label', Landing.tr(`Play the music of ${en.toLowerCase()}`, `Nghe nhạc mùa ${vi.toLowerCase()}`));
    }
  }
  row.addEventListener('click', (e) => {
    const key = e.target.closest('.season');
    if (!key) return;
    const same = document.documentElement.dataset.scenery === key.dataset.season;
    document.documentElement.dataset.scenery = key.dataset.season;
    player.turn(!(player.on && same));
    tellSeasons();
  });

  /* ---- The end of the page is the other half of the day ---- */
  const last = stage.frame($('#close-scene'), { ...START, x: 1, y: 11, z: 21, ax: 1, az: -4, px: 0, py: -0.02, fov: 1.7 });
  Object.assign(last, { from: 0, to: 0, look: 'summer', air: () => (Landing.theme === 'dark' ? 'light' : 'dark'), hazeFrom: 1.5, hazeTo: 2.7, narrowBack: 1.3, boats: [round(-3, 2, 2.6, 2, 2.2, 0.035), round(6, 3, 2.4, 1.7, 0.4, -0.04), null] });
  UI.onUse((id) => Object.assign(last, { from: at(id), to: at(id) }) && last.touch());

  Landing.onChange(() => {
    drawPins();
    drawMarks();
    tellSeasons();
    stage.frames.forEach((f) => f.touch());
  });
  document.fonts?.ready.then(placePins);
  window.PAGE = { stage, map, tide, boats, last };
})();
