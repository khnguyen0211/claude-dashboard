// What falls in front of a framed scene: the app's own pieces (snow, petals, leaves, lanterns…) and their way down, inside one frame.
// Runs only while the frame is on screen.
(() => {
  const { howMany, newPiece, step, drawPiece } = AppParts;
  window.Weather = class {
    #pieces = [];
    #air = null;
    #seen = false;
    #running = false;
    #last = 0;
    constructor(host, horizon = 0.55) {
      this.host = host;
      this.horizon = horizon;
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'weather';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.pen = this.canvas.getContext('2d');
      host.append(this.canvas);
      new IntersectionObserver(([e]) => ((this.#seen = e.isIntersecting), this.#wake())).observe(host);
      new ResizeObserver(() => (this.#fit(), this.#wake())).observe(host);
      document.addEventListener('visibilitychange', () => this.#wake());
    }
    #fit() {
      const s = Math.min(devicePixelRatio || 1, 2);
      Object.assign(this.canvas, { width: this.host.clientWidth * s, height: this.host.clientHeight * s });
      this.scale = s;
    }
    get #sky() {
      const { clientWidth: width, clientHeight: height } = this.host;
      return { width, height, horizon: height * this.horizon };
    }
    /** Another air: what is there falls to its end, the new one comes in. */
    air(air) {
      this.#air = air;
      const sky = this.#sky;
      this.#pieces = this.#pieces.filter((p) => p.air === air || Math.random() < 0.35);
      const n = air ? howMany(air, sky.width, sky.height) : 0;
      for (let i = this.#pieces.length; i < n; i++) this.#pieces.push(Object.assign(newPiece(air, sky, true), { air, alpha: 0 }));
      this.#wake();
    }
    #wake() {
      if (this.#running || !this.#seen || document.hidden || !this.#pieces.length) return;
      this.#running = true;
      this.#last = performance.now();
      requestAnimationFrame(this.#frame);
    }
    #frame = (now) => {
      this.#running = false;
      const seconds = Math.min(0.05, (now - this.#last) / 1000);
      this.#last = now;
      const { pen, scale } = this;
      const sky = this.#sky;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, sky.width, sky.height);
      const gust = 0.5 + 0.5 * Math.sin(now / 5200) * Math.sin(now / 3100);
      this.#pieces = this.#pieces.filter((p) => step(p, p.air, sky, seconds, gust) || p.alpha > 0.02 && p.y < sky.height * 0.5 && p.x > 0);
      const air = this.#air;
      if (air && this.#pieces.length < howMany(air, sky.width, sky.height)) this.#pieces.push(Object.assign(newPiece(air, sky, air.fall[0] < 0), { air, alpha: 0 }));
      for (const p of this.#pieces) drawPiece(pen, p.air.sprite, p);
      if (Landing.calm.matches) return; // one still picture
      if (this.#seen && !document.hidden) {
        this.#running = true;
        requestAnimationFrame(this.#frame);
      }
    };
  };
})();
