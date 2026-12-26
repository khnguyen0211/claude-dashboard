// v1: where the camera stands in each part of the page, and what makes it move. A scene moves when a chapter begins, once, and rests.
(() => {
  const $ = (s, at = document) => at.querySelector(s);
  const $$ = (s, at = document) => [...at.querySelectorAll(s)];
  const { START, wear, packs } = WatchScene;

  /** Where the beam comes to rest: away from the words. */
  const REST = 0.3;
  const HERO = { ...START, hour: 20, tilt: 0.02, shift: 0.33, zoom: 1.6, open: 1, turn: REST };
  /** One place to stand for each chapter; the hour runs on from one to the next. */
  const STANDS = [
    { x: 0, y: 1.9, z: 12.6, pan: 0, shift: 0.16, zoom: 1.42, tilt: -0.05, hour: 19.5, open: 1, turn: 0 },
    { x: 2.4, y: 5.2, z: 5.2, pan: 0.42, shift: 0.02, zoom: 1.28, tilt: -0.24, hour: 21.083, open: 1, turn: 1.4 },
    { x: -5.6, y: 0.9, z: 10.4, pan: -0.42, shift: 0.1, zoom: 1.5, tilt: -0.1, hour: 21.1, open: 1, turn: 2 },
    { x: 3.7, y: 1.7, z: 5.4, pan: 0.16, shift: 0.05, zoom: 1.3, tilt: -0.24, hour: 23.5, open: 1, turn: 2.55 },
    { x: 1.4, y: 2.6, z: 15.5, pan: 0.06, shift: 0.1, zoom: 1.3, tilt: -0.02, hour: 30.333, open: 0, turn: 3 },
  ];

  const stage = WatchScene.createStage(() => {
    if (Landing.calm.matches) return hero.set(HERO);
    // The opening: the lamp is lit and the beam goes round once
    hero.go({ open: 1, turn: REST }, 3600, { delay: 500 });
    hero.go({ z: HERO.z, hour: HERO.hour }, 4200, { delay: 200 });
  });
  const day = () => Landing.theme === 'light';
  const heroHour = () => (day() ? 7.6 : 20);

  const hero = stage.frame($('#hero-scene'), { ...HERO, open: 0, turn: REST - 1, z: 14.2, hour: heroHour() - 0.5 });
  hero.narrowTilt = -0.02;
  hero.narrowShift = 0.0;
  const watch = stage.frame($('#watch-scene'), { ...STANDS[0] });
  watch.narrowShift = 0.04;
  const island = stage.frame($('#season-scene'), { ...START, shift: 0.34, zoom: 1.5, tilt: 0.02, open: 1, turn: REST });
  const last = stage.frame($('#close-scene'), { ...START, x: -3.4, y: 2.2, z: 14.8, pan: -0.2, shift: 0.32, zoom: 1.35, tilt: -0.02, hour: 5.7, open: 1, turn: REST });

  /* ---- "Use" in the opening: the watch changes, the light goes round ---- */
  UI.onUse(() => hero.go({ turn: Math.round(hero.values.turn - REST) + 1 + REST }, 3400));

  /* ---- One night ---- */
  const chapters = $$('.chapter');
  const panels = $$('.watch .panel');
  const clock = $('#sky-time');
  let now = 0;
  const show = (at) => {
    now = at;
    chapters.forEach((c, i) => c.classList.toggle('is-now', i === at));
    panels.forEach((p, i) => p.classList.toggle('is-now', i === at));
  };
  const two = (n) => String(n).padStart(2, '0');
  const readClock = () => {
    const minutes = Math.round(watch.values.hour * 60) % 1440;
    clock.textContent = `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
  };
  const step = watch.step.bind(watch);
  watch.step = (t) => {
    step(t);
    readClock();
  };
  const reading = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const at = Number(e.target.dataset.at);
        if (!e.isIntersecting || at === now) continue;
        const far = Math.abs(at - now);
        show(at);
        watch.go(STANDS[at], 2600 + Math.min(far - 1, 2) * 500).then(readClock);
      }
    },
    { rootMargin: '-46% 0px -46% 0px' },
  );
  chapters.forEach((c) => reading.observe(c));
  show(0);
  // On a phone each screen stands under its own words
  const phone = matchMedia('(max-width: 900px)');
  const place = () => panels.forEach((p, i) => (phone.matches ? $('.slot', chapters[i]) : $('.panels')).append(p));
  phone.addEventListener('change', place);
  place();

  /* ---- Seasons ---- */
  const NAMES = { spring: ['Spring', 'Xuân'], summer: ['Summer', 'Hạ'], autumn: ['Autumn', 'Thu'], winter: ['Winter', 'Đông'], tet: ['Lunar New Year', 'Tết'], 'mid-autumn': ['Mid-Autumn', 'Trung thu'], halloween: ['Halloween', 'Halloween'], christmas: ['Christmas', 'Giáng sinh'], valentine: ['Valentine', 'Valentine'] };
  const ORDER = Object.keys(NAMES);
  const weather = new Weather($('#season-scene'), 0.52);
  const row = $('#season-keys');
  let season = 'autumn';
  const player = new AppParts.MusicPlayer(() => $('#music').setAttribute('aria-pressed', String(player.on)));
  const wearSeason = (id, ms) => {
    season = id;
    document.documentElement.dataset.scenery = id; // the music follows this, as in the app
    wear(island, id, ms);
    weather.air(packs[id].air[Landing.theme]);
    $$('button', row).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.season === id)));
  };
  row.addEventListener('click', (e) => {
    const key = e.target.closest('[data-season]');
    if (!key) return;
    wearSeason(key.dataset.season);
    if (!island.moving || island.values.wear < 0.1) island.go({ turn: Math.round(island.values.turn - REST) + 1 + REST }, 4200);
  });
  $('#music').addEventListener('click', () => player.turn(!player.on));

  Landing.onChange(({ lang }) => {
    row.innerHTML = ORDER.map((id) => `<button type="button" data-season="${id}" aria-pressed="${id === season}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${packs[id].sign}"/></svg>${NAMES[id][lang === 'vi' ? 1 : 0]}</button>`).join('');
    HERO.hour = heroHour();
    if (!hero.moving) hero.set({ hour: HERO.hour });
    island.set({ hour: day() ? 9.6 : 20.4 });
    island.look = season;
    weather.air(packs[season].air[Landing.theme]);
    document.documentElement.dataset.scenery = season;
    stage.frames.forEach((f) => f.touch());
  });
  window.PAGE = { stage, hero, watch, island, last };
})();
