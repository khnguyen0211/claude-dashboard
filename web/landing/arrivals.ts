// How text arrives on the landing page (plan 17): headings rise word by word (data-words), blocks fade up (data-arrive), once they come into
// view and again after the reader has gone back above them. The motion itself is CSS; less motion asked for = all of it stands there.
const SEEN = 0.12;

/** A heading in single words; read aloud it is still one sentence. */
function splitWords(heading: HTMLElement): void {
  // A marked word (the lamp's) keeps its mark
  const parts = [...heading.childNodes].flatMap((node) => {
    const mark = node instanceof HTMLElement ? node.className : '';
    return (node.textContent ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => ({ part, mark }));
  });
  heading.dataset['said'] = parts.map(({ part }) => part).join(' ');
  heading.replaceChildren(
    ...parts.flatMap(({ part, mark }, i) => {
      const word = document.createElement('span');
      word.className = `w ${mark}`.trim();
      word.style.setProperty('--w', String(i));
      word.append(part);
      return i ? [' ', word] : [word];
    }),
  );
}

export function startArrivals(): void {
  document.querySelectorAll<HTMLElement>('[data-words]').forEach(splitWords);
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (isIntersecting) target.classList.add('is-in');
        else if (boundingClientRect.top > innerHeight * 0.95) target.classList.remove('is-in');
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: [0, SEEN] },
  );
  document.querySelectorAll('[data-words], [data-arrive]').forEach((el) => watch.observe(el));
}

/** The bar stands on the picture first, on a ground of its own once the opening is left. */
export function startBar(bar: HTMLElement): void {
  const look = (): void => void bar.classList.toggle('is-off', scrollY > innerHeight * 0.72);
  addEventListener('scroll', look, { passive: true });
  look();
}
