// <lighthouse-scene>: the picture of "Lighthouse" (plan 12), behind the home page (view="page") and beside the account in use on the
// overview (view="band"). The sky and the sea are those of the real hour, the island
// wears the scenery of the season or the festival (scenery-look.ts) and turns slowly into another one. `lit` = the workspace is unlocked: setting it lights
// the lamp and the beam goes round once; `account` = who uses the machine: another one, or a new minute, is one more slow
// turn. Otherwise only the water moves (sea-loop.ts). In an element marked data-scene-ink it says whether the sky behind the
// text is bright or dark (sky-ink.ts). Until the graphics card is ready: first-picture.ts.
import { currentScenery, SCENERY_ATTRIBUTE } from '../../scenery/current.ts';
import type { Theme } from '../../shared/appearance-modes.ts';
import { firstPicture, keepPicture } from './first-picture.ts';
import { LIGHTHOUSE_SHADER } from './lighthouse-shader.ts';
import { SceneTimeline, glide } from './scene-timeline.ts';
import { fullLook, mixLooks, type FullLook } from './scenery-look.ts';
import { horizonOf, sceneUniforms, type SceneMoment } from './scene-uniforms.ts';
import { seaDrift } from './sea-drift.ts';
import { SeaLoop } from './sea-loop.ts';
import { ShaderCanvas, type Uniforms } from './shader-canvas.ts';
import { readInk } from './sky-ink.ts';

const LIGHT_MS = 3600;
const DOUSE_MS = 1600;
const BEAT_MS = 5200;
const HOUR_MS = 900;
const WEAR_MS = 1800;

