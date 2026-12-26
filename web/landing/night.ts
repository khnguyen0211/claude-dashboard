// "One night on watch" (plan 17): the chapter being read decides where the camera stands, what hour it is and which screen of the app is
// shown. On a narrow window each screen stands under its own words instead of in the picture.
import { NIGHT, clockOf } from './scene/stands.ts';
import type { WatchFrame } from './scene/watch-frame.ts';

const NARROW = '(max-width: 900px)';
const TRAVEL_MS = 2600;

export function startNight(section: HTMLElement, frame: WatchFrame): void {
  const chapters = [...section.querySelectorAll<HTMLElement>('.chapter')];
  const screens = [...section.querySelectorAll<HTMLElement>('.screen')];
  const [clock, inPicture] = [section.querySelector('.sky-clock'), section.querySelector('.screens')];
  let now = -1;

  frame.onStep = ({ hour }) => {
    if (clock) clock.textContent = clockOf(hour);
  };
  const read = (at: number): void => {
    const [stand, before] = [NIGHT[at], now];
    if (!stand || at === now) return;
    now = at;
    for (const list of [chapters, screens]) list.forEach((el, i) => el.classList.toggle('is-now', i === at));
    if (before < 0) frame.set(stand);
    else frame.go(stand, TRAVEL_MS + Math.min(Math.abs(at - before) - 1, 2) * 500);
  };
  const reading = new IntersectionObserver(
    (entries) => entries.filter((e) => e.isIntersecting).forEach((e) => read(chapters.indexOf(e.target as HTMLElement))),
    { rootMargin: '-46% 0px -46% 0px' },
  );
  chapters.forEach((chapter) => reading.observe(chapter));
  read(0);

  const narrow = matchMedia(NARROW);
  const place = (): void => screens.forEach((screen, i) => (narrow.matches ? chapters[i] : inPicture)?.append(screen));
  narrow.addEventListener('change', place);
  place();
}
