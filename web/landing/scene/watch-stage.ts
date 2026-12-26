// One WebGL context for all framed pictures of the landing page (plan 17): a hidden canvas draws for whichever frames are on screen and the
// result is copied into them. A frame that moves is drawn whole with fewer pixels; at rest it is drawn once with many, then only its water,
// about 30 times a second (as web/scene/shader-canvas.ts does for the one picture of the app). Until the lighthouse is ready the sea is there
// without it (approach-painter.ts, plan 20). Hidden tab or less motion: nothing runs. No WebGL, a refused shader or a lost card: the
// pictures of the page's CSS.
import { Layer, useTriangle } from '../../scene/gl-parts.ts';
import { seaDrift } from '../../scene/sea-drift.ts';
import { isSoftware, type Size } from '../../scene/shader-canvas.ts';
import { PixelBudget } from './pixel-budget.ts';
import type { Stand } from './stands.ts';
import { WatchFrame } from './watch-frame.ts';
import { watchParts, whenPartsReady, type WatchParts } from './watch-parts.ts';
import { horizonOf, watchUniforms, type Room, type WatchMoment } from './watch-uniforms.ts';
import { pageTheme } from '../../shared/page-theme.ts';

const [WHOLE, STILL, WATER] = [0, 1, 2];
const FRAME_MS = 30;

export class WatchStage {
  readonly #canvas = document.createElement('canvas');
  readonly #calm = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #frames: WatchFrame[] = [];
  readonly #still = new Map<WatchFrame, { readonly layer: Layer; readonly unit: number }>();
  #pixels = new PixelBudget(false);
  #parts: WatchParts | null = null;
  /** The sea can be drawn; the lighthouse too; the card is gone or refuses it. */
  #sea = false;
  #ready = false;
  #gone = false;
  #running = false;
  #last = 0;

  constructor(onReady: () => void) {
    const gl = this.#canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    document.addEventListener('visibilitychange', () => this.#wake());
    if (!gl) {
      this.#giveUp();
      return;
    }
    this.#canvas.addEventListener('webglcontextlost', () => this.#giveUp());
    this.#pixels = new PixelBudget(isSoftware(gl));
    useTriangle(gl);
    const parts = watchParts(gl);
    this.#parts = parts;
    void whenPartsReady(parts, {
      sea: () => {
        this.#sea = true;
        this.touch();
      },
      lighthouse: () => this.#begin(onReady),
      refused: () => this.#giveUp(),
    });
  }

