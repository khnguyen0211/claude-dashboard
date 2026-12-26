// The few WebGL pieces the scene is built from (plan 12): a program compiled in the background, its uniforms, a texture drawn into.
import type { Uniforms } from './uniforms.ts';
const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const POLL_MS = 30;

export type { Uniforms };

/** A fragment shader over the whole canvas. */
export class Program {
  readonly #gl: WebGLRenderingContext;
  readonly #program: WebGLProgram;
  readonly #places = new Map<string, WebGLUniformLocation | null>();

  constructor(gl: WebGLRenderingContext, fragment: string) {
    this.#gl = gl;
    this.#program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.#program, shader);
    }
    gl.bindAttribLocation(this.#program, 0, 'a');
    gl.linkProgram(this.#program);
  }

  /** Calls back once it can draw, or `refused` when the driver does not take it. The page does not wait meanwhile. */
  whenReady(done: () => void, refused?: () => void): void {
    const gl = this.#gl;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const wait = (): void => {
      if (gl.isContextLost()) return;
      if (parallel && !gl.getProgramParameter(this.#program, parallel.COMPLETION_STATUS_KHR)) return void setTimeout(wait, POLL_MS);
      if (gl.getProgramParameter(this.#program, gl.LINK_STATUS)) done();
      else refused?.();
    };
    setTimeout(wait, 0);
  }

  /** Reads the layer drawn into texture unit `unit`. */
  reads(name: string, unit: number): void {
    this.#gl.useProgram(this.#program);
    this.#gl.uniform1i(this.#gl.getUniformLocation(this.#program, name), unit);
  }

  draw(uniforms: Uniforms): void {
    this.#gl.useProgram(this.#program);
    for (const [name, value] of Object.entries(uniforms)) this.#set(name, value);
    this.#gl.drawArrays(this.#gl.TRIANGLES, 0, 3);
  }

  #set(name: string, value: number | readonly number[]): void {
    const gl = this.#gl;
    if (!this.#places.has(name)) this.#places.set(name, gl.getUniformLocation(this.#program, name));
    const place = this.#places.get(name) ?? null;
    if (typeof value === 'number') gl.uniform1f(place, value);
    else if (value.length === 2) gl.uniform2fv(place, value);
    else gl.uniform3fv(place, value);
  }
}

/** The one big triangle every program draws. */
export function useTriangle(gl: WebGLRenderingContext): void {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}

/** A picture kept on the graphics card: `into` draws there instead of on the canvas. */
export class Layer {
  readonly #gl: WebGLRenderingContext;
  readonly #texture: WebGLTexture;
  readonly #buffer: WebGLFramebuffer;
  readonly #unit: number;
  #size: readonly [number, number] = [0, 0];

  constructor(gl: WebGLRenderingContext, unit: number) {
    this.#gl = gl;
    this.#unit = unit;
    this.#texture = gl.createTexture();
    this.#buffer = gl.createFramebuffer();
  }

  into([w, h]: readonly [number, number], draw: () => void): void {
    const gl = this.#gl;
    gl.activeTexture(gl.TEXTURE0 + this.#unit);
    gl.bindTexture(gl.TEXTURE_2D, this.#texture);
    if (this.#size[0] !== w || this.#size[1] !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      this.#size = [w, h];
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.#texture, 0);
    gl.viewport(0, 0, w, h);
    draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
