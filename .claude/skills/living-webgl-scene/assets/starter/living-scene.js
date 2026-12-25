// <living-scene subject="lighthouse | sail-boat" lit>: a picture that tells something and then rests. The sky and the sea are those of the
// real hour; `lit` lights the lamp and lets the beam go round ONCE; otherwise only the water moves. Attributes in, picture out: the page
// says what happened, never how to draw it. `hour` (0..24) shows another time of day, for a demo or a screenshot.
import { SceneTimeline, glide } from './engine/scene-timeline.js';
import { seaDrift } from './engine/sea-drift.js';
import { SeaLoop } from './engine/sea-loop.js';
import { ShaderCanvas } from './engine/shader-canvas.js';
import { linear, skyAt } from './sky-palette.js';
import { lighthouse } from './subjects/lighthouse.js';
import { sailBoat } from './subjects/sail-boat.js';
import { worldShader } from './world-shader.js';

const SUBJECTS = { lighthouse, 'sail-boat': sailBoat };
const LIGHT_MS = 3600;
const DOUSE_MS = 1600;
const TAU = Math.PI * 2;

const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const hourNow = (d = new Date()) => d.getHours() + d.getMinutes() / 60;

export class LivingScene extends HTMLElement {
  static observedAttributes = ['lit', 'hour'];
  #shader = null;
  #still = matchMedia('(prefers-reduced-motion: reduce)');
  #resized = new ResizeObserver(() => this.#draw(this.#time.moving));
  #themed = new MutationObserver(() => this.#draw(false));
  #seen = new IntersectionObserver(([e]) => (e.isIntersecting ? this.#sea.start() : this.#sea.stop()));
  #sea = new SeaLoop({
    frame: () => this.#flow(),
    easeOff: () => this.#shader?.easeOff(),
    moves: () => !this.#still.matches && Boolean(this.#shader?.canFlow),
  });
  #time = new SceneTimeline({
    draw: (moving) => this.#draw(moving),
    onSlow: () => this.#shader?.easeOff(),
    moves: () => !this.#still.matches && !document.hidden && Boolean(this.#shader?.ready),
  });
  #flowed = 0;
  #asked = performance.now();
  #clock;

  get #subject() {
    return SUBJECTS[this.getAttribute('subject')] ?? lighthouse;
  }

  connectedCallback() {
    this.#first();
    this.#shader ??= new ShaderCanvas(worldShader(this.#subject.glsl), () => {
      this.classList.add('is-ready');
      this.#draw(false);
      this.#light();
      this.#seen.observe(this);
    });
    this.replaceChildren(this.#shader.canvas);
    this.#resized.observe(this);
    this.#themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    this.#clock = setInterval(() => !this.#time.moving && !document.hidden && this.#draw(false), 60_000);
  }

  disconnectedCallback() {
    clearInterval(this.#clock);
    this.#time.stop();
    this.#sea.stop();
    for (const watch of [this.#seen, this.#resized, this.#themed]) watch.disconnect();
  }

  attributeChangedCallback(name, before, now) {
    if (!this.isConnected || before === now) return;
    if (name === 'lit') this.#light();
    else this.#draw(false);
  }

  get #hour() {
    return this.hasAttribute('hour') ? Number(this.getAttribute('hour')) : hourNow();
  }

  /** While the graphics card gets ready (about a second): the same colours, so nothing flashes. */
  #first() {
    const sky = skyAt(theme(), this.#hour);
    const line = `${((1 - this.#horizon) * 100).toFixed(1)}%`;
    this.style.background = `linear-gradient(${sky.top}, ${sky.low} ${line}, color-mix(in srgb, ${sky.sea} 12%, ${sky.low}) ${line}, ${sky.sea})`;
  }

  #light() {
    const to = this.hasAttribute('lit') ? 1 : 0;
    if (this.#time.values.open !== to) this.#time.play('open', to, to ? LIGHT_MS : DOUSE_MS);
  }

  /** The subject stands right of the text; on a tall screen the camera steps back. */
  get #camera() {
    const aspect = this.clientWidth / (this.clientHeight || 1);
    return aspect > 1.15 ? { uShift: aspect * 0.2, uZoom: 1.36, uTilt: 0.1 } : { uShift: 0.02, uZoom: 1.75, uTilt: 0.2 };
  }

  get #horizon() {
    const { uZoom, uTilt } = this.#camera;
    return 0.5 - uTilt / uZoom;
  }

  /** Everything the shader needs for this moment: values in, one picture out. */
  #uniforms() {
    const { open } = this.#time.values;
    const sky = skyAt(theme(), this.#hour);
    const sun = [-0.15, sky.sun, -0.86];
    const long = Math.hypot(...sun);
    const now = performance.now();
    if (!this.#still.matches) this.#flowed += Math.min(0.1, (now - this.#asked) / 1000); // a pause never makes the water jump
    this.#asked = now;
    return {
      ...this.#camera,
      ...seaDrift(this.#flowed),
      uTop: linear(sky.top),
      uLow: linear(sky.low),
      uGlow: linear(sky.glow),
      uSea: linear(sky.sea),
      uWarm: linear('#ffc877'),
      uNight: sky.night,
      uSunDir: sun.map((v) => v / long),
      uLamp: Math.min(1, open * 6) * (theme() === 'dark' ? 1 : 0.55 + 0.45 * sky.night),
      uBeam: this.#subject.beam ? 1 : 0,
      uYaw: Math.PI + 0.78 + (glide(open) - 1) * TAU,
    };
  }

  #draw(moving) {
    const [shader, box] = [this.#shader, [this.clientWidth, this.clientHeight]];
    if (!shader?.ready || !box[0] || !box[1]) return;
    const uniforms = this.#uniforms();
    if (moving || !shader.canFlow || this.#still.matches) return shader.draw(box, moving, uniforms);
    shader.settle(box, uniforms);
    shader.flow(box, uniforms, this.#horizon);
  }

  #flow() {
    const box = [this.clientWidth, this.clientHeight];
    if (!this.#time.moving && box[0] && box[1]) this.#shader?.flow(box, this.#uniforms(), this.#horizon);
  }
}

customElements.define('living-scene', LivingScene);