  /** The lighthouse is ready: it comes into every picture that is on screen. */
  #begin(onReady: () => void): void {
    if (this.#gone) return;
    this.#ready = true;
    // Not said yet whether it is on screen (a reload has everything ready at once): it may be
    if (this.#sea && this.#lively) for (const frame of this.#frames) if (frame.seen !== false) frame.comeIn();
    onReady();
    this.touch();
  }

  get calm(): boolean {
    return this.#calm.matches;
  }

  frame(host: HTMLElement, stand: Stand, measure?: () => Room): WatchFrame {
    const moves = (): boolean => this.#ready && !this.#gone && !this.calm && !document.hidden;
    const frame = new WatchFrame(host, stand, { wake: () => this.#wake(), moves, ...(measure && { measure }) });
    this.#frames.push(frame);
    return frame;
  }

  /** Light / dark or the season changed: every frame again. */
  touch(): void {
    for (const frame of this.#frames) frame.touch();
  }

  /** Something may move: not with less motion, nor drawn by the processor. */
  get #lively(): boolean {
    return this.#pixels.flows && !this.calm;
  }

  /** Nothing can be drawn any more: the page's own pictures, also in place of what was drawn, which would keep its old light and hour. */
  #giveUp(): void {
    this.#gone = true;
    document.documentElement.classList.add('no-webgl');
    for (const { host } of this.#frames) host.classList.remove('is-drawn');
  }

  #wake(): void {
    if (this.#running || this.#gone || !(this.#sea || this.#ready) || document.hidden) return;
    this.#running = true;
    this.#last = performance.now();
    requestAnimationFrame(this.#step);
  }

  readonly #step = (now: number): void => {
    if (this.#gone) return;
    const gone = now - this.#last;
    this.#last = now;
    let [again, moving] = [false, false];
    for (const frame of this.#frames) frame.step(now);
    // A big picture for later is not drawn while one on screen is on its way: it would stop for a moment
    const busy = this.#frames.some((frame) => frame.seen && frame.moving);
    for (const frame of this.#frames) {
      const shown = frame.seen === true && frame.hasRoom;
      const waits = shown && this.#lively && now - frame.last > FRAME_MS;
      if (!this.#ready) {
        if (waits || (shown && frame.dirty)) this.#approach(frame, now);
      } else if (shown && frame.come < 1) this.#approach(frame, now);
      else if (shown && frame.moving) this.#whole(frame, 'moving');
      else if ((shown || (frame.near && frame.hasRoom && !busy)) && frame.dirty && !frame.moving) this.#settle(frame);
      else if (waits) this.#flow(frame, now);
      moving ||= shown && frame.moving;
      again ||= frame.moving || (shown && this.#lively);
    }
    // While the lighthouse is being prepared the frames are late for that, not for their size
    if (this.#ready) this.#pixels.took(gone, moving ? 'moving' : 'water');
    this.#running = again && !document.hidden;
    if (this.#running) requestAnimationFrame(this.#step);
  };

  #moment(frame: WatchFrame): WatchMoment {
    const [w, h] = frame.box;
    return { stand: frame.stand, aspect: w / h, room: frame.room, theme: pageTheme(), look: frame.look };
  }

  #uniforms(frame: WatchFrame) {
    return { ...watchUniforms(this.#moment(frame)), ...seaDrift(frame.lived) };
  }

  /** The sea alone, or the island on its way into it. */
  #approach(frame: WatchFrame, now: number): void {
    const parts = this.#parts;
    if (!parts || !this.#sea) return;
    frame.dirty = false;
    this.#live(frame, now);
    const size = this.#pixels.size(frame.box, 'moving');
    parts.approach.prepare(size, { ...this.#uniforms(frame), uRes: size, uPart: WHOLE }, this.#ready ? parts.scene : null);
    this.#show(frame, size, () =>
      parts.approach.lay(size, this.#moment(frame), { come: this.#ready ? frame.come : 0, dim: frame.coming.dim }),
    );
    frame.says(this.#ready ? 'coming' : 'sea');
  }

  /** Its water has moved on since it was last drawn. */
  #live(frame: WatchFrame, now: number): void {
    if (!this.calm) frame.lived += Math.min(0.1, (now - frame.last) / 1000);
    frame.last = now;
  }

  #whole(frame: WatchFrame, pixels: 'moving' | 'rest'): void {
    const size = this.#pixels.size(frame.box, pixels);
    this.#show(frame, size, () => this.#parts?.scene.draw({ ...this.#uniforms(frame), uRes: size, uPart: WHOLE }));
    frame.says('whole');
  }

  /** The picture at rest, without its water: kept, one layer for each frame. */
  #settle(frame: WatchFrame): void {
    frame.dirty = false;
    const parts = this.#parts;
    if (!this.#pixels.flows || !parts) return this.#whole(frame, 'rest');
    const kept = this.#still.get(frame) ?? { layer: new Layer(parts.gl, this.#still.size + 1), unit: this.#still.size + 1 };
    this.#still.set(frame, kept);
    const size = this.#pixels.size(frame.box, 'rest');
    kept.layer.into(size, () => parts.scene.draw({ ...this.#uniforms(frame), uRes: size, uPart: STILL }));
    this.#flow(frame, performance.now());
  }

  #flow(frame: WatchFrame, now: number): void {
    const [parts, kept] = [this.#parts, this.#still.get(frame)];
    if (!parts || !kept) return;
    this.#live(frame, now);
    const { gl, water, scene, lay } = parts;
    const size = this.#pixels.size(frame.box, 'water');
    water.into(size, () => {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, size[0], Math.ceil(size[1] * Math.min(1, horizonOf(this.#moment(frame)))) + 3);
      scene.draw({ ...this.#uniforms(frame), uRes: size, uPart: WATER });
      gl.disable(gl.SCISSOR_TEST);
    });
    const screen = this.#pixels.screen(frame.box);
    lay.reads('uStill', kept.unit);
    this.#show(frame, screen, () => lay.draw({ uRes: screen }));
    frame.says('whole');
  }

  /** Draws on the hidden canvas and copies it into the frame. */
  #show(frame: WatchFrame, [w, h]: Size, draw: () => void): void {
    const from = this.#canvas;
    if (from.width < w || from.height < h) Object.assign(from, { width: Math.max(from.width, w), height: Math.max(from.height, h) });
    this.#parts?.gl.viewport(0, 0, w, h);
    draw();
    frame.takes(from, [w, h]);
  }
}
