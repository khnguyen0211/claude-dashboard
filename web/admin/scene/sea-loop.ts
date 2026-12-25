// Keeps the water moving at rest (plan 12): about 30 small frames a second, only while the picture can be seen (the page is not
// hidden, the scene is on screen) and the owner did not ask Windows for less motion. A machine that cannot keep up first
// gets a coarser sea, then a still one.
const FRAME_MS = 30;
const LATE_MS = 60;
const LATE_FRAMES = 20;
const CHANCES = 2;

export interface SeaLoopDeps {
  readonly frame: () => void;
  readonly easeOff: () => void;
  readonly moves: () => boolean;
}

export class SeaLoop {
  readonly #deps: SeaLoopDeps;
  #frame = 0;
  #last = 0;
  #late = 0;
  #chances = CHANCES;

  constructor(deps: SeaLoopDeps) {
    this.#deps = deps;
  }

  start(): void {
    this.stop();
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(this.#step);
  }

  stop(): void {
    cancelAnimationFrame(this.#frame);
  }

  readonly #step = (now: number): void => {
    if (this.#chances < 0 || !this.#deps.moves()) return;
    this.#frame = requestAnimationFrame(this.#step);
    const gone = now - this.#last;
    if (gone < FRAME_MS) return;
    this.#last = now;
    // One long pause is another tab or a sleep; many late frames in a row are a slow graphics card
    this.#late = gone > LATE_MS && gone < 1000 ? this.#late + 1 : 0;
    if (this.#late > LATE_FRAMES) {
      this.#late = 0;
      this.#chances--;
      this.#deps.easeOff();
    }
    this.#deps.frame();
  };
}
