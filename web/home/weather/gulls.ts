// The gulls of a summer day (plan 13): a few glide far off over the sea; one stands on a ledge of the page, looks about, flies off when
// the pointer comes near and comes back later.
import { flyingGull, sittingGull } from './gull-drawing.ts';
import type { Sky } from './falling.ts';

const AWAY_SECONDS = 26;
const LAND_SECONDS = 2.6;
const SHY = 74;

interface Glider {
  x: number;
  y: number;
  readonly span: number;
  readonly speed: number;
  time: number;
}

/** Where the sitting one may stand: the middle of a ledge, in page pixels. */
export interface Perch {
  readonly x: number;
  readonly y: number;
}

export class Gulls {
  #far: Glider[] = [];
  #state: 'sitting' | 'leaving' | 'away' | 'coming' = 'sitting';
  #time = 0;
  #at: Perch = { x: 0, y: 0 };
  #look: 1 | -1 = 1;

  /** One step and its drawing. `still` = no movement asked for: they stay where they are. */
  draw(pen: CanvasRenderingContext2D, sky: Sky, perch: Perch | null, pointer: Perch | null, seconds: number): void {
    if (!this.#far.length) this.#far = Array.from({ length: 4 }, (_, i) => this.#glider(sky, i));
    for (const [i, g] of this.#far.entries()) {
      g.time += seconds;
      g.x -= g.speed * seconds;
      if (g.x < -60) this.#far[i] = { ...this.#glider(sky, i), x: sky.width + 60 };
      const beat = Math.max(0, Math.sin(g.time * 0.5 + i * 2)); // some wing beats, then a long glide
      flyingGull(pen, g.x, g.y + Math.sin(g.time * 0.6 + i) * 9, g.span, 0.25 + 0.65 * beat * Math.sin(g.time * 8), -1);
    }
    if (perch) this.#near(pen, perch, pointer, seconds);
  }

  #glider(sky: Sky, i: number): Glider {
    const span = 16 + Math.random() * 18;
    return {
      x: sky.width * (0.32 + 0.2 * i + Math.random() * 0.1),
      y: sky.horizon * (0.36 + Math.random() * 0.4),
      span,
      speed: span * 0.75,
      time: Math.random() * 20,
    };
  }

  #near(pen: CanvasRenderingContext2D, perch: Perch, pointer: Perch | null, seconds: number): void {
    this.#time += seconds;
    const t = this.#time;
    if (this.#state === 'sitting') {
      this.#at = perch;
      if (Math.sin(t * 0.7) + Math.sin(t * 0.31) > 1.2) this.#look = -1;
      else if (Math.sin(t * 0.5) > 0.6) this.#look = 1;
      sittingGull(pen, perch.x, perch.y, this.#look, 0.5 + 0.5 * Math.sin(t * 2.1));
      if (pointer && Math.hypot(pointer.x - perch.x, pointer.y - perch.y + 14) < SHY) this.#go('leaving');
    } else if (this.#state === 'leaving') {
      const [x, y] = [this.#at.x + 40 * t + 95 * t * t, this.#at.y - 14 - 70 * t - 60 * t * t];
      flyingGull(pen, x, y, 40, Math.sin(t * 17), 1);
      if (y < -40 || t > 4) this.#go('away');
    } else if (this.#state === 'away') {
      if (t > AWAY_SECONDS) this.#go('coming');
    } else {
      const left = Math.max(0, 1 - t / LAND_SECONDS);
      flyingGull(pen, perch.x + 520 * left * left, perch.y - 12 - 300 * left * left, 40, Math.sin(t * (9 + 8 * (1 - left))), -1);
      if (!left) this.#go('sitting');
    }
  }

  #go(state: 'sitting' | 'leaving' | 'away' | 'coming'): void {
    this.#state = state;
    this.#time = 0;
  }
}