const themeNow = (): Theme => (document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light');
const hourNow = (d = new Date()): number => d.getHours() + d.getMinutes() / 60;

export class LighthouseScene extends HTMLElement {
  static readonly observedAttributes = ['lit', 'account'];
  #shader: ShaderCanvas | null = null;
  #clock: ReturnType<typeof setInterval> | undefined;
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #resized = new ResizeObserver(() => this.#draw(this.#time.moving));
  readonly #themed = new MutationObserver(() => this.#dress());
  /** What the island wears, and what it wore before. */
  #worn = currentScenery();
  #before: FullLook = fullLook(this.#worn?.scene ?? null);
  readonly #seen = new IntersectionObserver(([e]) => (e?.isIntersecting ? this.#sea.start() : this.#sea.stop()));
  readonly #sea = new SeaLoop({
    frame: () => this.#flow(),
    easeOff: () => this.#shader?.easeOff(),
    moves: () => !this.#still.matches && Boolean(this.#shader?.canFlow),
  });
  /** Seconds the water has moved, and when it was last asked. */
  #flowed = 0;
  #asked = performance.now();
  readonly #time = new SceneTimeline({
    draw: (moving) => this.#draw(moving),
    onSlow: () => this.#shader?.easeOff(),
    moves: () => !this.#still.matches && !document.hidden && Boolean(this.#shader?.ready),
  });

  connectedCallback(): void {
    this.#time.values.hour = hourNow();
    this.#showFirst();
    this.#shader ??= new ShaderCanvas(LIGHTHOUSE_SHADER, () => {
      this.classList.add('is-ready');
      if (this.hasAttribute('lit')) this.#time.values.open = this.dataset['arrive'] === 'lit' ? 1 : 0;
      this.#draw(false);
      if (this.#shader) keepPicture(this.#moment(), this.#worn?.id ?? 'none', this.#shader.canvas);
      this.#light();
      this.#seen.observe(this);
    });
    this.replaceChildren(this.#shader.canvas);
    if (this.#shader.ready) this.#back();
    this.#resized.observe(this);
    this.#themed.observe(document.documentElement, { attributeFilter: ['data-theme', SCENERY_ATTRIBUTE] });
    this.#clock = setInterval(() => this.#tick(), 1000);
  }

  disconnectedCallback(): void {
    clearInterval(this.#clock);
    this.#time.stop();
    this.#sea.stop();
    this.#seen.disconnect();
    this.#resized.disconnect();
    this.#themed.disconnect();
  }

  attributeChangedCallback(name: string, before: string | null, now: string | null): void {
    if (!this.isConnected || before === now) return;
    if (name === 'lit') this.#light();
    else if (before && now) this.#beat(); // another account; the first one is only being read
  }

  /** Put back with its page (web/admin/page-host.ts): nothing to compile, the water goes on. */
  #back(): void {
    this.#draw(false);
    this.#light();
    this.#seen.observe(this);
  }

  get #view(): string {
    return this.getAttribute('view') ?? 'page';
  }

  /** Until the shader is ready: what will be there, roughly. */
  #showFirst(): void {
    const { background, tone } = firstPicture(this.#moment(), this.#worn?.id ?? 'none');
    this.style.background = background;
    const page = this.closest<HTMLElement>('[data-scene-ink]');
    if (page) page.dataset['tone'] ??= tone;
  }

  #light(): void {
    const to = this.hasAttribute('lit') ? 1 : 0;
    if (this.#time.values.open !== to) this.#time.play('open', to, to ? LIGHT_MS : DOUSE_MS);
  }

  #beat(): void {
    if (!this.hasAttribute('lit')) return this.#draw(false);
    this.#time.values.beat = 0;
    this.#time.play('beat', 1, BEAT_MS);
  }

  #tick(): void {
    if (currentScenery() !== this.#worn) this.#dress(); // "auto" at midnight
    const now = hourNow();
    const gone = Math.abs(now - this.#time.values.hour);
    if (gone < 1 / 90 || this.#time.moving || document.hidden) return;
    if (gone > 0.2)
      this.#time.play('hour', now, HOUR_MS); // the machine slept, or it is past midnight
    else {
      this.#time.values.hour = now;
      this.#beat();
    }
  }

  /** Another scenery: its look comes over the island; another theme is simply drawn. */
  #dress(): void {
    const now = currentScenery();
    if (now === this.#worn) return this.#draw(false);
    this.#before = this.#look();
    this.#worn = now;
    this.#time.values.wear = 0;
    this.#time.play('wear', 1, WEAR_MS);
  }

  #look(): FullLook {
    return mixLooks(this.#before, fullLook(this.#worn?.scene ?? null), glide(this.#time.values.wear));
  }

  #moment(): SceneMoment {
    const aspect = this.clientWidth / (this.clientHeight || 1);
    return { view: this.#view, aspect, theme: themeNow(), look: this.#look(), values: this.#time.values };
  }

  /** The water goes on from where it was: a hidden tab or a pause never makes it jump. */
  #drift(): Uniforms {
    const now = performance.now();
    if (!this.#still.matches) this.#flowed += Math.min(0.1, (now - this.#asked) / 1000);
    this.#asked = now;
    return { ...seaDrift(this.#flowed) };
  }

  #draw(moving: boolean): void {
    const [shader, box] = [this.#shader, [this.clientWidth, this.clientHeight] as const];
    if (!shader?.ready || !box[0] || !box[1]) return;
    const flows = shader.canFlow && !this.#still.matches;
    const moment = this.#moment();
    const uniforms = { ...sceneUniforms(moment), ...this.#drift() };
    if (moving || !flows) shader.draw(box, moving, uniforms);
    else {
      shader.settle(box, uniforms);
      shader.flow(box, uniforms, horizonOf(moment));
    }
    const page = this.closest<HTMLElement>('[data-scene-ink]');
    if (!moving && page) readInk(page, shader.canvas);
  }

  /** The next frame of the water; while the lamp or the hour moves, the whole picture is being drawn anyway. */
  #flow(): void {
    const box = [this.clientWidth, this.clientHeight] as const;
    if (this.#time.moving || !box[0] || !box[1]) return;
    const moment = this.#moment();
    this.#shader?.flow(box, { ...sceneUniforms(moment), ...this.#drift() }, horizonOf(moment));
  }
}

customElements.define('lighthouse-scene', LighthouseScene);
