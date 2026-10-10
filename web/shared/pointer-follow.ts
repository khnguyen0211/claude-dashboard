// Cards that follow the pointer (the home page's app tiles): a glow under the cursor (--gx/--gy) and a
// slight 3D tilt (--rx/--ry). One delegated listener for every card under `root`; no tilt when the OS
// asks for reduced motion.
const MAX_TILT_DEG = 2;

export function followPointer(root: HTMLElement, selector: string): void {
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last: HTMLElement | null = null;
  const reset = (card: HTMLElement | null) => {
    card?.style.setProperty('--rx', '0deg');
    card?.style.setProperty('--ry', '0deg');
  };
  root.addEventListener('pointermove', (e) => {
    const card = (e.target as Element).closest<HTMLElement>(selector);
    if (card !== last) reset(last);
    last = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--gx', `${x * 100}%`);
    card.style.setProperty('--gy', `${y * 100}%`);
    if (still()) return;
    card.style.setProperty('--ry', `${(x - 0.5) * 2 * MAX_TILT_DEG}deg`);
    card.style.setProperty('--rx', `${(0.5 - y) * 2 * MAX_TILT_DEG}deg`);
  });
  root.addEventListener('pointerleave', () => {
    reset(last);
    last = null;
  });
}
