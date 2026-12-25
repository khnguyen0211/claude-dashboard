// The snow on one ledge of the page (plan 13): it grows to gentle mounds, a landing flake leaves a small bump, the pointer brushes it
// off. Heights are kept every few pixels. Pure: test/unit/web/snow-pile.test.ts; drawn by snow-cap.ts.
export const STEP = 4;
const END = 22;
const GROW_SECONDS = 70;
const START = 0.5;

const wave = (x: number, seed: number): number =>
  0.5 + 0.32 * Math.sin(x * 0.024 + seed) + 0.13 * Math.sin(x * 0.053 + seed * 2.3) + 0.06 * Math.sin(x * 0.13 + seed * 5.1);

/** 0 at the very end of the ledge, 1 a little further in: the snow is round at its ends. */
export function shoulder(x: number, width: number): number {
  const d = Math.min(x, width - x) / Math.min(END, width / 2);
  return d >= 1 ? 1 : d <= 0 ? 0 : Math.sqrt(1 - (1 - d) * (1 - d));
}

export class SnowPile {
  readonly #seed: number;
  #full: number[] = [];
  #most = 0;
  heights: number[] = [];
  /** Something changed since it was drawn. */
  dirty = true;

  constructor(seed = Math.random() * 100) {
    this.#seed = seed;
  }

  /** The ledge's width, and how high its snow may get (px). A new size keeps the snow that is there. */
  fit(width: number, most: number): void {
    const n = Math.max(2, Math.round(width / STEP) + 1);
    if (n === this.heights.length && Math.abs(most - this.#most) < 1) return;
    this.#most = most;
    const before = this.heights;
    this.#full = Array.from(
      { length: n },
      (_, i) => most * (0.3 + 0.7 * wave(i * STEP, this.#seed)) * shoulder((i * width) / (n - 1), width),
    );
    this.heights = this.#full.map((full, i) =>
      before.length ? Math.min(full, before[Math.min(i, before.length - 1)] ?? 0) : full * START,
    );
    this.dirty = true;
  }

  grow(seconds: number): void {
    const share = 1 - Math.exp(-seconds / GROW_SECONDS);
    this.heights = this.heights.map((h, i) => h + ((this.#full[i] ?? 0) - h) * share);
    this.dirty = true;
  }

  /** A flake comes down at `x`. */
  land(x: number, size: number): void {
    this.#each(x, size * 2.4, (i, near) => {
      this.heights[i] = Math.min((this.#full[i] ?? 0) * 1.12, (this.heights[i] ?? 0) + size * 0.16 * near);
    });
  }

  /** The pointer goes through at `x`: how much snow it threw up (px of height, summed). */
  brush(x: number, radius: number): number {
    let thrown = 0;
    this.#each(x, radius, (i, near) => {
      const gone = (this.heights[i] ?? 0) * 0.75 * near;
      this.heights[i] = (this.heights[i] ?? 0) - gone;
      thrown += gone;
    });
    return thrown;
  }

  at(x: number): number {
    return this.heights[Math.round(x / STEP)] ?? 0;
  }

  #each(x: number, radius: number, change: (i: number, near: number) => void): void {
    for (
      let i = Math.max(0, Math.ceil((x - radius) / STEP));
      i <= Math.min(this.heights.length - 1, Math.floor((x + radius) / STEP));
      i++
    ) {
      const d = (i * STEP - x) / radius;
      change(i, 1 - d * d);
    }
    this.dirty = true;
  }
}
