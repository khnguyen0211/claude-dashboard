// Route / theme / state of a mockup page (staging-1 adds 'start' = the homepage "/" once unlocked; 'lock' = the same
// homepage while locked), kept in the URL hash so the review page (../index.html) can show
// the SAME screen in every direction: #/<route>?theme=light|dark|auto&view=normal|loading.
// Talks to the review page with postMessage (works from file://, where frames cannot read each other).
(function () {
  const ROUTES = ['start', 'lock', 'home', 'accounts', 'projects', 'conversations', 'source', 'harness', 'usage', 'switch', 'command'];
  const OVERLAYS = { switch: 'accounts', command: null }; // overlay route → page drawn under it (null = last page)
  const listeners = [];
  let lastPage = 'home';
  const media = matchMedia('(prefers-color-scheme: dark)');

  function read() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs = ''] = raw.split('?');
    const q = new URLSearchParams(qs);
    const route = ROUTES.includes(path) ? path : 'home';
    const theme = ['light', 'dark', 'auto'].includes(q.get('theme')) ? q.get('theme') : 'auto';
    const view = q.get('view') === 'loading' ? 'loading' : 'normal';
    return { route, theme, view };
  }

  function write(next) {
    const s = { ...read(), ...next };
    location.hash = `/${s.route}?theme=${s.theme}&view=${s.view}`;
  }

  function apply() {
    const s = read();
    const resolved = s.theme === 'auto' ? (media.matches ? 'dark' : 'light') : s.theme;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.view = s.view;
    if (!(s.route in OVERLAYS)) lastPage = s.route;
    const base = s.route in OVERLAYS ? OVERLAYS[s.route] || lastPage : s.route;
    for (const fn of listeners) fn({ ...s, resolved, base });
    parent !== window && parent.postMessage({ source: 'cad-mock', ...s }, '*');
  }

  window.Mock = {
    routes: ROUTES,
    read,
    go: (route) => write({ route }),
    set: (patch) => write(patch),
    /** Close an overlay route (popup, Ctrl K): back to the page under it. */
    close: () => write({ route: OVERLAYS[read().route] || lastPage }),
    onChange(fn) {
      listeners.push(fn);
    },
    start() {
      if (!location.hash) history.replaceState(null, '', '#/home?theme=auto&view=normal');
      apply();
    },
  };

  addEventListener('hashchange', apply);
  media.addEventListener('change', apply);
  addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.source !== 'cad-review') return;
    const patch = {};
    for (const k of ['route', 'theme', 'view']) if (d[k]) patch[k] = d[k];
    write(patch);
  });
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      write({ route: 'command' });
    } else if (e.key === 'Escape' && read().route in OVERLAYS) {
      Mock.close();
    }
  });
  // Any element with data-go="<route>" navigates (links, rows, buttons)
  addEventListener('click', (e) => {
    const el = e.target.closest('[data-go]');
    if (!el) return;
    e.preventDefault();
    write({ route: el.dataset.go });
  });
})();
