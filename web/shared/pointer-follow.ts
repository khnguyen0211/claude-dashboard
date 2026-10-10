// Tiles and cards that follow the pointer (home app tiles, account cards): a glow under the cursor
// (--gx/--gy) and a slight 3D tilt (--rx/--ry, read by the page CSS). One delegated listener for every
// match of `selector` under `root`; no tilt when the OS asks for reduced motion.

export interface PointerFollowOptions {
  /** Largest tilt around the horizontal / vertical axis, in degrees (each side). */
  readonly maxTiltX?: number;
  readonly maxTiltY?: number;
}

export function followPointer(root: HTMLElement, selector: string, { maxTiltX = 2, maxTiltY = 2 }: PointerFollowOptions = {}): void {
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last: HTMLElement | null = null;
  const reset = (el: HTMLElement | null) => {
    el?.style.setProperty('--rx', '0deg');
    el?.style.setProperty('--ry', '0deg');
  };
  root.addEventListener('pointermove', (e) => {
    const el = (e.target as Element).closest<HTMLElement>(selector);
    if (el !== last) reset(last);
    last = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    if (still()) return;
    el.style.setProperty('--rx', `${((0.5 - y) * 2 * maxTiltX).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((x - 0.5) * 2 * maxTiltY).toFixed(2)}deg`);
  });
  root.addEventListener('pointerleave', () => {
    reset(last);
    last = null;
  });
}
