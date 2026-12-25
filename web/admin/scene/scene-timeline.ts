// What moves in the scene and when (plan 12): each value goes to its target ONCE and rests; between moves only the water is (sea-loop.ts).
//   open 0→1   the lamp is lit and the beam goes round: the workspace was unlocked
//   beat 0→1   one more slow turn: a new minute, or another account took the machine over
//   hour       the time of day, when it jumps
//   wear 0→1   from the look of the scenery before to that of the one now
export interface SceneValues {
  open: number;
  beat: number;
  hour: number;
  wear: number;
}

interface Track {
  readonly key: keyof SceneValues;
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly ms: number;
}

/** Slow start, slow end. */
export const glide = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const SLOW_FRAME_MS = 34;
const SLOW_FRAMES = 5;

export interface TimelineDeps {
  readonly draw: (moving: boolean) => void;
  /** Several slow frames in a row. */
  readonly onSlow: () => void;
  /** false = the owner asked Windows for less motion: every value is at its target at once. */
  readonly moves: () => boolean;
}

export class SceneTimeline {
  readonly values: SceneValues = { open: 0, beat: 1, hour: 12, wear: 1 };
  readonly #deps: TimelineDeps;
  #tracks: Track[] = [];
  #frame = 0;

  constructor(deps: TimelineDeps) {
    this.#deps = deps;
  }

  get moving(): boolean {
    return this.#tracks.length > 0;
  }

  /** Moves `key` to `to` in `ms`; a new move of the same value replaces the old one. */
  play(key: keyof SceneValues, to: number, ms: number): void {
    this.#tracks = this.#tracks.filter((t) => t.key !== key);
    if (!this.#deps.moves()) {
      this.values[key] = to;
      return this.#deps.draw(false);
    }
    this.#tracks.push({ key, from: this.values[key], to, start: performance.now(), ms });
    cancelAnimationFrame(this.#frame);
    this.#run();
  }

  stop(): void {
    cancelAnimationFrame(this.#frame);
    this.#tracks = [];
  }

  #run(): void {
    let last = performance.now();
    let slow = 0;
    const step = (now: number): void => {
      slow = now - last > SLOW_FRAME_MS ? slow + 1 : 0;
      if (slow > SLOW_FRAMES) {
        this.#deps.onSlow();
        slow = 0;
      }
      last = now;
      for (const t of this.#tracks) this.values[t.key] = t.from + (t.to - t.from) * Math.min(1, Math.max(0, (now - t.start) / t.ms));
      this.#tracks = this.#tracks.filter((t) => now - t.start < t.ms);
      this.#deps.draw(this.moving);
      if (this.moving) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }
}
