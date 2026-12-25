// Life of a homepage scene (v4–v8). A scene only describes ONE picture from a few values; this file decides when it moves:
//   intro 0→1  the page arrives (once)          open 0→1  locked → unlocked: the version's one big moment
//   pulse 0→1  one quiet beat when a new minute starts or the account changes      hour  the time on the clock
// Between those it draws nothing (no loop, no GPU use at rest). While moving it draws fewer pixels, then one sharp frame.
// Stage.make({ frag | draw, uniforms, introMs, openMs, pulseMs }) → { mount, update, leave, values }.
(function () {
  const EASE = { out: (x) => 1 - Math.pow(1 - x, 3), io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), line: (x) => x };
  const srgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), lin = (h) => srgb(h).map((x) => Math.pow(x, 2.2));
  const mixHex = (a, b, f) => { const [x, y] = [srgb(a), srgb(b)]; return `#${x.map((v, i) => Math.round((v + (y[i] - v) * f) * 255).toString(16).padStart(2, '0')).join('')}`; };
  /** Colours of an hour from a table [[hour, { name: '#hex', … }], …], going round midnight. */
  function at(table, h) {
    const i = table.findIndex(([x]) => x > h), b = table[i < 0 ? 0 : i], a = table[(i < 0 ? table.length : i || table.length) - 1], span = (b[0] - a[0] + 24) % 24 || 24, f = ((h - a[0] + 24) % 24) / span;
    return Object.fromEntries(Object.keys(a[1]).map((k) => [k, typeof a[1][k] === 'number' ? a[1][k] + (b[1][k] - a[1][k]) * f : mixHex(a[1][k], b[1][k], f)]));
  }

  /** Compiles in the background (KHR_parallel_shader_compile): the page is usable at once, the picture fades in when ready. */
  function program(canvas, frag, ready) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const par = gl.getExtension('KHR_parallel_shader_compile'), pr = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, `precision highp float;uniform vec2 uRes;\n${frag}`]].map(([type, src]) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); return x; });
    gl.bindAttribLocation(pr, 0, 'a');
    gl.linkProgram(pr);
    const start = () => {
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('scene shader', shaders.map((x) => gl.getShaderInfoLog(x)).join(''), gl.getProgramInfoLog(pr)); return; }
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      api.ok = true;
      ready();
    };
    (function wait() { if (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) setTimeout(wait, 30); else setTimeout(start, 0); })();
    const where = {}, tex = {};
    const api = {
      gl, ok: false,
      set(o) {
        for (const [k, x] of Object.entries(o)) {
          const u = (where[k] ??= gl.getUniformLocation(pr, k));
          if (typeof x === 'number') gl.uniform1f(u, x);
          else if (typeof x === 'string') gl.uniform3fv(u, lin(x));
          else if (x.length === 5) gl.uniform1fv(u, x);
          else gl[`uniform${x.length}fv`](u, x);
        }
      },
      /** A canvas as texture n. */
      texture(n, name, source) {
        gl.activeTexture(gl.TEXTURE0 + n);
        if (!tex[n]) { gl.bindTexture(gl.TEXTURE_2D, (tex[n] = gl.createTexture())); for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x); }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.uniform1i(gl.getUniformLocation(pr, name), n);
      },
      draw() { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    };
    return api;
  }

  function make(o) {
    const canvas = document.createElement('canvas'), v = { hour: 14, open: 0, intro: 1, pulse: 1 }, ms = { intro: 2000, open: 3200, pulse: 2600, ...o.ms };
    canvas.className = o.frag ? 'stage-c' : 'stage-c ready';
    canvas.setAttribute('aria-hidden', 'true');
    let host = null, live = false, minute = -1, raf = 0, tracks = [], prog, ctx, budget = 9e5, who = null;

    function draw(moving) {
      if (!host?.isConnected) return;
      const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w || !h) return;
      const s = Math.min(moving || !o.frag ? dpr : 2, Math.sqrt((moving ? budget : 4.6e6) / (w * h))) /* at rest a shader draws up to twice the pixels: smooth edges */, W = Math.max(2, Math.round(w * s)), HH = Math.max(2, Math.round(h * s));
      if (canvas.width !== W || canvas.height !== HH) { canvas.width = W; canvas.height = HH; }
      const info = { ...v, w, h, s: W / w, moving, dark: document.documentElement.dataset.theme === 'dark' ? 1 : 0, mode: host.dataset.scene || 'page' };
      if (o.frag) {
        prog ??= program(canvas, o.frag, begin);
        if (!prog?.ok) return;
        prog.set({ uRes: [W, HH], uDark: info.dark, uHour: v.hour, uOpen: v.open, uIntro: v.intro, uPulse: v.pulse });
        prog.set(o.uniforms?.(info, prog) || {});
        prog.draw();
      } else { ctx ??= canvas.getContext('2d'); ctx.setTransform(info.s, 0, 0, info.s, 0, 0); o.draw(ctx, info); }
      o.after?.(info, host);
      if (!moving || tone.at !== host) tone(host);
    }
    /** Writes on the picture stay readable at every hour: dark ink on a bright sky, light ink on a dark one. */
    function tone(el) {
      const hm = el.parentElement, e = hm?.matches('.hm') && hm.querySelector('.time');
      if (!e) return;
      tone.at = el;
      const g = (tone.c ??= Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d', { willReadFrequently: true })), a = el.getBoundingClientRect(), b = e.getBoundingClientRect();
      if (!a.width || !b.width) return;
      g.drawImage(canvas, 0, 0, 64, 36);
      const x = Math.max(0, Math.floor(((b.left - a.left) / a.width) * 64)), y = Math.max(0, Math.floor(((b.top - a.top) / a.height) * 36)), d = g.getImageData(x, y, Math.max(1, Math.min(64 - x, Math.ceil((b.width / a.width) * 64))), Math.max(1, Math.min(36 - y, Math.ceil((b.height / a.height) * 36)))).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * Math.pow(d[i] / 255, 2.2) + 0.7152 * Math.pow(d[i + 1] / 255, 2.2) + 0.0722 * Math.pow(d[i + 2] / 255, 2.2);
      hm.dataset.tone = sum / (d.length / 4) > 0.2 ? 'bright' : 'dark';
    }
    let queue = null;
    function begin() { canvas.classList.add('ready'); const q = queue; queue = null; draw(!!q); if (q) play(q); }
    /** Moves values to a target once. A new move of the same value replaces the old one. */
    function play(list) {
      if (o.frag && prog && !prog.ok) { queue = [...(queue || []).filter((t) => !list.some((x) => x.k === t.k)), ...list]; return; }
      if (!Mock.motion()) { for (const t of list) v[t.k] = t.to; tracks = []; return draw(false); }
      const now = performance.now();
      tracks = [...tracks.filter((t) => !list.some((x) => x.k === t.k)), ...list.map((t) => ({ ...t, a: v[t.k], t0: now + (t.wait || 0) }))];
      cancelAnimationFrame(raf);
      let last = now, slow = 0;
      (function run(t) {
        if (t - last > 34) slow++; else slow = Math.max(0, slow - 0.5);
        if (slow > 5 && budget > 3e5) { budget *= 0.7; slow = 0; }
        last = t;
        for (const x of tracks) { const f = Math.min(1, Math.max(0, (t - x.t0) / x.ms)); v[x.k] = x.a + (x.to - x.a) * EASE[x.ease || 'line'](f); x.done = f >= 1; }
        tracks = tracks.filter((x) => !x.done);
        draw(tracks.length > 0);
        if (tracks.length) raf = requestAnimationFrame(run);
      })(now);
    }
    const beat = () => { v.pulse = 0; play([{ k: 'pulse', to: 1, ms: ms.pulse }]); };
    return {
      values: v, beat, redraw: () => draw(false),
      mount(el, s, enter) {
        host = el;
        el.prepend(canvas);
        const h = Time.facts().hour, open = s.page === 'lock' ? 0 : 1, list = [], id = H.active().id;
        minute = Math.floor(h * 60);
        if (enter && !live && ms.intro) { v.intro = 0; v.open = open; list.push({ k: 'intro', to: 1, ms: ms.intro }); if (s.page === 'start' && !o.still) v.open = 1; }
        if (v.open !== open) list.push({ k: 'open', to: open, ms: open ? ms.open : ms.open * 0.45, ease: 'line' });
        if (live && Math.abs(v.hour - h) > 0.02) list.push({ k: 'hour', to: h, ms: 900, ease: 'out' }); else v.hour = h;
        if (live && who && who !== id) { v.pulse = 0; list.push({ k: 'pulse', to: 1, ms: ms.pulse }); }
        who = id;
        live = true;
        draw(list.length > 0);
        if (list.length) play(list);
      },
      update() { const h = Time.facts().hour, m = Math.floor(h * 60); if (m !== minute) { minute = m; v.hour = h; if (!tracks.length) beat(); } },
      leave() { live = false; cancelAnimationFrame(raf); tracks = []; v.intro = v.pulse = 1; },
    };
  }
  window.Stage = { make, at, mixHex, EASE };
})();
