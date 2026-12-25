// Route, theme, language and state of a mockup page, kept in the URL hash so the review page (../index.html) shows the
// SAME screen in every version: #/<route>?theme=light|dark|auto&lang=vi|en&view=normal|loading&hour=auto|0..23
// Talks to the review page with postMessage (works from file://). Exposes window.Mock and window._ (en, vi) → the text
// in the chosen language: both texts always sit side by side, so none can be forgotten.
(function () {
  const ROUTES = ['lock', 'start', 'home', 'accounts', 'projects', 'conversations', 'usage', 'switch', 'command'];
  const OVERLAYS = ['switch', 'command'];
  const listeners = [];
  const media = matchMedia('(prefers-color-scheme: dark)');
  let lastPage = 'home', before = null;

  function read() {
    const [path, qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
    const q = new URLSearchParams(qs), one = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
    const hour = /^\d+$/.test(q.get('hour') ?? '') ? String(Math.min(23, +q.get('hour'))) : 'auto';
    return { route: ROUTES.includes(path) ? path : 'start', theme: one('theme', ['light', 'dark', 'auto'], 'auto'), lang: one('lang', ['vi', 'en'], 'vi'), view: one('view', ['normal', 'loading'], 'normal'), hour };
  }
  function write(patch) {
    const s = { ...read(), ...patch };
    location.hash = `/${s.route}?theme=${s.theme}&lang=${s.lang}&view=${s.view}&hour=${s.hour}`;
  }
  function apply() {
    const s = read(), resolved = s.theme === 'auto' ? (media.matches ? 'dark' : 'light') : s.theme, root = document.documentElement;
    const was = before;
    before = { ...s, resolved };
    if (!OVERLAYS.includes(s.route)) lastPage = s.route;
    const run = () => {
      Object.assign(root.dataset, { theme: resolved, view: s.view, lang: s.lang });
      root.lang = s.lang;
      Mock.lang = s.lang;
      for (const fn of listeners) fn({ ...s, resolved, page: OVERLAYS.includes(s.route) ? lastPage : s.route, overlay: OVERLAYS.includes(s.route) ? s.route : null }, was);
    };
    // Theme and language change as ONE soft pass over the page (each version styles it), never a flash
    const swap = was && (was.resolved !== resolved || was.lang !== s.lang) && was.route === s.route;
    if (swap && document.startViewTransition && !document.hidden && Mock.motion()) {
      root.dataset.pass = was.resolved !== resolved ? 'theme' : 'lang';
      const v = document.startViewTransition(run);
      v.ready.catch(() => {});
      v.finished.catch(() => {}).then(() => delete root.dataset.pass);
    } else run();
    if (parent !== window) parent.postMessage({ source: 'cad-mock', ...s }, '*');
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  window.Mock = {
    routes: ROUTES, lang: read().lang, read,
    still: false,
    motion: () => !calm.matches && !Mock.still,
    go: (route) => write({ route }),
    set: write,
    close: () => write({ route: lastPage }),
    onChange: (fn) => listeners.push(fn),
    start() {
      if (!location.hash) history.replaceState(null, '', '#/start?theme=auto&lang=vi&view=normal&hour=auto');
      apply();
    },
  };
  window._ = (en, vi) => (Mock.lang === 'vi' ? vi : en);

  addEventListener('hashchange', apply);
  media.addEventListener('change', apply);
  addEventListener('message', (e) => {
    if (e.data?.source !== 'cad-review') return;
    const patch = {};
    for (const k of ['route', 'theme', 'lang', 'view', 'hour']) if (e.data[k]) patch[k] = e.data[k];
    write(patch);
  });
})();
