// Home page clock: HH:MM:SS where each changed digit slides in, a seconds sweep bar, the time-of-day
// greeting (time-of-day.ts, shared with every page) and day / week / year progress.
import { PERIOD_NAMES, periodOf } from '../shared/time-of-day.ts';
import { locale } from '../shared/i18n.ts';
import { isoWeek, progressOf } from './calendar-progress.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** One clock group (HH, MM or SS): two digit slots; a changed digit slides up. Also the clock of "Hải đăng" (web/admin-home/). */
export function digitGroup(el: HTMLElement): (value: string, animate: boolean) => void {
  el.innerHTML = '<span class="digit"></span><span class="digit"></span>';
  const slots = [...el.children];
  return (value, animate) => {
    [...value].forEach((ch, i) => {
      const slot = slots[i];
      if (!slot) return;
      const current = slot.lastElementChild;
      if (current?.textContent === ch) return;
      const next = document.createElement('span');
      next.className = animate && current ? 'num in' : 'num';
      next.textContent = ch;
      if (current && animate) {
        current.className = 'num out';
        current.addEventListener('animationend', () => current.remove(), { once: true });
      } else current?.remove();
      slot.append(next);
    });
  };
}

export function startClock({ reducedMotion }: { reducedMotion: boolean }): void {
  const $ = (id: string) => document.getElementById(id) as HTMLElement;
  const groups = new Map([...document.querySelectorAll<HTMLElement>('.clock-group')].map((el) => [el.dataset['part'], digitGroup(el)]));
  const fill = $('second-fill');
  let first = true;

  function tick() {
    const now = new Date();
    const animate = !first && !reducedMotion;
    groups.get('h')?.(pad(now.getHours()), animate);
    groups.get('m')?.(pad(now.getMinutes()), animate);
    groups.get('s')?.(pad(now.getSeconds()), animate);

    // Seconds sweep: grow during the minute, jump back (no transition) at :00
    const s = now.getSeconds();
    fill.classList.toggle('no-anim', s === 0 || first);
    fill.style.transform = `scaleX(${(s + 1) / 60})`;

    const period = periodOf(now.getHours());
    $('greeting').textContent = period.greeting;
    $('period-icon').textContent = period.icon;
    $('period-name').textContent = PERIOD_NAMES[period.key]; // shown only by the "Bàn điều khiển" sky window
    $('date').textContent = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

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
  setTimeout(
    () => {
      tick();
      setInterval(tick, 1000);
    },
    1000 - (Date.now() % 1000),
  );
}
