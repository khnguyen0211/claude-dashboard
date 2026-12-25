// Motion helpers for this round (no library). Rules every version keeps: interruptible (a new target replaces the old
// one from where it is), never blocks input, stops in a hidden tab, and with prefers-reduced-motion (or the "m" key)
// everything jumps straight to its final state.
//   Motion.on()                         → is motion allowed now
//   Motion.spring({ x, to, … })         → { set(to), jump(v), get value } critically damped value, calls onUpdate(v)
//   Motion.tween(ms, fn(k), ease, done) → cancel()
//   Motion.loop(fn(now, dt))            → stop(); runs only while visible
//   Motion.enter(root, opts)            → [data-in] children appear top → bottom by their place on screen
//   Motion.count(root)                  → [data-count] numbers run from 0 (or their last value) to the real figure
(function () {
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  const on = () => !media.matches && !paused;
  const ease = {
    out: (k) => 1 - Math.pow(1 - k, 4),
    inOut: (k) => (k < 0.5 ? 8 * k ** 4 : 1 - Math.pow(-2 * k + 2, 4) / 2),
    linear: (k) => k,
  };

  function tween(ms, fn, e = ease.out, done) {
    if (!on() || ms <= 0) {
      fn(1);
      done?.();
      return () => {};
    }
    let id, t0;
    const step = (t) => {
      t0 ??= t;
      const k = Math.min(1, (t - t0) / ms);
      fn(e(k));
      if (k < 1) id = requestAnimationFrame(step);
      else done?.();
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }

  /** One spring over a vector of numbers. */
  function spring({ x, stiffness = 170, damping = 26, onUpdate, eps = 0.001 }) {
    let cur = [...x], vel = x.map(() => 0), to = [...x], id = 0, last = 0;
    const step = (t) => {
      const dt = Math.min(0.032, (t - last) / 1000 || 0.016);
      last = t;
      for (let s = 0; s < 2; s++) {
        for (let i = 0; i < cur.length; i++) {
          const a = -stiffness * (cur[i] - to[i]) - damping * vel[i];
          vel[i] += (a * dt) / 2;
          cur[i] += (vel[i] * dt) / 2;
        }
      }
      const span = Math.max(...to.map(Math.abs), 1);
      const moving = cur.some((v, i) => Math.abs(v - to[i]) > eps * span * 0.01 || Math.abs(vel[i]) > eps * span * 0.01);
      if (!moving) cur = [...to];
      onUpdate(cur);
      id = moving ? requestAnimationFrame(step) : 0;
    };
    return {
      set(next) {
        to = [...next];
        if (!on()) return this.jump(next);
        if (!id) {
          last = performance.now();
          id = requestAnimationFrame(step);
        }
      },
      jump(next) {
        cancelAnimationFrame(id);
        id = 0;
        cur = [...next];
        to = [...next];
        vel = vel.map(() => 0);
        onUpdate(cur);
      },
      get value() { return cur; },
      get target() { return to; },
    };
  }

  function loop(fn) {
    let id = 0, last = 0, stopped = false;
    const step = (t) => {
      if (stopped) return;
      if (!document.hidden) fn(t, Math.min(0.05, (t - last) / 1000 || 0.016));
      last = t;
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => { stopped = true; cancelAnimationFrame(id); };
  }

  function enter(root, { span = 620, ms = 460, y = 14, from = null } = {}) {
    if (!on()) return;
    const h = innerHeight;
    for (const el of root.querySelectorAll('[data-in]')) {
      const r = el.getBoundingClientRect();
      if (r.top > h || !r.width) continue;
      const kind = el.dataset.in;
      const delay = Math.max(0, ((r.top + (r.left / innerWidth) * 70) / h) * span);
      const first =
        kind === 'x' ? { transform: 'scaleX(0)', transformOrigin: '0 50%' }
        : kind === 'y' ? { transform: 'scaleY(0)', transformOrigin: '50% 100%' }
        : kind === 'left' ? { opacity: 0, transform: 'translateX(-18px)' }
        : from || { opacity: 0, transform: `translateY(${y}px)` };
      el.animate([first, { opacity: 1, transform: 'none', transformOrigin: first.transformOrigin }], { duration: ms, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    }
  }

  const lastCount = new Map();
  /** <b data-count="38" data-key="work-s">38</b>: runs to its real value; the last frame is always the real figure. */
  function count(root) {
    for (const el of root.querySelectorAll('[data-count]')) {
      const to = +el.dataset.count, key = el.dataset.key || '';
      const from = lastCount.get(key) ?? 0;
      if (key) lastCount.set(key, to);
      const digits = (el.dataset.count.split('.')[1] || '').length;
      if (from === to) continue;
      tween(900, (k) => (el.textContent = (from + (to - from) * k).toFixed(digits)));
    }
  }

  function toast(text) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.setAttribute('role', 'status');
      document.body.append(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  const listeners = [];
  window.Motion = {
    on, ease, tween, spring, loop, enter, count, toast,
    toggle() { paused = !paused; document.documentElement.dataset.motion = on() ? 'on' : 'off'; listeners.forEach((f) => f(on())); toast(paused ? 'Motion off' : 'Motion on'); },
    onToggle: (f) => listeners.push(f),
  };
  document.documentElement.dataset.motion = on() ? 'on' : 'off';
  media.addEventListener('change', () => { document.documentElement.dataset.motion = on() ? 'on' : 'off'; listeners.forEach((f) => f(on())); });
})();
