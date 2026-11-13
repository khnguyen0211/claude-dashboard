// Light / dark toggle (remembered per browser, if storage is available) and the mobile sidebar drawer.
(function () {
  const docs = window.LearningDocs;
  if (!docs) return;
  const KEY = 'learning-theme';
  const html = document.documentElement;
  const button = document.querySelector('[data-action="toggle-theme"]');

  const effectiveTheme = () =>
    html.dataset.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const paint = () => {
    if (button) button.innerHTML = effectiveTheme() === 'dark' ? docs.icon.moon : docs.icon.sun;
  };

  button?.addEventListener('click', () => {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    html.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // storage blocked (private window, file:// policy): the toggle still works for this page
    }
    paint();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  paint();

  // Drawer: the sidebar slides in under 900px.
  const toggle = document.querySelector('[data-action="toggle-sidebar"]');
  const setOpen = (open) => {
    document.body.classList.toggle('sidebar-open', open);
    toggle?.setAttribute('aria-expanded', String(open));
  };
  toggle?.addEventListener('click', () => setOpen(!document.body.classList.contains('sidebar-open')));
  document.getElementById('sidebar')?.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
})();
