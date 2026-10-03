// Home page clock: HH:MM:SS where each changed digit slides in, a seconds sweep bar,
// time-of-day greeting/period (drives the background palette) and day/week/year progress.

/** Time of day -> greeting, icon and background palette. Night starts at 22h, ends at 5h. */
export function periodOf(hour) {
  if (hour < 5) return { key: 'night', greeting: 'Khuya rồi, nhớ nghỉ ngơi nhé', icon: '🌙' };
  if (hour < 8) return { key: 'dawn', greeting: 'Chào buổi sáng sớm', icon: '🌅' };
  if (hour < 11) return { key: 'day', greeting: 'Chào buổi sáng', icon: '☀️' };
  if (hour < 14) return { key: 'day', greeting: 'Chào buổi trưa', icon: '☀️' };
  if (hour < 18) return { key: 'dusk', greeting: 'Chào buổi chiều', icon: '🌤️' };
  if (hour < 22) return { key: 'dusk', greeting: 'Chào buổi tối', icon: '🌆' };
  return { key: 'night', greeting: 'Chào buổi tối', icon: '🌙' };
}

/** ISO-8601 week number. */
export function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86_400_000 + 1) / 7);
}

/** Fraction of the current day / year elapsed (0..1). */
export function progressOf(now) {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const startOfNextYear = new Date(now.getFullYear() + 1, 0, 1);
  return {
    day: (now - startOfDay) / 86_400_000,
    year: (now - startOfYear) / (startOfNextYear - startOfYear),
    dayOfYear: Math.floor((startOfDay - startOfYear) / 86_400_000) + 1,
    daysInYear: Math.round((startOfNextYear - startOfYear) / 86_400_000),
  };
}

const pad = (n) => String(n).padStart(2, '0');

/** One clock group (HH, MM or SS): two digit slots; a changed digit slides up. */
function makeGroup(el) {
  el.innerHTML = '<span class="digit"></span><span class="digit"></span>';
  const slots = [...el.children];
  return (value, animate) => {
    [...value].forEach((ch, i) => {
      const slot = slots[i];
      const current = slot.lastElementChild;
      if (current?.textContent === ch) return;
      const next = document.createElement('span');
      next.className = animate && current ? 'num in' : 'num';
      next.textContent = ch;
      if (current && animate) {
        current.className = 'num out';
        current.addEventListener('animationend', () => current.remove(), { once: true });
      } else if (current) current.remove();
      slot.append(next);
    });
  };
}

export function startClock({ reducedMotion }) {
  const $ = (id) => document.getElementById(id);
  const groups = Object.fromEntries([...document.querySelectorAll('.clock-group')].map((el) => [el.dataset.part, makeGroup(el)]));
  const fill = $('second-fill');
  let first = true;

  function tick() {
    const now = new Date();
    const animate = !first && !reducedMotion;
    groups.h(pad(now.getHours()), animate);
    groups.m(pad(now.getMinutes()), animate);
    groups.s(pad(now.getSeconds()), animate);

    // Seconds sweep: grow during the minute, jump back (no transition) at :00
    const s = now.getSeconds();
    fill.classList.toggle('no-anim', s === 0 || first);
    fill.style.transform = `scaleX(${(s + 1) / 60})`;

    const period = periodOf(now.getHours());
    document.body.dataset.period = period.key;
    $('greeting').textContent = period.greeting;
    $('period-icon').textContent = period.icon;
    $('date').textContent = now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const p = progressOf(now);
    $('day-bar').style.width = `${(p.day * 100).toFixed(1)}%`;
    $('day-val').textContent = `${Math.floor(p.day * 100)}%`;
    $('year-bar').style.width = `${(p.year * 100).toFixed(1)}%`;
    $('year-val').textContent = `${p.dayOfYear}/${p.daysInYear}`;
    $('week-val').textContent = `${isoWeek(now)}`;
    first = false;
  }

  tick();
  // Align ticks to the start of each second so digits change exactly on time
  setTimeout(() => {
    tick();
    setInterval(tick, 1000);
  }, 1000 - (Date.now() % 1000));
}
