// The scene's <canvas> (plan 12). While the scene changes, the whole picture is drawn with fewer pixels. At rest the picture is drawn
// ONCE without its water, with more pixels than the screen (smooth edges), and kept; then only the water is drawn again
// and laid into it (`flow`), a small part of the work. No WebGL, or a shader the driver refuses: `ready` never comes and
// the CSS picture behind stays. Software drawing gets very few pixels and a still sea.
import { Layer, Program, useTriangle, type Uniforms } from './gl-parts.ts';

export type { Uniforms };

const [WHOLE, STILL, WATER] = [0, 1, 2];
const LAY = `precision highp float;uniform sampler2D uStill,uWater;uniform vec2 uRes;
void main(){vec2 p=gl_FragCoord.xy/uRes;vec4 s=texture2D(uStill,p);gl_FragColor=vec4(s.rgb+texture2D(uWater,p).rgb*s.a,1.);}`;

export type Size = readonly [number, number];

export class ShaderCanvas {
  readonly canvas = document.createElement('canvas');
  readonly #gl: WebGLRenderingContext | null;
  readonly #pixels = { moving: 9e5, rest: 4.6e6, water: 9e5 };
  #parts: { readonly scene: Program; readonly lay: Program; readonly still: Layer; readonly water: Layer } | null = null;
  #canFlow = true;
  #ready = false;
  #kept = false;

  constructor(fragment: string, onReady: () => void) {
    this.canvas.setAttribute('aria-hidden', 'true');
    const gl = this.canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    this.#gl = gl;
    if (!gl) return;
    if (isSoftware(gl)) {
      Object.assign(this.#pixels, { moving: 6e4, rest: 1.6e5 });
      this.#canFlow = false;
    }
    useTriangle(gl);
    this.#parts = { scene: new Program(gl, fragment), lay: new Program(gl, LAY), still: new Layer(gl, 0), water: new Layer(gl, 1) };
    this.#parts.scene.whenReady(() => {
      this.#parts?.lay.reads('uWater', 1); // uStill: unit 0, where every sampler starts
      this.#ready = true;
      onReady();
    });
  }

  get ready(): boolean {
    return this.#ready;
  }

  /** The water may move on this machine. */
  get canFlow(): boolean {
    return this.#ready && this.#canFlow;
  }

  /** The whole picture in a box of `box` CSS pixels, once. */
  draw(box: Size, moving: boolean, uniforms: Uniforms): void {
    if (!this.#gl || !this.#parts || !this.#ready) return;
    this.#kept = false;
    const size = fit(box, moving ? screenScale() : 2, moving ? this.#pixels.moving : this.#pixels.rest);
    this.#onCanvas(this.#gl, size);
    this.#parts.scene.draw({ ...uniforms, uRes: size, uPart: WHOLE });
  }

  /** The picture at rest, without its water: kept for `flow`. */
  settle(box: Size, uniforms: Uniforms): void {
    const parts = this.#parts;
    if (!parts || !this.#ready) return;
    const size = fit(box, 2, this.#pixels.rest);
    parts.still.into(size, () => parts.scene.draw({ ...uniforms, uRes: size, uPart: STILL }));
    this.#kept = true;
  }

  /** The water as it is now, laid into the picture at rest. `horizon` = how high the sea reaches, 0..1. */
  flow(box: Size, uniforms: Uniforms, horizon: number): void {
    const [gl, parts] = [this.#gl, this.#parts];
    if (!gl || !parts || !this.#kept) return;
    const size = fit(box, screenScale(), this.#pixels.water);
    parts.water.into(size, () => {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, size[0], Math.ceil(size[1] * horizon) + 3);
      parts.scene.draw({ ...uniforms, uRes: size, uPart: WATER });
      gl.disable(gl.SCISSOR_TEST);
    });
    const screen = fit(box, screenScale(), this.#pixels.rest);
    this.#onCanvas(gl, screen);
    parts.lay.draw({ uRes: screen });
  }

  /** The frames come too slowly: fewer pixels while it moves. */
  easeOff(): void {
    this.#pixels.moving = Math.max(3e5, this.#pixels.moving * 0.7);
    this.#pixels.water = Math.max(2.5e5, this.#pixels.water * 0.6);
  }

  #onCanvas(gl: WebGLRenderingContext, [w, h]: Size): void {
    if (this.canvas.width !== w || this.canvas.height !== h) Object.assign(this.canvas, { width: w, height: h });
    gl.viewport(0, 0, w, h);
  }
}

export const screenScale = (): number => Math.min(devicePixelRatio || 1, 2);

/** Drawn by the processor, not by a graphics card. */
export function isSoftware(gl: WebGLRenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return Boolean(info && /swiftshader|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))));
}

/** The size to draw a box at: `scale` times its CSS pixels, never more than `most` pixels. */
export function fit([width, height]: Size, scale: number, most: number): Size {
  const s = Math.min(scale, Math.sqrt(most / (width * height)));
  return [Math.max(2, Math.round(width * s)), Math.max(2, Math.round(height * s))];
}
