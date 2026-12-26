// One framed picture of the landing page (plan 17): a plain 2D canvas in its place in the layout, the numbers of its stand and how they
// travel. Every journey happens once and rests. Drawing is the stage's work (watch-stage.ts).
import { fullLook, mixLooks, type FullLook } from '../../scene/scenery-look.ts';
import { glide } from '../../scene/scene-values.ts';
import type { Scenery } from '../../scenery/scenery.ts';
import { gently } from './approach.ts';
import type { Stand } from './stands.ts';
import type { Room } from './watch-uniforms.ts';

interface Track {
  readonly key: keyof Stand;
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly ms: number;
  readonly at: Between;
}

/** The value after `share` of the way. */
type Between = (from: number, to: number, share: number) => number;
const evenly: Between = (from, to, share) => from + (to - from) * share;

/** What a frame shows: the sea that waits for its lighthouse, the lighthouse coming into it, all of it. */
export type Picture = 'sea' | 'coming' | 'whole';

const WEAR_MS = 1800;
/** The island comes into a frame the reader reached before it was ready. */
const COME_MS = 900;
/** Drawn when it is this close to the window, so that it is there when the reader comes to it. */
const NEAR = '40% 0px';

export class WatchFrame {
  readonly host: HTMLElement;
  readonly canvas = document.createElement('canvas');
  readonly #pen = this.canvas.getContext('2d', { alpha: false });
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
  /** On screen; null = the browser has not said yet. */
  seen: boolean | null = null;
  /** On screen, or about to be. */
  near = false;
  /** How far the island has come into the picture, 0..1; how long that takes, and whether it begins in the dark (the opening). */
  come = 1;
  coming = { ms: COME_MS, dim: false };
  #cameAt = 0;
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
    const watch = (margin: string, tell: (inside: boolean) => void): void =>
      new IntersectionObserver(
        ([e]) => {
          tell(Boolean(e?.isIntersecting));
          if (e?.isIntersecting) this.touch();
        },
        { rootMargin: margin },
      ).observe(host);
    watch('0px', (inside) => (this.seen = inside));
    watch(NEAR, (inside) => (this.near = inside));
  }

  get stand(): Stand {
    return this.#stand;
  }

  get box(): readonly [number, number] {
    return [this.host.clientWidth, this.host.clientHeight];
  }

  get hasRoom(): boolean {
    return this.box.every((side) => side > 0);
  }

  get moving(): boolean {
    return this.#tracks.length > 0 || this.come < 1;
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

  /** The island comes into the sea that waited for it. */
  comeIn(): void {
    this.come = 0;
    this.#cameAt = performance.now();
    this.touch();
  }

  /** A copy of what was drawn in the lower left corner of `from`. */
  takes(from: HTMLCanvasElement, [w, h]: readonly [number, number]): void {
    if (this.canvas.width !== w || this.canvas.height !== h) Object.assign(this.canvas, { width: w, height: h });
    this.#pen?.drawImage(from, 0, from.height - h, w, h, 0, 0, w, h);
    this.host.classList.add('is-drawn');
  }

  /** What it shows now, on the element too: the page and its tests look there. */
  says(picture: Picture): void {
    if (this.host.dataset['picture'] !== picture) this.host.dataset['picture'] = picture;
  }

  /** Sends values on their way; a new journey replaces the old one of the same value. */
  go(values: Partial<Stand>, ms: number, delay = 0, at: Between = evenly): void {
    if (!this.#moves()) return this.set(values);
    const start = performance.now() + delay;
    const keys = Object.keys(values) as (keyof Stand)[];
    this.#tracks = this.#tracks.filter((t) => !keys.includes(t.key));
    for (const key of keys) this.#tracks.push({ key, from: this.#stand[key], to: values[key] ?? 0, start, ms, at });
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
    if (this.come < 1) this.come = gently(Math.min(1, (now - this.#cameAt) / this.coming.ms));
    const values: Partial<Record<keyof Stand, number>> = {};
    for (const t of this.#tracks) values[t.key] = t.at(t.from, t.to, glide(Math.min(1, Math.max(0, (now - t.start) / t.ms))));
    this.#tracks = this.#tracks.filter((t) => now - t.start < t.ms);
    this.#stand = { ...this.#stand, ...values };
    this.dirty = true;
    this.onStep?.(this.#stand);
  }
}
