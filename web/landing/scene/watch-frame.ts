// One framed picture of the landing page (plan 17): a plain 2D canvas in its place in the layout, the numbers of its stand and how they
// travel. Every journey happens once and rests. Drawing is the stage's work (watch-stage.ts).
import { fullLook, mixLooks, type FullLook } from '../../admin/scene/scenery-look.ts';
import { glide } from '../../admin/scene/scene-values.ts';
import type { Scenery } from '../../scenery/scenery.ts';
import type { Stand } from './stands.ts';
import type { Room } from './watch-uniforms.ts';

interface Track {
  readonly key: keyof Stand;
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly ms: number;
}

const WEAR_MS = 1800;

export class WatchFrame {
  readonly host: HTMLElement;
  readonly canvas = document.createElement('canvas');
  readonly pen = this.canvas.getContext('2d', { alpha: false });
  /** What is free of words and cards in it, measured again with every size; none = the stand's own view. */
  room: Room | undefined;
  readonly #wake: () => void;
  readonly #moves: () => boolean;
  #stand: Stand;
  #tracks: Track[] = [];
  #before: FullLook = fullLook(null);
  #look: FullLook = fullLook(null);
  /** Told at each step of a journey (the clock in the night's sky). */
  onStep: ((stand: Stand) => void) | null = null;
  /** To be drawn again, once. */
  dirty = true;
  seen = false;
  /** Seconds its water has moved, and when it was last drawn. */
  lived = 0;
  last = 0;

  constructor(
    host: HTMLElement,
    stand: Stand,
    deps: { readonly wake: () => void; readonly moves: () => boolean; readonly measure?: () => Room },
  ) {
    this.host = host;
    this.#stand = stand;
    this.#wake = deps.wake;
    this.#moves = deps.moves;
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);
    const measure = (): void => {
      this.room = deps.measure?.();
      this.touch();
    };
    new ResizeObserver(measure).observe(host);
    void document.fonts.ready.then(measure);
    new IntersectionObserver(([e]) => {
      this.seen = Boolean(e?.isIntersecting);
      if (this.seen) this.touch();
    }).observe(host);
  }

  get stand(): Stand {
    return this.#stand;
  }

  get box(): readonly [number, number] {
    return [this.host.clientWidth, this.host.clientHeight];
  }

  get moving(): boolean {
    return this.#tracks.length > 0;
  }

  get look(): FullLook {
    return mixLooks(this.#before, this.#look, glide(this.#stand.wear));
  }

  touch(): void {
    this.dirty = true;
    this.#wake();
  }

  set(values: Partial<Stand>): void {
    this.#tracks = this.#tracks.filter((t) => !(t.key in values));
    this.#stand = { ...this.#stand, ...values };
    this.onStep?.(this.#stand);
    this.touch();
  }

  /** Sends values on their way; a new journey replaces the old one of the same value. */
  go(values: Partial<Stand>, ms: number, delay = 0): void {
    if (!this.#moves()) return this.set(values);
    const start = performance.now() + delay;
    const keys = Object.keys(values) as (keyof Stand)[];
    this.#tracks = this.#tracks.filter((t) => !keys.includes(t.key));
    for (const key of keys) this.#tracks.push({ key, from: this.#stand[key], to: values[key] ?? 0, start, ms });
    this.#wake();
  }

  /** Another season comes over the island. */
  wear(scenery: Scenery | null, at = WEAR_MS): void {
    this.#before = this.look;
    this.#look = fullLook(scenery?.scene ?? null);
    this.set({ wear: at ? 0 : 1 });
    if (at) this.go({ wear: 1 }, at);
  }

  /** One more turn of the beam, back to where it rests. */
  turnOnce(rest: number, ms: number): void {
    this.go({ turn: Math.round(this.#stand.turn - rest) + 1 + rest }, ms);
  }

  step(now: number): void {
    if (!this.moving) return;
    const values: Partial<Record<keyof Stand, number>> = {};
    for (const t of this.#tracks) values[t.key] = t.from + (t.to - t.from) * glide(Math.min(1, Math.max(0, (now - t.start) / t.ms)));
    this.#tracks = this.#tracks.filter((t) => now - t.start < t.ms);
    this.#stand = { ...this.#stand, ...values };
    this.dirty = true;
    this.onStep?.(this.#stand);
  }
}
