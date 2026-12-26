// One WebGL context for all framed pictures of the landing page (plan 17): a hidden canvas draws for whichever frames are on screen and the
// result is copied into them. A frame that moves is drawn whole with fewer pixels; at rest it is drawn once with many, then only its water,
// about 30 times a second (as web/admin/scene/shader-canvas.ts does for the one picture of the app). Hidden tab or less motion: nothing
// runs. No WebGL, or a refused shader: the pictures of the page's CSS stay.
import { Layer, Program, useTriangle } from '../../admin/scene/gl-parts.ts';
import { seaDrift } from '../../admin/scene/sea-drift.ts';
import { fit, isSoftware, screenScale, type Size } from '../../admin/scene/shader-canvas.ts';
import type { Theme } from '../../shared/appearance-modes.ts';
import type { Stand } from './stands.ts';
import { WatchFrame } from './watch-frame.ts';
import { LAY_SHADER, WATCH_SHADER } from './watch-shader.ts';
import { horizonOf, watchUniforms, type Room, type WatchMoment } from './watch-uniforms.ts';

const [WHOLE, STILL, WATER] = [0, 1, 2];
const WATER_UNIT = 0;
const FRAME_MS = 30;
const LATE_MS = 45;
const LATE_FRAMES = 9;

const themeNow = (): Theme => (document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light');

interface Parts {
  readonly gl: WebGLRenderingContext;
  readonly scene: Program;
  readonly lay: Program;
  readonly water: Layer;
}

export class WatchStage {
  readonly #canvas = document.createElement('canvas');
  readonly #calm = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #frames: WatchFrame[] = [];
  readonly #still = new Map<WatchFrame, { readonly layer: Layer; readonly unit: number }>();
  readonly #pixels = { moving: 9e5, rest: 4.2e6, water: 1e6 };
  #parts: Parts | null = null;
  #ready = false;
  #flows = true;
  #running = false;
  #late = 0;
  #last = 0;

  constructor(onReady: () => void) {
    const gl = this.#canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    document.addEventListener('visibilitychange', () => this.#wake());
    if (!gl) {
      document.documentElement.classList.add('no-webgl');
      return;
    }
    if (isSoftware(gl)) {
      Object.assign(this.#pixels, { moving: 6e4, rest: 1.6e5 });
      this.#flows = false;
    }
    useTriangle(gl);
    const parts = { gl, scene: new Program(gl, WATCH_SHADER), lay: new Program(gl, LAY_SHADER), water: new Layer(gl, WATER_UNIT) };
    this.#parts = parts;
    parts.scene.whenReady(() =>
      parts.lay.whenReady(() => {
        parts.lay.reads('uWater', WATER_UNIT);
        this.#ready = true;
        onReady();
        this.touch();
      }),
    );
  }

  get calm(): boolean {
    return this.#calm.matches;
  }

  frame(host: HTMLElement, stand: Stand, measure?: () => Room): WatchFrame {
    const moves = (): boolean => this.#ready && !this.calm && !document.hidden;
    const frame = new WatchFrame(host, stand, { wake: () => this.#wake(), moves, ...(measure && { measure }) });
    this.#frames.push(frame);
    return frame;
  }

  /** Light / dark or the season changed: every frame again. */
  touch(): void {
    for (const frame of this.#frames) frame.touch();
  }

  #wake(): void {
    if (this.#running || !this.#ready || document.hidden) return;
    this.#running = true;
    this.#last = performance.now();
    requestAnimationFrame(this.#step);
  }

  readonly #step = (now: number): void => {
    const gone = now - this.#last;
    this.#last = now;
    let [again, moving] = [false, false];
    for (const frame of this.#frames) {
      frame.step(now);
      const shown = frame.seen && frame.box[0] > 0 && frame.box[1] > 0;
      if (shown && frame.moving) this.#whole(frame, 'moving');
      else if (shown && frame.dirty) this.#settle(frame);
      else if (shown && this.#flows && !this.calm && now - frame.last > FRAME_MS) this.#flow(frame, now);
      moving ||= shown && frame.moving;
      again ||= frame.moving || (shown && this.#flows && !this.calm);
    }
    this.#easeOff(gone, moving);
    this.#running = again && !document.hidden;
    if (this.#running) requestAnimationFrame(this.#step);
  };

  /** Many late frames in a row: this machine gets fewer pixels. */
  #easeOff(gone: number, moving: boolean): void {
    this.#late = gone > LATE_MS && gone < 1000 ? this.#late + 1 : Math.max(0, this.#late - 0.25);
    if (this.#late <= LATE_FRAMES) return;
    this.#late = 0;
    const key = moving ? 'moving' : 'water';
    this.#pixels[key] = Math.max(2.4e5, this.#pixels[key] * 0.7);
  }

  #moment(frame: WatchFrame): WatchMoment {
    const [w, h] = frame.box;
    return { stand: frame.stand, aspect: w / h, room: frame.room, theme: themeNow(), look: frame.look };
  }

  #uniforms(frame: WatchFrame) {
    return { ...watchUniforms(this.#moment(frame)), ...seaDrift(frame.lived) };
  }

  #whole(frame: WatchFrame, pixels: 'moving' | 'rest'): void {
    const size = fit(frame.box, pixels === 'rest' ? 2 : screenScale(), this.#pixels[pixels]);
    this.#show(frame, size, () => this.#parts?.scene.draw({ ...this.#uniforms(frame), uRes: size, uPart: WHOLE }));
  }

  /** The picture at rest, without its water: kept, one layer for each frame. */
  #settle(frame: WatchFrame): void {
    frame.dirty = false;
    const parts = this.#parts;
    if (!this.#flows || !parts) return this.#whole(frame, 'rest');
    const kept = this.#still.get(frame) ?? { layer: new Layer(parts.gl, this.#still.size + 1), unit: this.#still.size + 1 };
    this.#still.set(frame, kept);
    const size = fit(frame.box, 2, this.#pixels.rest);
    kept.layer.into(size, () => parts.scene.draw({ ...this.#uniforms(frame), uRes: size, uPart: STILL }));
    this.#flow(frame, performance.now());
  }

  #flow(frame: WatchFrame, now: number): void {
    const [parts, kept] = [this.#parts, this.#still.get(frame)];
    if (!parts || !kept) return;
    if (!this.calm) frame.lived += Math.min(0.1, (now - frame.last) / 1000);
    frame.last = now;
    const { gl, water, scene, lay } = parts;
    const size = fit(frame.box, screenScale(), this.#pixels.water);
    water.into(size, () => {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, size[0], Math.ceil(size[1] * Math.min(1, horizonOf(this.#moment(frame)))) + 3);
      scene.draw({ ...this.#uniforms(frame), uRes: size, uPart: WATER });
      gl.disable(gl.SCISSOR_TEST);
    });
    const screen = fit(frame.box, screenScale(), this.#pixels.rest);
    lay.reads('uStill', kept.unit);
    this.#show(frame, screen, () => lay.draw({ uRes: screen }));
  }

  /** Draws on the hidden canvas and copies it into the frame. */
  #show({ canvas, pen, host }: WatchFrame, [w, h]: Size, draw: () => void): void {
    const from = this.#canvas;
    if (from.width < w || from.height < h) Object.assign(from, { width: Math.max(from.width, w), height: Math.max(from.height, h) });
    this.#parts?.gl.viewport(0, 0, w, h);
    draw();
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    pen?.drawImage(from, 0, from.height - h, w, h, 0, 0, w, h);
    host.classList.add('is-drawn');
  }
}
