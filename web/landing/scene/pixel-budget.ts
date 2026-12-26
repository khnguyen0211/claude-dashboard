// How many pixels a picture of the landing page gets (plan 17): few while everything moves, many at rest. A machine that cannot keep up gets
// fewer; one that draws with its processor very few, and its water stands still.
import { fit, screenScale, type Size } from '../../scene/shader-canvas.ts';

const LATE_MS = 45;
const LATE_FRAMES = 9;
const LEAST = 2.4e5;

export class PixelBudget {
  readonly #most = { moving: 9e5, rest: 4.2e6, water: 1e6 };
  readonly #software: boolean;
  #late = 0;

  constructor(software: boolean) {
    this.#software = software;
    if (software) Object.assign(this.#most, { moving: 6e4, rest: 1.6e5 });
  }

  /** The water may move on this machine. */
  get flows(): boolean {
    return !this.#software;
  }

  /** The size to draw a box at; at rest with more pixels than the screen has, for smooth edges. */
  size(box: Size, what: 'moving' | 'rest' | 'water'): Size {
    return fit(box, what === 'rest' ? 2 : screenScale(), this.#most[what]);
  }

  /** The size of the canvas a picture at rest is laid on. */
  screen(box: Size): Size {
    return fit(box, screenScale(), this.#most.rest);
  }

  /** Many late frames in a row: this machine gets fewer pixels. */
  took(ms: number, what: 'moving' | 'water'): void {
    this.#late = ms > LATE_MS && ms < 1000 ? this.#late + 1 : Math.max(0, this.#late - 0.25);
    if (this.#late <= LATE_FRAMES) return;
    this.#late = 0;
    this.#most[what] = Math.min(this.#most[what], Math.max(LEAST, this.#most[what] * 0.7));
  }
}
