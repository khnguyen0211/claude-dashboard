// What every landing page of this round does the same way: two languages, light / dark, text that arrives softly, copy buttons, and the
// talk with the review page (../index.html). Address: #theme=light|dark|auto&lang=en|vi&go=<section id>
(() => {
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new Set();
  const read = () => {
    const q = new URLSearchParams(location.hash.slice(1));
    const pick = (key, list, fallback) => (list.includes(q.get(key)) ? q.get(key) : fallback);
    return { theme: pick('theme', ['light', 'dark', 'auto'], root.dataset.default ?? 'auto'), lang: pick('lang', ['en', 'vi'], 'en'), go: q.get('go') };
  };
  let state = read();
  const themeNow = () => (state.theme === 'auto' ? (media.matches ? 'dark' : 'light') : state.theme);

  /* ---- Two languages: English in the page, Vietnamese beside it in data-vi ---- */
  function speak() {
    root.lang = state.lang;
    for (const el of document.querySelectorAll('[data-vi]')) {
      el.dataset.en ??= el.innerHTML;
      el.innerHTML = el.dataset[state.lang];
      if (el.matches('[data-words]')) words(el);
    }
    for (const el of document.querySelectorAll('[data-vi-label]')) {
      el.dataset.enLabel ??= el.getAttribute('aria-label');
      el.setAttribute('aria-label', el.dataset[state.lang === 'vi' ? 'viLabel' : 'enLabel']);
    }
    document.title = state.lang === 'vi' ? (root.dataset.titleVi ?? document.title) : (root.dataset.titleEn ??= document.title);
    document.querySelectorAll('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setLang === state.lang)));
  }

  /** A heading rises word by word; a screen reader still hears one sentence. */
  function words(el) {
    let i = 0;
    const wrap = (node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === 3) {
          const parts = child.textContent.split(/(\s+)/).filter(Boolean);
          child.replaceWith(
            ...parts.map((part) => {
              if (/^\s+$/.test(part)) return document.createTextNode(' ');
              const word = document.createElement('span');
              word.className = 'w';
              word.style.setProperty('--w', i++);
              word.append(part);
              return word;
            }),
          );
        } else if (child.nodeType === 1 && child.tagName !== 'BR') wrap(child);
      }
    };
    wrap(el);
  }

  /* ---- Text arrives when it comes into view, and again after the reader has gone back above it ---- */
  const arrive = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (isIntersecting) target.classList.add('is-in');
        else if (boundingClientRect.top > innerHeight * 0.95) target.classList.remove('is-in');
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: [0, 0.12] },
  );

  /* ---- Light / dark: the new colours rise over the page like the tide, as in the app ---- */
  function dress() {
    root.dataset.theme = themeNow();
    listeners.forEach((fn) => fn({ ...state, resolved: themeNow() }));
  }
  function change(patch) {
    const before = { ...state, resolved: themeNow() };
    state = { ...state, ...patch };
    const apply = () => {
      if (before.lang !== state.lang) speak();
      dress();
    };
    if (before.resolved !== themeNow() && document.startViewTransition && !calm.matches && !document.hidden) {
      root.dataset.pass = 'theme';
      document.startViewTransition(apply).finished.finally(() => delete root.dataset.pass);
    } else apply();
    const q = new URLSearchParams({ theme: state.theme, lang: state.lang });
    history.replaceState(null, '', `#${q}`);
    parent.postMessage({ from: 'landing', theme: state.theme, resolved: themeNow(), lang: state.lang }, '*');
  }

  function goTo(id, smooth = true) {
    const to = document.getElementById(id);
    if (to) window.scrollTo({ top: id === 'top' ? 0 : to.getBoundingClientRect().top + scrollY - (Number(to.dataset.offset) || 0), behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
  }

  document.addEventListener('click', async (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link) {
      e.preventDefault();
      goTo(link.getAttribute('href').slice(1));
      document.body.classList.remove('menu-open');
    }
    const lang = e.target.closest('[data-set-lang]');
    if (lang) change({ lang: lang.dataset.setLang });
    if (e.target.closest('[data-theme-key]')) change({ theme: themeNow() === 'dark' ? 'light' : 'dark' });
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const text = document.querySelector(copy.dataset.copy).innerText.trim();
      const said = await navigator.clipboard?.writeText(text).then(
        () => true,
        () => false,
      );
      if (!said) return;
      copy.classList.add('is-copied');
      setTimeout(() => copy.classList.remove('is-copied'), 1600);
    }
  });
  window.addEventListener('message', ({ data }) => {
    if (data?.to !== 'landing') return;
    if (data.set) change(data.set);
    if (data.go) goTo(data.go, false);
  });
  media.addEventListener('change', () => state.theme === 'auto' && dress());

  window.Landing = {
    get lang() {
      return state.lang;
    },
    get theme() {
      return themeNow();
    },
    tr: (en, vi) => (state.lang === 'vi' ? vi : en),
    /** Called now and at every change of language or light / dark. */
    onChange(fn) {
      listeners.add(fn);
      fn({ ...state, resolved: themeNow() });
    },
    goTo,
    calm,
    /** Runs `enter` each time `el` comes into view from below, `leave` when the reader has gone back above it. */
    whenSeen(el, enter, { leave, part = 0.35 } = {}) {
      let inside = false;
      new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting && e.intersectionRatio >= part * 0.98 && !inside) {
            inside = true;
            enter();
          } else if (!e.isIntersecting && e.boundingClientRect.top > 0 && inside) {
            inside = false;
            leave?.();
          }
        },
        { threshold: [0, part] },
      ).observe(el);
    },
  };

  root.classList.add('js');
  root.dataset.theme = themeNow();
  document.addEventListener('DOMContentLoaded', () => {
    speak();
    dress(); // whoever writes text of its own does it again, now in the page's language
    document.querySelectorAll('[data-in], [data-words]').forEach((el) => arrive.observe(el));
    const bar = document.querySelector('.bar');
    const onScroll = () => bar?.classList.toggle('is-off', scrollY > innerHeight * 0.72);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    parent.postMessage({ from: 'landing', theme: state.theme, resolved: themeNow(), lang: state.lang, sections: [...document.querySelectorAll('[data-section]')].map((s) => ({ id: s.id, name: s.dataset.section })) }, '*');
    if (state.go) requestAnimationFrame(() => goTo(state.go, false));
  });
})();
