// What falls in the seasons' picture of the landing page (plan 17): the pieces of the scenery on screen (web/scenery/), inside one frame
// instead of the whole window. Runs only while the frame can be seen; with less motion asked for it is one still picture.
import type { Air } from '../scenery/scenery.ts';
import { drawPiece } from '../scenery/sprites/sprites.ts';
import { howMany, newPiece, step, type Piece, type Sky } from '../scenery/weather/falling.ts';

/** Where the sea begins in the seasons' picture, from its top. */
const HORIZON = 0.52;
const LONGEST_STEP = 0.05;
/** Of the season before, so many go on to their end while the new one comes in. */
const STAY = 0.35;

interface Falling {
  readonly air: Air;
  readonly piece: Piece;
}

export class SeasonWeather {
  readonly #host: HTMLElement;
  readonly #canvas = document.createElement('canvas');
  readonly #pen = this.#canvas.getContext('2d');
  readonly #calm = matchMedia('(prefers-reduced-motion: reduce)');
  #air: Air | null = null;
  #falling: Falling[] = [];
  #seen = false;
  #frame = 0;
  #last = 0;

  constructor(host: HTMLElement) {
    this.#host = host;
    this.#canvas.className = 'weather';
    this.#canvas.setAttribute('aria-hidden', 'true');
    host.append(this.#canvas);
    new IntersectionObserver(([e]) => {
      this.#seen = Boolean(e?.isIntersecting);
      this.#wake();
    }).observe(host);
    new ResizeObserver(() => this.#fit()).observe(host);
    document.addEventListener('visibilitychange', () => this.#wake());
  }

  show(air: Air | null): void {
    if (air === this.#air) return;
    this.#air = air;
    const sky = this.#sky;
    this.#falling = this.#falling.filter(() => Math.random() < STAY);
    if (air) for (let i = howMany(air, sky.width, sky.height); i > 0; i--) this.#add(air, sky, true);
    this.#wake();
  }

  get #sky(): Sky {
    const { clientWidth: width, clientHeight: height } = this.#host;
    return { width, height, horizon: height * HORIZON };
  }

  get #scale(): number {
    return Math.min(devicePixelRatio || 1, 2);
  }

  #fit(): void {
    const { width, height } = this.#sky;
    Object.assign(this.#canvas, { width: width * this.#scale, height: height * this.#scale });
    this.#wake();
  }

  #add(air: Air, sky: Sky, anywhere: boolean): void {
    this.#falling.push({ air, piece: Object.assign(newPiece(air, sky, anywhere), { alpha: this.#calm.matches ? 1 : 0 }) });
  }

  #wake(): void {
    if (this.#frame || !this.#seen || document.hidden) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(this.#step);
  }

  readonly #step = (now: number): void => {
    this.#frame = 0;
    const [sky, pen, air] = [this.#sky, this.#pen, this.#air];
    const seconds = this.#calm.matches ? 0 : Math.min(LONGEST_STEP, (now - this.#last) / 1000);
    this.#last = now;
    const gust = 0.5 + 0.5 * Math.sin(now / 5200) * Math.sin(now / 3100);
    if (seconds) this.#falling = this.#falling.filter((f) => step(f.piece, f.air, sky, seconds, gust));
    const here = this.#falling.filter((f) => f.air === air).length;
    if (air && here < howMany(air, sky.width, sky.height)) this.#add(air, sky, false);
    if (!pen) return;
    pen.setTransform(this.#scale, 0, 0, this.#scale, 0, 0);
    pen.clearRect(0, 0, sky.width, sky.height);
    for (const { air: of, piece } of this.#falling) drawPiece(pen, of.sprite, piece);
    if (!this.#calm.matches && this.#seen && !document.hidden && this.#falling.length) this.#frame = requestAnimationFrame(this.#step);
  };
}
