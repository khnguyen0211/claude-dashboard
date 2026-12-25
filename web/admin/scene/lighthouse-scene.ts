// <lighthouse-scene>: the picture of "Hải đăng" (plan 12), behind the home page (view="page") and beside the account in use on the
// overview (view="band"). The sky and the sea are those of the real hour. `lit` = the workspace is unlocked: setting it lights
// the lamp and the beam goes round once; `account` = who uses the machine: another one, or a new minute, is one more slow
// turn. Otherwise only the water moves (sea-loop.ts). In an element marked data-scene-ink it says whether the sky behind the
// text is bright or dark (sky-ink.ts). Until the graphics card is ready: first-picture.ts.
import type { Theme } from '../../shared/appearance-modes.ts';
import { firstPicture, keepPicture } from './first-picture.ts';
import { linear, skyAt } from './lighthouse-palette.ts';
import { LIGHTHOUSE_SHADER } from './lighthouse-shader.ts';
import { SceneTimeline, glide } from './scene-timeline.ts';
import { seaDrift } from './sea-drift.ts';
import { SeaLoop } from './sea-loop.ts';
import { ShaderCanvas, type Uniforms } from './shader-canvas.ts';
import { readInk } from './sky-ink.ts';

const LIGHT_MS = 3600;
const DOUSE_MS = 1600;
const BEAT_MS = 5200;
const HOUR_MS = 900;
const TAU = Math.PI * 2;

const themeNow = (): Theme => (document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light');
const hourNow = (d = new Date()): number => d.getHours() + d.getMinutes() / 60;

export class LighthouseScene extends HTMLElement {
  static readonly observedAttributes = ['lit', 'account'];
  #shader: ShaderCanvas | null = null;
  #clock: ReturnType<typeof setInterval> | undefined;
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #resized = new ResizeObserver(() => this.#draw(this.#time.moving));
  readonly #themed = new MutationObserver(() => this.#draw(false));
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
      if (this.#shader) keepPicture(this.#view, themeNow(), this.#time.values.hour, this.#shader.canvas);
      this.#light();
      this.#seen.observe(this);
    });
    this.replaceChildren(this.#shader.canvas);
    if (this.#shader.ready) this.#back();
    this.#resized.observe(this);
    this.#themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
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
    const { background, tone } = firstPicture(this.#view, themeNow(), this.#time.values.hour, 1 - this.#horizon());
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

  /** Where the camera looks: the tower stays right of the text; on a tall screen it steps back; lit, it looks lower. */
  #camera(): { readonly shift: number; readonly zoom: number; readonly tilt: number } {
    if (this.#view === 'band') return { shift: 0.2, zoom: 0.94, tilt: 0.09 };
    const aspect = this.clientWidth / (this.clientHeight || 1);
    const down = 0.1 * glide(this.#time.values.open);
    return aspect > 1.15 ? { shift: aspect * 0.225, zoom: 1.36, tilt: 0.12 - down } : { shift: 0.02, zoom: 1.62, tilt: 0.12 - down * 0.2 };
  }

  /** How high the sea reaches, 0..1 from the bottom. */
  #horizon(): number {
    const { zoom, tilt } = this.#camera();
    return 0.5 - tilt / zoom;
  }

  /** The water goes on from where it was: a hidden tab or a pause never makes it jump. */
  #drift(): Uniforms {
    const now = performance.now();
    if (!this.#still.matches) this.#flowed += Math.min(0.1, (now - this.#asked) / 1000);
    this.#asked = now;
    return { ...seaDrift(this.#flowed) };
  }

  #uniforms(): Uniforms {
    const { open, beat, hour } = this.#time.values;
    const dark = themeNow() === 'dark';
    const sky = skyAt(themeNow(), hour);
    const { shift, zoom, tilt } = this.#camera();
    const sun = [-0.15 + 0.04 * Math.sin(hour), sky.sun, -0.86];
    const far = Math.hypot(...sun);
    const turns = glide(open) - 1 + (beat < 1 ? glide(beat) - 1 : 0);
    return {
      uTop: linear(sky.top),
      uLow: linear(sky.low),
      uGlow: linear(sky.glow),
      uSea: linear(sky.sea),
      uNight: sky.night,
      uRock: linear(dark ? '#5a5f66' : '#8b8478'),
      uBand: linear('#c8452f'),
      uWarm: linear('#ffc877'),
      uSunDir: sun.map((v) => v / far),
      uLamp: Math.min(1, open * 6) * (dark ? 1 : 0.55 + 0.45 * sky.night),
      uYaw: Math.PI + 0.78 + turns * TAU,
      uHour: hour,
      uIntro: 1,
      uShift: shift,
      uZoom: zoom,
      uTilt: tilt,
      ...this.#drift(),
    };
  }

  #draw(moving: boolean): void {
    const [shader, box] = [this.#shader, [this.clientWidth, this.clientHeight] as const];
    if (!shader?.ready || !box[0] || !box[1]) return;
    const flows = shader.canFlow && !this.#still.matches;
    const uniforms = this.#uniforms();
    if (moving || !flows) shader.draw(box, moving, uniforms);
    else {
      shader.settle(box, uniforms);
      shader.flow(box, uniforms, this.#horizon());
    }
    const page = this.closest<HTMLElement>('[data-scene-ink]');
    if (!moving && page) readInk(page, shader.canvas);
  }

  /** The next frame of the water; while the lamp or the hour moves, the whole picture is being drawn anyway. */
  #flow(): void {
    const box = [this.clientWidth, this.clientHeight] as const;
    if (!this.#time.moving && box[0] && box[1]) this.#shader?.flow(box, this.#uniforms(), this.#horizon());
  }
}

customElements.define('lighthouse-scene', LighthouseScene);
