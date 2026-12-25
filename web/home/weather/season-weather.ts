// <season-weather>: what falls in front of the home page's scene in the season on screen (plan 13) — snow that piles up on the keys and
// the cards, petals, leaves; on a summer day seeds and gulls, on a summer night fireflies. It never takes a click, nothing falls
// over the text of a card, and the pointer sweeps the ledges. With less motion asked for: one still picture.
import { currentSeason } from '../../shared/appearance.ts';
import { howMany, weatherOf, type WeatherKind } from './weather-kinds.ts';
import { newPiece, step, type Piece, type Sky } from './falling.ts';
import { Gulls } from './gulls.ts';
import { Ledges } from './ledges.ts';
import { drawPiece } from './sprites.ts';

/** Where the sea begins behind the page, share of its height (the camera of scene-uniforms.ts, about). */
const HORIZON = 0.56;
const LONGEST_STEP = 0.05;

export class SeasonWeather extends HTMLElement {
  readonly #canvas = document.createElement('canvas');
  readonly #pen = this.#canvas.getContext('2d');
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #watch = new MutationObserver(() => this.#start());
  /** Without motion there is no loop: the still picture is drawn again when the page under it changes. */
  readonly #page = new MutationObserver(() => this.#drawStill());
  #pieces: Piece[] = [];
  #thrown: Piece[] = [];
  #ledges = new Ledges();
  #gulls = new Gulls();
  #frame = 0;
  #last = 0;
  #wind = Math.random() * 60;
  #pointer: { x: number; y: number; at: number } | null = null;

  connectedCallback(): void {
    this.replaceChildren(this.#canvas);
    this.#watch.observe(document.documentElement, { attributeFilter: ['data-season', 'data-theme'] });
    window.addEventListener('pointermove', this.#moved, { passive: true });
    window.addEventListener('resize', this.#start);
    window.addEventListener('scroll', this.#drawStill, { passive: true });
    if (this.parentElement) this.#page.observe(this.parentElement, { childList: true, subtree: true });
    this.#start();
  }

  disconnectedCallback(): void {
    cancelAnimationFrame(this.#frame);
    this.#watch.disconnect();
    this.#page.disconnect();
    window.removeEventListener('pointermove', this.#moved);
    window.removeEventListener('resize', this.#start);
    window.removeEventListener('scroll', this.#drawStill);
  }

  /** The weather on screen, or null: no season. */
  get #kind(): WeatherKind | null {
    const season = currentSeason();
    return season && weatherOf(season, document.documentElement.dataset['theme'] === 'dark');
  }

  get #sky(): Sky {
    return { width: window.innerWidth, height: window.innerHeight, horizon: window.innerHeight * HORIZON };
  }

  readonly #start = (): void => {
    cancelAnimationFrame(this.#frame);
    const [kind, sky] = [this.#kind, this.#sky];
    this.dataset['kind'] = kind?.kind ?? 'none';
    const scale = Math.min(2, devicePixelRatio || 1);
    Object.assign(this.#canvas, { width: Math.round(sky.width * scale), height: Math.round(sky.height * scale) });
    this.#thrown = [];
    this.#pieces = kind ? Array.from({ length: howMany(kind, sky.width, sky.height) }, () => newPiece(kind, sky, true)) : [];
    if (!kind) return;
    this.#last = performance.now();
    if (!this.#still.matches) this.#frame = requestAnimationFrame(this.#step);
    else this.#drawStill();
  };

  /** Snow and gull at rest, nothing in the air. */
  readonly #drawStill = (): void => {
    if (!this.#still.matches) return;
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => {
      const kind = this.#kind;
      if (kind) this.#draw(kind, this.#sky, 1);
    });
  };

  readonly #step = (now: number): void => {
    this.#frame = requestAnimationFrame(this.#step);
    const [kind, sky] = [this.#kind, this.#sky];
    const seconds = Math.min(LONGEST_STEP, (now - this.#last) / 1000);
    this.#last = now;
    if (!kind) return;
    this.#wind += seconds;
    const gust = Math.max(0, Math.sin(this.#wind * 0.23) * Math.sin(this.#wind * 0.61 + 1));
    this.#ledges.measure(seconds, kind.kind === 'snow');
    const goesOn = (p: Piece): boolean => {
      const before = p.y;
      if (!step(p, kind, sky, seconds, gust)) return false;
      return p.pushY < -20 || kind.kind === 'firefly' || kind.kind === 'seed' || !this.#ledges.catches(p, before, kind.kind);
    };
    this.#pieces = this.#pieces.map((p) => (goesOn(p) ? p : newPiece(kind, sky, false)));
    this.#thrown = this.#thrown.filter(goesOn);
    this.#draw(kind, sky, seconds);
  };

  #draw(kind: WeatherKind, sky: Sky, seconds: number): void {
    const pen = this.#pen;
    if (!pen) return;
    const scale = this.#canvas.width / sky.width;
    const still = this.#still.matches;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, sky.width, sky.height);
    if (still) this.#ledges.measure(seconds, false);
    else for (const p of [...this.#pieces, ...this.#thrown]) if (!this.#ledges.covers(p.x, p.y)) drawPiece(pen, kind.kind, p);
    this.#ledges.draw(pen, kind.kind, scale, document.documentElement.dataset['theme'] === 'dark', seconds);
    if (kind.kind === 'seed') this.#gulls.draw(pen, sky, this.#ledges.perch(), this.#pointer, still ? 0 : seconds);
  }

  readonly #moved = (e: PointerEvent): void => {
    const [now, before, kind] = [performance.now(), this.#pointer, this.#kind];
    this.#pointer = { x: e.clientX, y: e.clientY, at: now };
    if (!before || !kind || this.#still.matches) return;
    const gone = Math.max(8, now - before.at) / 1000;
    const [speedX, speedY] = [(e.clientX - before.x) / gone, (e.clientY - before.y) / gone];
    for (const { x, y, piece } of this.#ledges.sweep(e.clientX, e.clientY, speedX, kind.kind)) {
      const p = piece ?? { ...newPiece(kind, this.#sky, true), size: 2 + Math.random() * 2.6, depth: 0.8 + Math.random() * 0.2 };
      const push = {
        pushX: Math.max(-260, Math.min(260, speedX * 0.35)) + (Math.random() - 0.5) * 90,
        pushY: -70 - Math.random() * 110 - Math.min(90, Math.abs(speedY) * 0.15),
      };
      this.#thrown.push({ ...p, x, y, alpha: 1, ...push });
    }
  };
}

customElements.define('season-weather', SeasonWeather);
