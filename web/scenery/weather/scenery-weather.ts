// <scenery-weather place="scene | sheet">: the air of the scenery on screen (plan 13), in front of the home page's picture or behind the
// tables of the managed pages (places.ts). It never takes a click and the pointer sweeps the ledges the page marks (data-ledge).
// Another scenery comes in while the old one goes out. With less motion asked for: one still picture. `ground` = snow may also
// lie along the bottom of the window.
import { currentScenery, SCENERY_ATTRIBUTE } from '../current.ts';
import type { Air } from '../scenery.ts';
import type { Sky } from './falling.ts';
import { placeOf, type Place } from './places.ts';
import { WeatherLayer, type Pens } from './weather-layer.ts';
import { isDarkPage } from '../../shared/page-theme.ts';

const LONGEST_STEP = 0.05;
/** Drawn at most 60 times a second: on a 144 Hz screen the rest is work nobody sees (a little under 1/60, a frame is never on the dot). */
const SHORTEST_STEP_MS = 15;
/** Without motion: how often the still picture looks whether the page under it moved. */
const LOOK_AGAIN_MS = 500;

export class SceneryWeather extends HTMLElement {
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #watch = new MutationObserver(() => this.#wake());
  /** Without motion there is no loop: the still picture is drawn again when the page under it changes. */
  readonly #page = new MutationObserver(() => this.#drawStill());
  #canvases: HTMLCanvasElement[] = [];
  #pens: Pens | null = null;
  #place: Place = placeOf(null);
  #layers: WeatherLayer[] = [];
  #frame = 0;
  #again: ReturnType<typeof setInterval> | undefined;
  #last = 0;
  #wind = Math.random() * 60;
  #pointer: { x: number; y: number; at: number } | null = null;

  connectedCallback(): void {
    this.#place = placeOf(this.getAttribute('place'));
    this.#canvases = Array.from({ length: this.#place.behind ? 2 : 1 }, () => document.createElement('canvas'));
    const ground = document.createElement('i');
    ground.dataset['ledge'] = this.getAttribute('ground') ?? '';
    this.replaceChildren(...this.#canvases, ...(this.hasAttribute('ground') ? [ground] : []));
    const [air, rest = air] = this.#canvases.map((c) => c.getContext('2d'));
    this.#pens = air && rest ? { air, rest } : null;
    this.#watch.observe(document.documentElement, { attributeFilter: [SCENERY_ATTRIBUTE, 'data-theme'] });
    window.addEventListener('pointermove', this.#moved, { passive: true });
    window.addEventListener('resize', this.#fit);
    window.addEventListener('scroll', this.#drawStill, { passive: true, capture: true });
    if (this.parentElement) this.#page.observe(this.parentElement, { childList: true, subtree: true, attributeFilter: ['data-ledge'] });
    this.#again = setInterval(this.#drawStill, LOOK_AGAIN_MS);
    this.#fit();
  }

  disconnectedCallback(): void {
    cancelAnimationFrame(this.#frame);
    clearInterval(this.#again);
    this.#frame = 0;
    this.#watch.disconnect();
    this.#page.disconnect();
    window.removeEventListener('pointermove', this.#moved);
    window.removeEventListener('resize', this.#fit);
    window.removeEventListener('scroll', this.#drawStill, { capture: true });
  }

  get #sky(): Sky {
    return { width: window.innerWidth, height: window.innerHeight, horizon: window.innerHeight * this.#place.horizon };
  }

  readonly #fit = (): void => {
    const [sky, scale] = [this.#sky, Math.min(2, devicePixelRatio || 1)];
    for (const c of this.#canvases) Object.assign(c, { width: Math.round(sky.width * scale), height: Math.round(sky.height * scale) });
    for (const layer of this.#layers) layer.fit(sky);
    this.#wake();
  };

  /** The layer of the scenery on screen now; the one before begins to leave. */
  #choose(): Air | null {
    const scenery = currentScenery();
    const air = scenery && scenery.air[isDarkPage() ? 'dark' : 'light'];
    if (this.dataset['air'] === (air?.sprite ?? 'none') && this.#layers.at(-1)?.air === (air ?? undefined)) return air;
    this.dataset['air'] = air?.sprite ?? 'none';
    for (const layer of this.#layers) layer.leave();
    if (air) this.#layers.push(new WeatherLayer(air, this.#place, this.#sky));
    return air;
  }

  /** Something may be different: the loop runs while there is anything to show. */
  #wake(): void {
    this.#choose();
    if (this.#still.matches) return this.#drawStill();
    if (this.#frame) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(this.#step);
  }

  readonly #drawStill = (): void => {
    if (!this.#still.matches) return;
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      const scale = this.#clear();
      const air = this.#choose();
      this.#layers = air ? this.#layers.slice(-1) : [];
      if (this.#pens) for (const layer of this.#layers) layer.drawStill(this.#pens, this.#sky, scale, isDarkPage());
    });
  };

  #clear(): number {
    const sky = this.#sky;
    const scale = (this.#canvases[0]?.width ?? sky.width) / sky.width;
    for (const pen of new Set(this.#pens ? [this.#pens.air, this.#pens.rest] : [])) {
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, sky.width, sky.height);
    }
    return scale;
  }

  readonly #step = (now: number): void => {
    if (now - this.#last < SHORTEST_STEP_MS) {
      this.#frame = requestAnimationFrame(this.#step);
      return;
    }
    const [sky, seconds] = [this.#sky, Math.min(LONGEST_STEP, (now - this.#last) / 1000)];
    this.#last = now;
    this.#wind += seconds;
    const gust = Math.max(0, Math.sin(this.#wind * 0.23) * Math.sin(this.#wind * 0.61 + 1));
    this.#choose(); // also at midnight, when "auto" turns to another one
    const scale = this.#clear();
    for (const layer of this.#layers) {
      layer.step(sky, seconds, gust);
      if (this.#pens) layer.draw(this.#pens, sky, scale, isDarkPage(), this.#pointer, seconds);
    }
    this.#layers = this.#layers.filter((layer) => !layer.gone);
    this.#frame = this.#layers.length ? requestAnimationFrame(this.#step) : 0;
  };

  readonly #moved = (e: PointerEvent): void => {
    const [now, before] = [performance.now(), this.#pointer];
    this.#pointer = { x: e.clientX, y: e.clientY, at: now };
    if (!before || this.#still.matches) return;
    const gone = Math.max(8, now - before.at) / 1000;
    for (const layer of this.#layers) layer.sweep(this.#pointer, (e.clientX - before.x) / gone, (e.clientY - before.y) / gone, this.#sky);
  };
}

customElements.define('scenery-weather', SceneryWeather);
