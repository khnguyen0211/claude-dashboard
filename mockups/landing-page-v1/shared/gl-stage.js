// One WebGL context for a whole page, many framed pictures: every frame is a plain 2D canvas in the layout, the hidden GL canvas draws
// for whichever frames are on screen and the result is copied into them. While something in a frame moves, the frame is drawn whole with
// fewer pixels; at rest it is drawn once with many, then only its living part (water, beam) is drawn again about 30 times a second.
// Hidden tab, frame off screen, "less motion": nothing runs. No WebGL: the frame keeps its CSS background.
(() => {
  const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const glide = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const soft = (x) => 1 - Math.pow(1 - x, 3);

  class Program {
    #places = new Map();
    constructor(gl, fragment) {
      this.gl = gl;
      this.id = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, VERTEX],
        [gl.FRAGMENT_SHADER, fragment],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(this.id, shader);
        (this.shaders ??= []).push(shader);
      }
      gl.bindAttribLocation(this.id, 0, 'a');
      gl.linkProgram(this.id);
    }
    /** Compiled in the background: the page does not wait for it. */
    ready() {
      const { gl } = this;
      const parallel = gl.getExtension('KHR_parallel_shader_compile');
      return new Promise((done, fail) => {
        const wait = () => {
          if (parallel && !gl.getProgramParameter(this.id, parallel.COMPLETION_STATUS_KHR)) return void setTimeout(wait, 30);
          if (gl.getProgramParameter(this.id, gl.LINK_STATUS)) return done(this);
          fail(new Error(this.shaders.map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(this.id)));
        };
        setTimeout(wait, 0);
      });
    }
    draw(uniforms) {
      const { gl } = this;
      gl.useProgram(this.id);
      for (const [name, value] of Object.entries(uniforms)) {
        if (!this.#places.has(name)) this.#places.set(name, gl.getUniformLocation(this.id, name));
        const place = this.#places.get(name);
        if (!place) continue;
        if (value instanceof Layer) gl.uniform1i(place, value.bind());
        else if (typeof value === 'number') gl.uniform1f(place, value);
        else if (value.length === 2) gl.uniform2fv(place, value);
        else if (value.length === 3) gl.uniform3fv(place, value);
        else gl.uniform4fv(place, value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  let units = 0;
  /** A picture kept on the graphics card. */
  class Layer {
    size = [0, 0];
    constructor(gl) {
      this.gl = gl;
      this.unit = units++ % 12;
      this.texture = gl.createTexture();
      this.buffer = gl.createFramebuffer();
    }
    bind() {
      this.gl.activeTexture(this.gl.TEXTURE0 + this.unit);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.texture);
      return this.unit;
    }
    into([w, h], draw) {
      const { gl } = this;
      this.bind();
      if (this.size[0] !== w || this.size[1] !== h) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
        this.size = [w, h];
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
      gl.viewport(0, 0, w, h);
      draw();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }

  const fit = ([w, h], scale, most) => {
    const s = Math.min(scale, Math.sqrt(most / (w * h)));
    return [Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s))];
  };
  const screenScale = () => Math.min(devicePixelRatio || 1, 2);

  /** A framed picture: numbers that move to where they are sent once, and rest. */
  class Frame {
    #tracks = [];
    #done = null;
    dirty = true;
    seen = false;
    lived = 0;
    constructor(stage, host, values) {
      this.stage = stage;
      this.host = host;
      this.values = { ...values };
      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-hidden', 'true');
      this.pen = this.canvas.getContext('2d', { alpha: false });
      host.prepend(this.canvas);
      new ResizeObserver(() => this.touch()).observe(host);
      new IntersectionObserver(([e]) => {
        this.seen = e.isIntersecting;
        if (this.seen) this.touch();
      }).observe(host);
    }
    get box() {
      return [this.host.clientWidth, this.host.clientHeight];
    }
    get aspect() {
      const [w, h] = this.box;
      return w / (h || 1);
    }
    get moving() {
      return this.#tracks.length > 0;
    }
    /** Draw again, once. */
    touch() {
      this.dirty = true;
      this.stage.wake();
    }
    set(values) {
      this.#tracks = this.#tracks.filter((t) => !(t.key in values));
      Object.assign(this.values, values);
      this.touch();
    }
    /** Send values somewhere in `ms`; a new journey replaces the old one of the same value. Resolves when all have arrived. */
    go(values, ms, { ease = glide, delay = 0 } = {}) {
      if (calm.matches || document.hidden || !this.stage.live) {
        this.set(values);
        return Promise.resolve();
      }
      const start = performance.now() + delay;
      this.#tracks = this.#tracks.filter((t) => !(t.key in values));
      for (const [key, to] of Object.entries(values)) if (this.values[key] !== to) this.#tracks.push({ key, from: this.values[key], to, start, ms, ease });
      this.stage.wake();
      return new Promise((done) => {
        const before = this.#done;
        this.#done = () => (before?.(), done());
        if (!this.#tracks.length) this.#arrive();
      });
    }
    #arrive() {
      const done = this.#done;
      this.#done = null;
      done?.();
    }
    step(now) {
      if (!this.#tracks.length) return;
      for (const t of this.#tracks) this.values[t.key] = t.from + (t.to - t.from) * t.ease(Math.min(1, Math.max(0, (now - t.start) / t.ms)));
      this.#tracks = this.#tracks.filter((t) => now - t.start < t.ms);
      this.dirty = true;
      if (!this.#tracks.length) this.#arrive();
    }
  }

  /** `paint(frame, tools, mode)`: mode "moving" | "rest" | "alive". `programs` = name → fragment shader. */
  class Stage {
    pixels = { moving: 9e5, rest: 4.2e6, alive: 1e6 };
    frames = [];
    live = false;
    #running = false;
    #late = 0;
    #last = 0;
    constructor({ programs, paint, onReady, alive = true }) {
      this.paint = paint;
      this.alive = alive;
      const canvas = (this.canvas = document.createElement('canvas'));
      const gl = (this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }));
      document.addEventListener('visibilitychange', () => this.wake());
      calm.addEventListener('change', () => this.frames.forEach((f) => f.touch()));
      if (!gl) return;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      this.software = Boolean(info && /swiftshader|software|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))));
      if (this.software) {
        this.pixels = { moving: 5e4, rest: 1.6e5, alive: 5e4 };
        this.alive = false;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.programs = Object.fromEntries(Object.entries(programs).map(([name, source]) => [name, new Program(gl, source)]));
      const began = performance.now();
      Promise.all(Object.values(this.programs).map((p) => p.ready())).then(
        () => {
          this.live = true;
          this.compiled = Math.round(performance.now() - began);
          onReady?.();
          this.frames.forEach((f) => f.touch());
        },
        (err) => console.error(`shader: ${err.message}`),
      );
    }
    frame(host, values) {
      const frame = new Frame(this, host, values);
      this.frames.push(frame);
      return frame;
    }
    layer() {
      return new Layer(this.gl);
    }
    size(frame, mode) {
      const scale = mode === 'rest' ? 2 : screenScale();
      return fit(frame.box, scale, this.pixels[mode]);
    }
    /** Draws on the hidden canvas and copies it into the frame. */
    show(frame, [w, h], draw) {
      const { gl, canvas } = this;
      if (canvas.width < w || canvas.height < h) Object.assign(canvas, { width: Math.max(canvas.width, w), height: Math.max(canvas.height, h) });
      gl.viewport(0, 0, w, h);
      draw();
      if (frame.canvas.width !== w || frame.canvas.height !== h) Object.assign(frame.canvas, { width: w, height: h });
      frame.pen.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
      if (!frame.shown) {
        frame.shown = true;
        frame.host.classList.add('is-drawn');
      }
    }
    wake() {
      if (this.#running || !this.live || document.hidden) return;
      this.#running = true;
      this.#last = performance.now();
      requestAnimationFrame(this.#step);
    }
    #step = (now) => {
      this.#running = false;
      if (document.hidden) return;
      const gone = now - this.#last;
      this.#last = now;
      let again = false;
      let moving = false;
      for (const frame of this.frames) {
        frame.step(now);
        if (!frame.seen || !frame.box[0] || !frame.box[1]) {
          again ||= frame.moving;
          continue;
        }
        if (frame.moving) {
          this.paint(frame, this, 'moving');
          moving = again = true;
        } else if (frame.dirty) {
          frame.dirty = false;
          this.paint(frame, this, 'rest');
          again = true;
        } else if (this.alive && !calm.matches && frame.still !== true) {
          if (now - (frame.last ?? 0) > 30) {
            frame.lived += Math.min(0.1, (now - (frame.last ?? now)) / 1000);
            frame.last = now;
            this.paint(frame, this, 'alive');
          }
          again = true;
        }
      }
      // Many late frames in a row: this machine gets fewer pixels
      this.#late = gone > 45 && gone < 1000 ? this.#late + 1 : Math.max(0, this.#late - 0.25);
      if (this.#late > 9) {
        this.#late = 0;
        const { pixels } = this;
        if (moving) pixels.moving = Math.max(2.4e5, pixels.moving * 0.72);
        else if (pixels.alive > 2e5) pixels.alive *= 0.66;
      }
      if (again) this.wake();
    };
  }

  window.GlStage = { Stage, glide, soft, calm };
})();
