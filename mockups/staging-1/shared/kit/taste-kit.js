/* taste-kit.js: built for the re-structure-v1 mockups from the design-taste-frontend skill kit (effects contour-lines, bayer-dither, dot-terrain, grid-pulse, ruled-grounds, halftone-screen, ascii-shade, line-engraving; moments counter-rolls, marquee-row, liquid-type, cursor-spotlight; diagram.js). Do not edit: rebuild. */
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/fx.js
  var fx_exports = {};
  __export(fx_exports, {
    GLSL_LIB: () => GLSL_LIB,
    VERSION: () => VERSION,
    color: () => color,
    compose: () => compose,
    config: () => config,
    default: () => fx_default,
    fallbackCSS: () => fallbackCSS,
    get: () => get,
    glBudget: () => glBudget,
    grainCSS: () => grainCSS,
    hashSeed: () => hashSeed,
    lifecycle: () => lifecycle,
    load: () => load,
    mount: () => mount,
    mountAll: () => mountAll,
    normalizePalette: () => normalizePalette,
    paletteKind: () => paletteKind,
    readPalette: () => readPalette,
    register: () => register,
    resolveParams: () => resolveParams,
    rng: () => rng,
    setClock: () => setClock,
    shader: () => shader,
    unmountAll: () => unmountAll
  });
  var VERSION = "1.0.0";
  var HAS_DOM = typeof window !== "undefined" && typeof document !== "undefined";
  var config = {
    maxDpr: 1.75,
    // device-pixel-ratio cap for shader canvases (crisp effects may pass their own)
    maxLive: 14,
    // live WebGL contexts kept at once; idle off-screen ones are released
    forceFallback: false,
    // true: every shader effect uses its CSS fallback (testing)
    forceWebGL1: false,
    // true: skip WebGL2 (testing the GLSL ES 1.00 path)
    clock: null,
    // a number freezes every effect at that time in seconds (screenshots)
    adaptive: true,
    // lower the render scale when frames run slow
    base: null
    // URL of the effects folder; defaults to the folder of this file
  };
  var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  var toLin = (v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  var toGam = (v) => v <= 31308e-7 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  function hexToRgb(hex) {
    let h2 = String(hex).trim().replace(/^#/, "");
    if (h2.length === 3 || h2.length === 4) h2 = h2.split("").map((c) => c + c).join("");
    const n = parseInt(h2.slice(0, 6), 16);
    if (!Number.isFinite(n)) throw new Error(`fx: not a hex colour: ${hex}`);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function rgbToHex(c) {
    return "#" + c.slice(0, 3).map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0")).join("");
  }
  function toRgb(c) {
    if (Array.isArray(c) || ArrayBuffer.isView(c)) return [c[0], c[1], c[2]];
    return hexToRgb(c);
  }
  function rgbToLab(rgb) {
    const [r, g, b] = rgb.map(toLin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s2 = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s2,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s2,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s2
    ];
  }
  function labToLinear([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s2 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s2,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s2,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s2
    ];
  }
  var inGamut = (lin3) => lin3.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  function labToRgb(lab2) {
    let lin3 = labToLinear(lab2);
    if (!inGamut(lin3)) {
      const [L, a, b] = [clamp(lab2[0], 0, 1), lab2[1], lab2[2]];
      let lo = 0, hi = 1;
      for (let i = 0; i < 18; i++) {
        const k = (lo + hi) / 2;
        if (inGamut(labToLinear([L, a * k, b * k]))) lo = k;
        else hi = k;
      }
      lin3 = labToLinear([L, a * lo, b * lo]);
    }
    return lin3.map((v) => toGam(clamp(v, 0, 1)));
  }
  var lab = (c) => rgbToLab(toRgb(c));
  var fromLab = (L) => rgbToHex(labToRgb(L));
  function lch(c) {
    const [L, a, b] = lab(c);
    return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360];
  }
  function fromLch([L, C, h2]) {
    const r = h2 * Math.PI / 180;
    return fromLab([L, C * Math.cos(r), C * Math.sin(r)]);
  }
  function relLum(c) {
    const [r, g, b] = toRgb(c).map(toLin);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  var color = {
    /** hex or [r,g,b] 0..1 -> [r,g,b] 0..1 (sRGB) */
    rgb: toRgb,
    /** [r,g,b] 0..1 or hex -> '#rrggbb' */
    hex: (c) => rgbToHex(toRgb(c)),
    /** -> [L,a,b] OKLab */
    lab,
    /** OKLab -> hex (gamut-mapped by reducing chroma) */
    fromLab,
    /** -> [L, C, hue degrees] OKLCH */
    lch,
    fromLch,
    /** perceptual mix in OKLab, t = 0 gives a, 1 gives b */
    mix(a, b, t = 0.5) {
      const A = lab(a), B = lab(b);
      return fromLab(A.map((v, i) => v + (B[i] - v) * t));
    },
    /** add to OKLab lightness (-1..1) */
    lighten(c, d = 0.08) {
      const [L, a, b] = lab(c);
      return fromLab([clamp(L + d, 0, 1), a, b]);
    },
    darken(c, d = 0.08) {
      return color.lighten(c, -d);
    },
    /** multiply OKLCH chroma */
    saturate(c, k = 1.2) {
      const [L, C, h2] = lch(c);
      return fromLch([L, C * k, h2]);
    },
    /** OKLCH adjust: l adds lightness, c multiplies chroma, h adds hue degrees */
    adjust(c, { l = 0, c: ck = 1, h: h2 = 0 } = {}) {
      const [L, C, H] = lch(c);
      return fromLch([clamp(L + l, 0, 1), C * ck, (H + h2 + 360) % 360]);
    },
    /** keep this colour's hue and chroma, take another colour's lightness */
    withLightness(c, L) {
      const [, C, h2] = lch(c);
      return fromLch([clamp(L, 0, 1), C, h2]);
    },
    luminance: relLum,
    /** WCAG contrast ratio */
    contrast(a, b) {
      const x = relLum(a), y = relLum(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    },
    isDark: (c) => lab(c)[0] < 0.6,
    chroma: (c) => lch(c)[1],
    /** shortest hue distance in degrees; 0 when either colour is near grey */
    hueDistance(a, b) {
      const A = lch(a), B = lch(b);
      if (A[1] < 0.03 || B[1] < 0.03) return 0;
      const d = Math.abs(A[2] - B[2]) % 360;
      return d > 180 ? 360 - d : d;
    },
    /** the candidate with the best contrast on bg */
    readable(bg, ...candidates) {
      return candidates.reduce((best, c) => color.contrast(bg, c) > color.contrast(bg, best) ? c : best);
    },
    /** shader-ready vectors */
    vec3: (c) => toRgb(c),
    labVec: (c) => lab(c)
  };
  var DEFAULT_PALETTE = { bg: "#ffffff", surface: "#f4f4f4", ink: "#111111", muted: "#6b6b6b", accent: "#1a4be0", accentInk: "#ffffff" };
  function normalizePalette(p) {
    p = p || {};
    const bg = color.hex(p.bg || p.paper || DEFAULT_PALETTE.bg);
    const ink = color.hex(p.ink || p.text || (color.isDark(bg) ? "#f2f2f2" : "#111111"));
    return {
      bg,
      surface: color.hex(p.surface || color.mix(bg, ink, 0.05)),
      ink,
      muted: color.hex(p.muted || color.mix(ink, bg, 0.45)),
      accent: color.hex(p.accent || ink),
      accentInk: color.hex(p.accentInk || p["accent-ink"] || bg)
    };
  }
  function paletteKind(p) {
    const [L, C] = lch(normalizePalette(p).bg);
    if (C > 0.07) return "colour";
    return L < 0.55 ? "dark" : "light";
  }
  var probe = null;
  function cssToHex(value) {
    value = (value || "").trim();
    if (!value) return null;
    if (/^#[0-9a-f]{3,8}$/i.test(value)) return color.hex(value);
    if (!HAS_DOM) return null;
    probe = probe || document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    probe.canvas.width = probe.canvas.height = 1;
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "#000";
    probe.fillStyle = value;
    probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    return rgbToHex([d[0] / 255, d[1] / 255, d[2] / 255]);
  }
  function readPalette(el) {
    if (!HAS_DOM) return normalizePalette();
    const cs = getComputedStyle(el || document.documentElement);
    const get2 = (...names) => {
      for (const n of names) {
        const v = cssToHex(cs.getPropertyValue(n));
        if (v) return v;
      }
      return void 0;
    };
    return normalizePalette({
      bg: get2("--fx-bg", "--bg", "--paper"),
      surface: get2("--fx-surface", "--surface"),
      ink: get2("--fx-ink", "--ink", "--text"),
      muted: get2("--fx-muted", "--muted"),
      accent: get2("--fx-accent", "--accent"),
      accentInk: get2("--fx-accent-ink", "--accent-ink")
    });
  }
  function hashSeed(s2) {
    if (typeof s2 === "number" && Number.isFinite(s2)) return Math.abs(Math.floor(s2)) % 1e4;
    let h2 = 2166136261;
    for (const ch of String(s2 ?? "")) {
      h2 ^= ch.charCodeAt(0);
      h2 = Math.imul(h2, 16777619);
    }
    return (h2 >>> 0) % 1e4;
  }
  function rng(seed) {
    let a = hashSeed(seed) * 2654435761 >>> 0 || 1;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function resolveParams(schema, given) {
    const out = {};
    for (const [k, d] of Object.entries(schema || {})) {
      let v = given && given[k] != null && given[k] !== "" ? Number(given[k]) : d.default;
      if (!Number.isFinite(v)) v = d.default;
      if (d.min != null) v = Math.max(d.min, v);
      if (d.max != null) v = Math.min(d.max, v);
      if (d.step) v = Math.round((v - (d.min || 0)) / d.step) * d.step + (d.min || 0);
      out[k] = +v.toFixed(6);
    }
    return out;
  }
  var CALM_SPOTS = [[0.18, 0.78], [0.82, 0.78], [0.18, 0.22], [0.82, 0.22], [0.5, 0.85], [0.5, 0.15], [0.12, 0.5], [0.88, 0.5], [0.5, 0.5]];
  var FOCAL = {
    orbX: [0.3, 0.7],
    orbY: [0.35, 0.65],
    originX: [0.05, 0.95],
    x: [0.25, 0.75],
    splitX: [0.25, 0.75],
    splitY: [0.3, 0.7]
  };
  var FOCAL_BY_ID = {
    ridgeline: { focus: [0.4, 0.6] },
    "gradient-mesh": { angle: [-60, 60] },
    "silk-folds": { angle: [-60, 60] },
    "line-engraving": { angle: [0, 180] },
    "halftone-screen": { angle: [15, 75] },
    "painterly-landscape": { horizon: [0.4, 0.5], hillY: [0.04, 0.22] }
  };
  function compose(effect, given, seed) {
    const schema = effect.params || {};
    const g = { ...given || {} };
    const has = (k) => g[k] != null && g[k] !== "";
    const r = rng(`compose:${effect.id}:${seed}`);
    if (schema.calmX && schema.calmY && !has("calmX") && !has("calmY")) {
      const [x, y] = CALM_SPOTS[Math.floor(r() * CALM_SPOTS.length)];
      g.calmX = Math.min(1, Math.max(0, x + (r() - 0.5) * 0.08));
      g.calmY = Math.min(1, Math.max(0, y + (r() - 0.5) * 0.08));
    }
    const focal = { ...FOCAL, ...FOCAL_BY_ID[effect.id] || {} };
    for (const [k, [lo, hi]] of Object.entries(focal)) {
      if (schema[k] && !has(k)) g[k] = lo + r() * (hi - lo);
    }
    return g;
  }
  function grainCSS(opacity = 0.08, frequency = 0.85) {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 ${opacity * 2.2} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;
    return `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/</g, "%3C").replace(/>/g, "%3E").replace(/ /g, "%20")}")`;
  }
  function fallbackCSS(palette, { at = "78% 18%", tint = 0.32 } = {}) {
    const p = normalizePalette(palette);
    const a = color.mix(p.bg, p.accent, tint);
    const b = color.mix(p.bg, p.ink, color.isDark(p.bg) ? 0.1 : 0.06);
    return `${grainCSS(color.isDark(p.bg) ? 0.05 : 0.07)}, radial-gradient(70% 90% at ${at}, ${a}, transparent 72%), radial-gradient(80% 100% at 12% 96%, ${b}, transparent 70%), ${p.bg}`;
  }
  var lifecycles = /* @__PURE__ */ new Set();
  var reducedQuery = HAS_DOM && window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function lifecycle(el, { draw, still: still2 = 3, fps = 60, rootMargin = "12% 0px", onShow, onHide, idle } = {}) {
    if (!HAS_DOM) throw new Error("fx.lifecycle needs a browser");
    let userPaused = false, inView = false, destroyed = false, raf = 0, last = 0, sinceDraw = 1e9, t = 0;
    const reduced2 = () => !!(reducedQuery && reducedQuery.matches);
    const now = () => config.clock != null ? +config.clock : reduced2() ? still2 : t;
    const running = () => !destroyed && !userPaused && inView && !document.hidden && config.clock == null && !reduced2() && !(idle && idle());
    const minGap = 1 / Math.max(1, fps) - 4e-3;
    function loop(ts) {
      raf = 0;
      if (!running()) return;
      const dt = last ? Math.min((ts - last) / 1e3, 0.1) : 0;
      last = ts;
      t += dt;
      sinceDraw += dt;
      if (dt === 0 || fps >= 60 || sinceDraw >= minGap) {
        draw(t, sinceDraw > 1e8 ? 0 : sinceDraw);
        sinceDraw = 0;
      }
      raf = requestAnimationFrame(loop);
    }
    function sync() {
      if (destroyed) return;
      if (running()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(loop);
        }
      } else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        if (inView && !document.hidden) draw(now(), 0);
      }
    }
    const io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      const was = inView;
      inView = e.isIntersecting;
      if (inView && !was && onShow) onShow();
      if (!inView && was && onHide) onHide();
      sync();
    }, { rootMargin });
    io.observe(el);
    const onVis = () => sync();
    document.addEventListener("visibilitychange", onVis);
    if (reducedQuery) reducedQuery.addEventListener?.("change", onVis);
    const api2 = {
      sync,
      pause() {
        userPaused = true;
        sync();
      },
      resume() {
        userPaused = false;
        sync();
      },
      redraw() {
        if (inView && !destroyed) draw(now(), 0);
      },
      destroy() {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        if (reducedQuery) reducedQuery.removeEventListener?.("change", onVis);
        lifecycles.delete(api2);
      },
      get time() {
        return now();
      },
      get visible() {
        return inView;
      },
      get running() {
        return running();
      }
    };
    lifecycles.add(api2);
    return api2;
  }
  function setClock(t) {
    config.clock = t == null || t === "" ? null : +t;
    for (const l of lifecycles) l.sync();
  }
  var GLSL_LIB = (
    /* glsl */
    `
#if __VERSION__ >= 300
out vec4 fxColor;
uint fx_u32(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
// integer hash of a lattice point (p is floored), 0..1
float fx_hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + ivec2(8192));
  return float(fx_u32(q.x + fx_u32(q.y + fx_u32(uint(u_seed) + 1u)))) * (1.0 / 4294967295.0);
}
#else
#define fxColor gl_FragColor
#define texture texture2D
// float-only scramble (no sine, so no streaks on GPUs with coarse sin); repeats every 1024 cells
float fx_hash(vec2 p) {
  p = mod(floor(p), 1024.0);
  vec3 q = fract(vec3(p.x, p.y, p.x + p.y) * vec3(0.1031, 0.11369, 0.13787) + fract(u_seed * 0.00731));
  q += dot(q, q.yzx + 31.32);
  return fract((q.x + q.y) * q.z);
}
#endif
const float FX_TAU = 6.28318530718;
vec2 fx_hash2(vec2 p) { return vec2(fx_hash(p), fx_hash(p + vec2(37.0, 91.0))); }
// value noise, 0..1
float fx_vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = fx_hash(i), b = fx_hash(i + vec2(1.0, 0.0)), c = fx_hash(i + vec2(0.0, 1.0)), d = fx_hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// gradient noise, about -0.7..0.7, smooth (quintic)
vec2 fx_grad(vec2 i) { float a = fx_hash(i) * FX_TAU; return vec2(cos(a), sin(a)); }
float fx_noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(fx_grad(i), f);
  float b = dot(fx_grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(fx_grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(fx_grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// three octaves of gradient noise, about -0.8..0.8
float fx_fbm(vec2 p) {
  float s = fx_noise(p);
  p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.3;
  s += 0.5 * fx_noise(p);
  p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.7;
  s += 0.25 * fx_noise(p);
  return s / 1.2;
}
// interleaved gradient noise of a pixel, 0..1 (cheap, blue-ish)
float fx_ign(vec2 px) { return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715)))); }
// film grain for this pixel, triangular -1..1; frame changes the pattern
float fx_grain(vec2 px, float frame) {
  vec2 o = vec2(frame * 41.0, frame * 73.0);
  return fx_hash(px + o) + fx_hash(px + o + vec2(1913.0, 2741.0)) - 1.0;
}
// ordered dither threshold of an 8x8 Bayer matrix, 0..1 (px in cells)
float fx_bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float fx_bayer4(vec2 a) { return fx_bayer2(0.5 * a) * 0.25 + fx_bayer2(a); }
float fx_bayer(vec2 a) { return fx_bayer4(0.5 * a) * 0.25 + fx_bayer2(a); }
// colour spaces: sRGB <-> linear <-> OKLab
vec3 fx_lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 fx_srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 fx_oklab(vec3 srgb) {
  vec3 c = fx_lin(srgb);
  vec3 lms = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
                  dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
                  dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(max(lms, vec3(0.0)), vec3(1.0 / 3.0));
  return vec3(dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
              dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
              dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fx_rgb(vec3 lab) {
  vec3 lms = vec3(lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z,
                  lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z,
                  lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z);
  lms = lms * lms * lms;
  vec3 c = vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
                dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
                dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
  return fx_srgb(c);
}
// perceptual mix of two sRGB colours
vec3 fx_mix(vec3 a, vec3 b, float t) { return fx_rgb(mix(fx_oklab(a), fx_oklab(b), t)); }
// add triangular dither of one 8-bit step: removes banding from smooth gradients
vec3 fx_dither(vec3 c) {
  float n = fx_hash(gl_FragCoord.xy + vec2(3.0, 7.0)) + fx_ign(gl_FragCoord.xy) - 1.0;
  return c + n / 255.0;
}
// 0..1 coordinates, y down (CSS-like), and centred coordinates scaled by height
vec2 fx_uv() { return vec2(gl_FragCoord.x / u_res.x, 1.0 - gl_FragCoord.y / u_res.y); }
vec2 fx_p() { return (gl_FragCoord.xy - 0.5 * u_res) / u_res.y; }
// soft calm area: 1 at 'at' (uv, y down), 0 beyond radius r (in height units)
float fx_calm(vec2 uv, vec2 at, float r) {
  vec2 d = (uv - at) * vec2(u_res.x / u_res.y, 1.0);
  return 1.0 - smoothstep(r * 0.35, r, length(d));
}
`
  );
  function glslType(v) {
    if (typeof v === "number" || typeof v === "boolean") return "float";
    const n = v && v.length;
    if (n >= 1 && n <= 4) return ["float", "vec2", "vec3", "vec4"][n - 1];
    throw new Error("fx: uniform values must be numbers or arrays of 2 to 4 numbers");
  }
  var VERT2 = "#version 300 es\nin vec2 a_pos;\nvoid main() { gl_Position = vec4(a_pos, 0.0, 1.0); }";
  var VERT1 = "attribute vec2 a_pos;\nvoid main() { gl_Position = vec4(a_pos, 0.0, 1.0); }";
  var BASE_UNIFORMS = ["u_time", "u_res", "u_seed", "u_dpr", "u_mouse", "u_c0", "u_c1", "u_c2", "u_c3", "u_c4", "u_c5"];
  var PALETTE_KEYS = ["bg", "surface", "ink", "muted", "accent", "accentInk"];
  function head(gl2, paramKeys, custom) {
    let s2 = gl2 ? "#version 300 es\n" : "";
    s2 += "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
    s2 += "uniform float u_time;\nuniform vec2 u_res;\nuniform float u_seed;\nuniform float u_dpr;\nuniform vec3 u_mouse;\n";
    s2 += "uniform vec3 u_c0, u_c1, u_c2, u_c3, u_c4, u_c5;\n";
    for (const k of paramKeys) s2 += `uniform float u_${k};
`;
    for (const [k, v] of Object.entries(custom)) s2 += `uniform ${glslType(v)} ${k};
`;
    return s2;
  }
  function compile(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`fx: ${label} shader did not compile
${log}`);
    }
    return sh;
  }
  var webglProbe = null;
  function HAS_WEBGL() {
    if (webglProbe == null) {
      webglProbe = false;
      try {
        const g = window.WebGLRenderingContext && (document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl"));
        if (g) {
          webglProbe = true;
          g.getExtension("WEBGL_lose_context")?.loseContext();
        }
      } catch (_) {
      }
    }
    return webglProbe;
  }
  var tpHeld = () => typeof window !== "undefined" && window.__tpGl || 0;
  var tpMax = () => typeof window !== "undefined" && window.__tpGlMax || 4;
  var tpAdd = (n) => {
    if (typeof window !== "undefined") window.__tpGl = Math.max(0, tpHeld() + n);
  };
  var LiveSet = class extends Set {
    add(x) {
      if (!this.has(x)) tpAdd(1);
      return super.add(x);
    }
    delete(x) {
      const r = super.delete(x);
      if (r) tpAdd(-1);
      return r;
    }
    clear() {
      tpAdd(-this.size);
      super.clear();
    }
  };
  var liveGL = new LiveSet();
  var glCap = () => Math.min(config.maxLive, tpMax() - Math.max(0, tpHeld() - liveGL.size));
  function enforceBudget(self, room = 0) {
    if (liveGL.size + room <= glCap()) return;
    const idle = [...liveGL].filter((i) => i !== self && !i.visible).sort((a, b) => a.seen - b.seen);
    for (const i of idle) {
      if (liveGL.size + room <= glCap()) break;
      i.release();
    }
  }
  function glBudget(holder) {
    enforceBudget(holder, 1);
    liveGL.add(holder);
    return () => liveGL.delete(holder);
  }
  function prepareHost(el, palette) {
    const cs = getComputedStyle(el);
    if (cs.position === "static") el.style.position = "relative";
    if (cs.isolation !== "isolate") el.style.isolation = "isolate";
    const bg = cs.backgroundColor;
    if (el.dataset.fxOwnBg || !bg || bg === "transparent" || /rgba\(.*,\s*0\)$/.test(bg)) {
      el.style.backgroundColor = palette.bg;
      el.dataset.fxOwnBg = "1";
      return true;
    }
    return false;
  }
  function shader(el, spec) {
    if (!HAS_DOM) throw new Error("fx.shader needs a browser");
    const schema = spec.schema || {};
    const paramKeys = Object.keys(schema);
    let params9 = resolveParams(schema, spec.params);
    let palette = normalizePalette(spec.palette);
    const seed = hashSeed(spec.seed ?? 1);
    const crisp = !!spec.crisp;
    const maxDpr = spec.maxDpr ?? config.maxDpr;
    let canvas = null, gl = null, gl2 = false, prog = null, buf = null, locs = {}, lost = false, released = true;
    let width = 0, height = 0, dpr = 1, scale = 1, dirty = true, shown = false, fallbackOn = false;
    let custom = {};
    const mouse = [0, 0, 0], mouseTarget = [0, 0, 0];
    const perf = { n: 0, sum: 0, warm: 0 };
    const ownBg = prepareHost(el, palette);
    const ctx = () => ({ params: params9, palette, seed, rng: rng(seed), dpr: dpr * (crisp ? 1 : scale), width, height, kind: paletteKind(palette), color });
    const computeCustom = () => {
      custom = spec.uniforms ? spec.uniforms(ctx()) || {} : {};
      dirty = true;
    };
    computeCustom();
    const customKeys = Object.keys(custom);
    function useFallback(reason) {
      fallbackOn = true;
      const css = spec.fallback ? spec.fallback(ctx()) : fallbackCSS(palette);
      el.style.background = css;
      el.dataset.fxFallback = reason;
      lc.sync();
    }
    function teardown() {
      liveGL.delete(inst);
      if (gl && !gl.isContextLost()) {
        try {
          if (prog) gl.deleteProgram(prog);
          if (buf) gl.deleteBuffer(buf);
          gl.getExtension("WEBGL_lose_context")?.loseContext();
        } catch (_) {
        }
      }
      if (canvas) canvas.remove();
      canvas = gl = prog = buf = null;
      locs = {};
      shown = false;
    }
    function init() {
      if (fallbackOn) return;
      if (config.forceFallback) return useFallback("forced");
      enforceBudget(inst, 1);
      if (liveGL.size + 1 > glCap()) return useFallback("gl-budget");
      canvas = document.createElement("canvas");
      canvas.className = "fx-canvas";
      canvas.setAttribute("aria-hidden", "true");
      Object.assign(canvas.style, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        display: "block",
        zIndex: "-1",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity .5s ease",
        borderRadius: "inherit",
        imageRendering: crisp ? "pixelated" : "auto"
      });
      const attrs = { alpha: !!spec.alpha, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "default" };
      gl = config.forceWebGL1 ? null : canvas.getContext("webgl2", attrs);
      gl2 = !!gl;
      if (!gl) gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs);
      if (!gl) {
        canvas = null;
        return useFallback("no-webgl");
      }
      try {
        const fs = head(gl2, paramKeys, custom) + GLSL_LIB + "\n#line 1\n" + spec.frag;
        const v = compile(gl, gl.VERTEX_SHADER, gl2 ? VERT2 : VERT1, "vertex");
        const f = compile(gl, gl.FRAGMENT_SHADER, fs, "fragment");
        prog = gl.createProgram();
        gl.attachShader(prog, v);
        gl.attachShader(prog, f);
        gl.bindAttribLocation(prog, 0, "a_pos");
        gl.linkProgram(prog);
        gl.deleteShader(v);
        gl.deleteShader(f);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("fx: link failed\n" + gl.getProgramInfoLog(prog));
      } catch (err) {
        console.error(err.message);
        teardown();
        return useFallback("shader-error");
      }
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      for (const n of [...BASE_UNIFORMS, ...paramKeys.map((k) => "u_" + k), ...customKeys]) locs[n] = gl.getUniformLocation(prog, n);
      const mine = canvas;
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        if (canvas !== mine) return;
        lost = true;
        setTimeout(() => {
          if (canvas !== mine) return;
          teardown();
          released = true;
          lost = false;
          if (lc.visible) {
            init();
            fit(true);
          }
        }, 60);
      });
      el.insertBefore(canvas, el.firstChild);
      lost = false;
      released = false;
      dirty = true;
      liveGL.add(inst);
      enforceBudget(inst);
    }
    function setU(name, v) {
      const l = locs[name];
      if (!l) return;
      if (typeof v === "number" || typeof v === "boolean") gl.uniform1f(l, +v);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
    }
    function draw(t, dt) {
      if (fallbackOn) return;
      if (released) {
        if (!lc.visible) return;
        init();
        fit(false);
      }
      if (!gl || lost || !prog) return;
      inst.seen = performance.now();
      if (spec.pointer && dt > 0) {
        const k = 1 - Math.exp(-dt * 7);
        for (let i = 0; i < 3; i++) mouse[i] += (mouseTarget[i] - mouse[i]) * k;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      if (dirty) {
        PALETTE_KEYS.forEach((k, i) => setU("u_c" + i, color.vec3(palette[k])));
        for (const k of paramKeys) setU("u_" + k, params9[k]);
        for (const k of customKeys) if (custom[k] != null) setU(k, custom[k]);
        setU("u_seed", seed);
        dirty = false;
      }
      setU("u_time", t);
      setU("u_res", [canvas.width, canvas.height]);
      setU("u_dpr", dpr * (crisp ? 1 : scale));
      setU("u_mouse", [mouse[0] * canvas.width, (1 - mouse[1]) * canvas.height, mouse[2]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown) {
        shown = true;
        canvas.style.opacity = "1";
      }
      if (config.adaptive && !crisp && dt > 0 && lc.running) adapt(dt);
    }
    function adapt(dt) {
      if (perf.warm < 60) {
        perf.warm++;
        return;
      }
      perf.n++;
      perf.sum += dt;
      if (perf.n < 90) return;
      const avg = perf.sum / perf.n;
      perf.n = perf.sum = 0;
      const slow = Math.max(1 / 42, 1.4 / Math.min(60, Math.max(1, spec.fps ?? 60)));
      if (avg > slow && scale > 0.55) {
        scale = Math.max(0.5, scale * 0.82);
        fit(false);
      }
    }
    function fit(redraw) {
      if (fallbackOn) {
        const fw = el.clientWidth, fh = el.clientHeight;
        if (fw !== width || fh !== height) {
          width = fw;
          height = fh;
          useFallback(el.dataset.fxFallback || "fallback");
        }
        return;
      }
      if (!canvas) return;
      const w = el.clientWidth, h2 = el.clientHeight;
      width = w;
      height = h2;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const s2 = crisp ? 1 : scale;
      const W = Math.max(1, Math.round(w * dpr * s2)), H = Math.max(1, Math.round(h2 * dpr * s2));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
        if (spec.uniforms) computeCustom();
        dirty = true;
      }
      if (redraw !== false) lc.redraw();
    }
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      mouseTarget[0] = clamp((e.clientX - r.left) / r.width, 0, 1);
      mouseTarget[1] = clamp((e.clientY - r.top) / r.height, 0, 1);
      mouseTarget[2] = 1;
      if (mouse[2] === 0) {
        mouse[0] = mouseTarget[0];
        mouse[1] = mouseTarget[1];
      }
    };
    const onLeave = () => {
      mouseTarget[2] = 0;
    };
    const inst = {
      seen: 0,
      get visible() {
        return lc.visible;
      },
      release() {
        if (canvas && !released) {
          teardown();
          released = true;
        }
      }
    };
    const lc = lifecycle(el, {
      draw,
      still: spec.still ?? 3,
      fps: spec.fps ?? 60,
      idle: () => fallbackOn,
      onShow() {
        inst.seen = performance.now();
        if (released && !fallbackOn) {
          init();
          fit(false);
        }
      }
    });
    if (config.forceFallback || !HAS_WEBGL()) init();
    const ro = new ResizeObserver(() => fit(true));
    ro.observe(el);
    fit(false);
    if (spec.pointer) {
      el.addEventListener("pointermove", onMove, { passive: true });
      el.addEventListener("pointerleave", onLeave, { passive: true });
    }
    return {
      pause: () => lc.pause(),
      resume: () => lc.resume(),
      redraw: () => lc.redraw(),
      set(next) {
        params9 = resolveParams(schema, { ...params9, ...next });
        computeCustom();
        if (fallbackOn) useFallback(el.dataset.fxFallback || "fallback");
        lc.redraw();
        return params9;
      },
      setPalette(p) {
        palette = normalizePalette(p);
        if (ownBg) el.style.backgroundColor = palette.bg;
        computeCustom();
        if (fallbackOn) useFallback(el.dataset.fxFallback || "fallback");
        lc.redraw();
      },
      destroy() {
        lc.destroy();
        ro.disconnect();
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
        teardown();
        if (fallbackOn) {
          el.style.background = "";
          delete el.dataset.fxFallback;
        }
        if (ownBg) el.style.backgroundColor = palette.bg;
      },
      get canvas() {
        return canvas;
      },
      get info() {
        return { webgl: gl ? gl2 ? 2 : 1 : 0, fallback: fallbackOn ? el.dataset.fxFallback : null, scale, dpr, size: canvas ? [canvas.width, canvas.height] : null, running: lc.running };
      }
    };
  }
  var registry = /* @__PURE__ */ new Map();
  var loading = /* @__PURE__ */ new Map();
  function register(effect) {
    if (!effect || !effect.id || typeof effect.mount !== "function") throw new Error("fx: an effect needs id and mount()");
    registry.set(effect.id, effect);
    return effect;
  }
  function load(id) {
    if (registry.has(id)) return Promise.resolve(registry.get(id));
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return Promise.reject(new Error(`fx: bad effect id "${id}"`));
    if (!loading.has(id)) {
      const base = config.base || new URL("./", "file:///taste-kit/assets/x/").href;
      loading.set(id, import(new URL(`${id}/effect.js`, base).href).then((m) => register(m.default)));
    }
    return loading.get(id);
  }
  async function mount(el, effect, { palette, params: params9, seed } = {}) {
    const e = typeof effect === "string" ? await load(effect) : effect;
    if (el.__fx) el.__fx.destroy();
    const pal = normalizePalette(palette || readPalette(el));
    const s2 = seed == null || seed === "" ? Math.floor(Math.random() * 1e4) : seed;
    const p = resolveParams(e.params, compose(e, params9, s2));
    const c = e.mount(el, { palette: pal, params: p, seed: s2 });
    const api2 = {
      id: e.id,
      effect: e,
      el,
      seed: s2,
      params: p,
      palette: pal,
      pause: () => c.pause(),
      resume: () => c.resume(),
      destroy() {
        c.destroy();
        if (el.__fx === api2) delete el.__fx;
        el.removeAttribute("data-fx-mounted");
      },
      set(next) {
        if (c.set) {
          api2.params = c.set(resolveParams(e.params, { ...api2.params, ...next })) || resolveParams(e.params, { ...api2.params, ...next });
          return api2;
        }
        return mount(el, e, { palette: api2.palette, params: { ...api2.params, ...next }, seed: s2 });
      },
      setPalette(next) {
        const np = normalizePalette({ ...api2.palette, ...next });
        if (c.setPalette) {
          c.setPalette(np);
          api2.palette = np;
          return api2;
        }
        return mount(el, e, { palette: np, params: api2.params, seed: s2 });
      },
      get info() {
        return c.info || null;
      }
    };
    el.__fx = api2;
    el.setAttribute("data-fx-mounted", e.id);
    return api2;
  }
  function parseJSON(s2) {
    if (!s2) return null;
    try {
      return JSON.parse(s2);
    } catch (_) {
      console.warn("fx: bad JSON in data attribute", s2);
      return null;
    }
  }
  async function mountAll(root, palette) {
    if (!HAS_DOM) return [];
    root = root || document;
    const els = [...root.querySelectorAll("[data-fx]")];
    if (root.matches && root.matches("[data-fx]")) els.unshift(root);
    return Promise.all(els.filter((el) => !el.__fx).map((el) => {
      let pal = palette ? normalizePalette(palette) : readPalette(el);
      const over = parseJSON(el.dataset.fxPalette);
      if (over) pal = normalizePalette({ ...pal, ...over });
      return mount(el, el.dataset.fx, { palette: pal, params: parseJSON(el.dataset.fxParams), seed: el.dataset.fxSeed }).catch((err) => {
        console.warn(`fx: ${el.dataset.fx}:`, err);
        return null;
      });
    }));
  }
  function unmountAll(root) {
    if (!HAS_DOM) return;
    for (const el of (root || document).querySelectorAll("[data-fx-mounted]")) el.__fx?.destroy();
  }
  var get = (el) => el.__fx || null;
  if (HAS_DOM && document.querySelector("script[data-fx-auto]")) {
    const go = () => mountAll(document);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
    else go();
  }
  var fx = {
    VERSION,
    config,
    color,
    normalizePalette,
    paletteKind,
    readPalette,
    hashSeed,
    rng,
    resolveParams,
    compose,
    grainCSS,
    fallbackCSS,
    lifecycle,
    setClock,
    GLSL_LIB,
    shader,
    glBudget,
    register,
    load,
    mount,
    mountAll,
    unmountAll,
    get
  };
  var fx_default = fx;

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/contour-lines/effect.js
  var params = {
    levels: { default: 24, min: 6, max: 60, step: 1 },
    // contour levels over the terrain's height
    scale: { default: 1.6, min: 0.4, max: 5, step: 0.05 },
    // size of the hills (higher: smaller)
    lineWidth: { default: 1, min: 0.5, max: 3, step: 0.1 },
    // line width in CSS px
    indexEvery: { default: 5, min: 0, max: 10, step: 1 },
    // every n-th line heavier, 0 for none
    opacity: { default: 0.35, min: 0.05, max: 1, step: 0.01 },
    // ink strength of the lines
    speed: { default: 0.02, min: 0, max: 0.2, step: 5e-3 },
    // breathing of the terrain
    octaves: { default: 3, min: 1, max: 4, step: 1 },
    // detail of the terrain
    tint: { default: 0.6, min: 0, max: 1, step: 0.01 },
    // elevation tints and accent index lines
    shade: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // hillshade of the ground (1 is about 0.05 lightness)
    edge: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // fade of the lines toward the edges
    calm: { default: 0.75, min: 0, max: 1, step: 0.01 },
    // fade the lines where text sits
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.7, min: 0, max: 1, step: 0.01 }
  };
  var frag = (
    /* glsl */
    `
float ct_height(vec2 p, float t) {
  // very slow breathing: the field bends a little in place instead of sliding away
  vec2 w = vec2(fx_noise(p * 0.42 + vec2(t, 3.7)), fx_noise(p * 0.42 + vec2(-2.9, 1.3 - t * 0.83)));
  p += w * 0.38;
  float s = 0.0, a = 1.0, nrm = 0.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) > u_octaves - 0.5) break;
    s += a * fx_noise(p);
    nrm += a;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(5.3, 1.9);
    a *= 0.42;
  }
  return s / sqrt(nrm);
}
float ct_field(vec2 fc, float t) {
  vec2 p = (fc - 0.5 * u_res) / u_res.y * u_scale * 0.62 + u_off;
  return ct_height(p, t) * u_levels;
}

void main() {
  vec2 uv = fx_uv();
  float t = u_time * u_speed * 1.6;
  float f = ct_field(gl_FragCoord.xy, t);
#if __VERSION__ >= 300
  vec2 g = vec2(dFdx(f), dFdy(f));
#else
  vec2 g = vec2(ct_field(gl_FragCoord.xy + vec2(1.0, 0.0), t) - f, ct_field(gl_FragCoord.xy + vec2(0.0, 1.0), t) - f);
#endif
  float gl = max(length(g), 1e-5);

  // distance in device px to the nearest contour, and which contour it is
  float idx = floor(f + 0.5);
  float dpx = abs(f - idx) / gl;
  float every = max(u_indexEvery, 1.0);
  float isIdx = u_indexEvery > 0.5 ? 1.0 - step(0.5, mod(idx, every)) : 0.0;

  float w = u_lineWidth * u_dpr * mix(1.0, 1.85, isIdx);
  float cov = clamp(max(w, 1.0) * 0.5 + 0.5 - dpx, 0.0, 1.0) * min(w, 1.0);
  // where lines crowd closer than a few pixels they fade instead of turning into moire
  float gap = mix(1.0, every, isIdx) / gl;
  cov *= smoothstep(1.5 * u_dpr, 4.0 * u_dpr, gap);

  // tiny closed loops (a summit or pit just crossing a level) read as specks. They sit where the
  // field is nearly flat, so only there: step about 5 CSS px up and down the slope; on a normal slope
  // the field keeps changing at its rate, around a tiny loop it has already turned over
  float g0 = u_res.y / (u_scale * 0.62 * u_levels);
  if (cov > 0.0 && 1.0 / gl > 2.5 * g0) {
    vec2 n = g / gl;
    float s = 5.0 * u_dpr;
    float up = ct_field(gl_FragCoord.xy + n * s, t) - f;
    float dn = f - ct_field(gl_FragCoord.xy - n * s, t);
    cov *= smoothstep(0.15, 0.55, min(up, dn) / (gl * s));
  }

  float a = cov * u_opacity * mix(1.0, 1.45, isIdx);

  // fade toward the edges and in the calm area
  float asp = u_res.x / u_res.y;
  float e = min(min(uv.x, 1.0 - uv.x) * asp, min(uv.y, 1.0 - uv.y));
  a *= mix(1.0, smoothstep(0.0, 0.3, e), u_edge);
  a *= 1.0 - u_calm * fx_calm(uv, vec2(u_calmX, u_calmY), 0.32 + 0.4 * u_calm);

  // the ground: stepped elevation tints between index lines (high ground lifts toward the accent,
  // low ground deepens a touch toward the ink), then a hillshade lit from the upper left
  float band = floor(f / every + 0.5);
  float el = clamp(band / 3.0, -1.0, 1.0);
  vec3 gnd = el > 0.0 ? mix(u_kGround, u_kHigh, el * u_tint) : mix(u_kGround, u_kLow, -el * u_tint);
  vec2 gn = g / u_dpr;
  float lit = clamp(dot(gn, vec2(0.7, -0.7)) * 9.0, -1.0, 1.0);
  gnd.x += u_shade * 0.05 * lit * u_shadeDir;

  vec3 ink = mix(u_kInk, u_kIdx, isIdx * u_tint);
  vec3 lab = mix(gnd, ink, a);
  fxColor = vec4(fx_dither(fx_rgb(lab)), 1.0);
}
`
  );
  function tones(P2) {
    const { bg, ink, accent } = P2;
    const dark = color.isDark(bg);
    const acc = color.contrast(bg, accent) < 1.35 ? color.mix(bg, ink, 0.7) : accent;
    return {
      ground: bg,
      ink,
      // index lines: halfway to the accent, so they still read as ink
      idx: color.mix(ink, acc, 0.6),
      high: color.mix(bg, acc, dark ? 0.16 : 0.13),
      low: color.mix(bg, ink, dark ? 0.05 : 0.045)
    };
  }
  function uniforms({ palette, seed }) {
    const k = tones(palette);
    const off = [seed * 0.0173 % 37 + 3.1, seed * 0.0291 % 41 - 7.7];
    return {
      u_kGround: color.labVec(k.ground),
      u_kInk: color.labVec(k.ink),
      u_kIdx: color.labVec(k.idx),
      u_kHigh: color.labVec(k.high),
      u_kLow: color.labVec(k.low),
      // lighter relief on dark grounds goes up, on light grounds it goes down a little less
      u_shadeDir: color.isDark(palette.bg) ? 0.8 : 1,
      u_off: off
    };
  }
  function fallback({ palette: P2, params: prm, seed }) {
    const k = tones(P2);
    const r = rng(`contour-fb:${seed}`);
    const W = 1e3, H = 625;
    const cx = W * (0.55 + r() * 0.25), cy = H * (0.25 + r() * 0.3);
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    const line = color.mix(P2.bg, P2.ink, Math.min(0.9, prm.opacity * 0.9));
    const idx = color.mix(P2.bg, k.idx, Math.min(1, prm.opacity * 1.3));
    const paths = [];
    for (let n = 0; n < 16; n++) {
      const R = 26 + n * 44 + n * n * 1.6;
      const pts = [];
      for (let i = 0; i < 28; i++) {
        const a = i / 28 * Math.PI * 2;
        const q = 1 + 0.2 * Math.sin(2 * a + ph[0] + n * 0.11) + 0.09 * Math.sin(3 * a + ph[1] - n * 0.17) + 0.05 * Math.sin(5 * a + ph[2] + n * 0.3);
        pts.push([cx + Math.cos(a) * R * q * 1.25, cy + Math.sin(a) * R * q]);
      }
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
      }
      const heavy = prm.indexEvery > 0 && (n + 1) % prm.indexEvery === 0;
      paths.push(`<path d='${d}' stroke='${heavy ? idx : line}' stroke-width='${heavy ? 1.7 : 1}' vector-effect='non-scaling-stroke'/>`);
    }
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='xMidYMid slice'><g fill='none'>${paths.join("")}</g></svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}")`;
    return `${url} center / cover no-repeat, radial-gradient(60% 70% at ${(cx / W * 100).toFixed(0)}% ${(cy / H * 100).toFixed(0)}%, ${k.high}, ${P2.bg} 70%), ${P2.bg}`;
  }
  var effect_default = {
    id: "contour-lines",
    name: "Topographic contours",
    family: "pattern",
    params,
    mount(el, { palette, params: given, seed }) {
      return shader(el, { frag, schema: params, params: given, palette, seed, uniforms, still: 5, fallback });
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/bayer-dither/effect.js
  var params2 = {
    speed: { default: 0.4, min: 0, max: 2, step: 0.01 },
    // drift speed
    pixel: { default: 2, min: 1, max: 8, step: 1 },
    // dither pixel size in CSS px
    tones: { default: 3, min: 2, max: 3, step: 1 },
    // colours used: bg, (mid), top
    intensity: { default: 0.9, min: 0, max: 1.5, step: 0.01 },
    // overall strength of the light
    spread: { default: 0.6, min: 0.1, max: 1, step: 0.01 },
    // size of the light
    ramp: { default: 0.15, min: 0, max: 1, step: 0.01 },
    // share of a straight ramp from the calm side
    detail: { default: 0.4, min: 0, max: 1, step: 0.01 },
    // slow organic bending of the light
    scale: { default: 0.4, min: 0, max: 1, step: 0.01 },
    // size of that bending
    ink: { default: 0, min: 0, max: 1, step: 1 },
    // 1 uses the ink colour instead of the accent
    calm: { default: 0.55, min: 0, max: 1, step: 0.01 },
    // empty area where text sits
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.7, min: 0, max: 1, step: 0.01 }
  };
  var frag2 = (
    /* glsl */
    `
void main() {
  float cell = max(1.0, u_cell);
  vec2 id = floor(gl_FragCoord.xy / cell);
  vec2 cpx = (id + 0.5) * cell;                          // centre of this dither pixel
  vec2 uv = vec2(cpx.x / u_res.x, 1.0 - cpx.y / u_res.y);
  vec2 p = (cpx - 0.5 * u_res) / u_res.y;
  float t = u_time * u_speed * 0.05 + u_seed * 0.13;

  // slow, low-frequency bend of space: organic edges, while the dither bands stay clean
  float fq = 0.6 + 1.6 * u_scale;
  vec2 w = vec2(fx_noise(p * fq + vec2(t, 1.7)), fx_noise(p * fq + vec2(4.3, -0.8 * t)));
  vec2 q = p + w * 0.24 * u_detail;

  // the light: a large elliptical glow that drifts and breathes a little
  vec2 lp = u_light.xy + 0.05 * vec2(sin(t * 1.3), cos(t * 0.9 + 1.7));
  vec2 d = q - lp;
  d = vec2(d.x * u_rot.x + d.y * u_rot.y, -d.x * u_rot.y + d.y * u_rot.x);
  d.y /= u_light.w;
  float rad = u_light.z * (0.3 + 0.9 * u_spread) * (1.0 + 0.05 * sin(t * 2.3));
  float r = length(d) / rad;
  float glow = exp(-r * r * 1.9);

  // a straight ramp that rises from the calm side toward the light
  vec2 dir = normalize(u_light.xy - u_calmP + 1e-4);
  float ramp = clamp(dot(q - u_calmP, dir) / (length(u_light.xy - u_calmP) + 0.35), 0.0, 1.0);

  float f = mix(glow, ramp * ramp, u_ramp);
  // a faint, broad variation in strength (not speckle)
  f *= 1.0 + 0.3 * u_detail * fx_noise(q * 1.3 - vec2(0.5 * t, 2.1));

  // keep the text area empty
  f *= 1.0 - clamp(u_calm * 1.6, 0.0, 1.0) * fx_calm(uv, vec2(u_calmX, u_calmY), 0.4 + 0.5 * u_calm);
  // a small solid core at full intensity; faint tails fall to the plain background
  f = clamp((f * u_intensity * 1.12 - 0.035) / 0.965, 0.0, 1.0);

  // ordered dither into the tones
  float levels = u_tones - 1.0;
  float v = f * levels;
  float i = floor(v);
  float idx = min(i + step(fx_bayer(id) + 0.5 / 64.0, v - i), levels);
  vec3 col = u_t0;
  if (levels < 1.5) { if (idx > 0.5) col = u_t2; }
  else if (idx > 1.5) col = u_t2;
  else if (idx > 0.5) col = u_t1;
  fxColor = vec4(col, 1.0);
}
`
  );
  function tones2(P2, prm) {
    const { bg, ink, accent } = P2;
    const clash = paletteKind(P2) === "colour" && color.hueDistance(bg, accent) > 90;
    const top = prm.ink >= 0.5 ? ink : clash ? color.mix(ink, accent, 0.22) : accent;
    const neutral = color.chroma(bg) < 0.035;
    const fits = neutral || color.chroma(top) < 0.035 || color.hueDistance(bg, top) < 55;
    const mid = fits ? color.mix(bg, top, 0.42) : color.withLightness(bg, (color.lab(bg)[0] * 3 + color.lab(top)[0] * 2) / 5);
    return [bg, mid, top];
  }
  function uniforms2({ palette, params: params9, rng: rng2, dpr, width, height }) {
    const r = rng2;
    const [t0, t1, t2] = tones2(palette, params9);
    const asp = width && height ? width / height : 1.6;
    const cx = (params9.calmX - 0.5) * asp, cy = 0.5 - params9.calmY;
    let ang = Math.hypot(cx, cy) < 0.06 ? r() * Math.PI * 2 : Math.atan2(-cy, -cx);
    ang += (r() - 0.5) * 0.6;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const edge = Math.min(Math.abs(dx) > 1e-3 ? asp / 2 / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-3 ? 0.5 / Math.abs(dy) : 1e9);
    const k = 0.62 + 0.36 * r();
    const rot = r() * Math.PI;
    return {
      u_t0: color.vec3(t0),
      u_t1: color.vec3(t1),
      u_t2: color.vec3(t2),
      u_cell: Math.max(1, Math.round(params9.pixel * dpr)),
      // x, y, radius, roundness (1 a circle, lower an ellipse)
      u_light: [dx * edge * k, dy * edge * k, 0.72 + 0.28 * r(), 0.7 + 0.3 * r()],
      u_rot: [Math.cos(rot), Math.sin(rot)],
      u_calmP: [cx, cy]
    };
  }
  var effect_default2 = {
    id: "bayer-dither",
    name: "Bayer dither",
    family: "dither",
    params: params2,
    mount(el, { palette, params: given, seed }) {
      return shader(el, {
        frag: frag2,
        schema: params2,
        params: given,
        palette,
        seed,
        uniforms: uniforms2,
        crisp: true,
        maxDpr: 3,
        fps: 30,
        still: 2,
        fallback: ({ palette: P2, params: prm }) => {
          const [t0, t1] = tones2(P2, prm);
          return `${grainCSS(0.06, 1.4)}, radial-gradient(70% 90% at ${(1 - prm.calmX) * 100}% ${(1 - prm.calmY) * 100}%, ${t1}, transparent 70%), ${t0}`;
        }
      });
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/dot-terrain/effect.js
  var params3 = {
    spacing: { default: 14, min: 8, max: 40, step: 1 },
    // point spacing at the bottom edge, CSS px
    dot: { default: 3, min: 1, max: 6, step: 0.1 },
    // point size at the bottom edge, CSS px
    amplitude: { default: 0.17, min: 0, max: 0.25, step: 0.01 },
    // wave height
    waveScale: { default: 0.8, min: 0.2, max: 3, step: 0.05 },
    // wave size (higher: shorter waves)
    speed: { default: 0.08, min: 0, max: 0.5, step: 5e-3 },
    // wave speed
    opacity: { default: 0.85, min: 0.1, max: 1, step: 0.01 },
    // ink strength of the points
    shade: { default: 0.75, min: 0, max: 1, step: 0.01 },
    // how much the light shapes the land
    crest: { default: 0.85, min: 0, max: 1, step: 0.01 },
    // accent colour on the wave crests
    horizon: { default: 0.24, min: 0.12, max: 0.6, step: 0.01 },
    // horizon height, 0 top .. 1 bottom
    fog: { default: 0.4, min: 0, max: 1, step: 0.01 },
    // how fast far points fade
    haze: { default: 0.35, min: 0, max: 1, step: 0.01 },
    // soft light over the horizon
    calm: { default: 0.9, min: 0, max: 1, step: 0.01 },
    // fade the points where text sits (below 0.8 dots stay under the words)
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.7, min: 0, max: 1, step: 0.01 }
  };
  var frag3 = (
    /* glsl */
    `
float dt_wave(vec2 w, float t) {
  float h = fx_noise(w + vec2(0.23 * t, -t) + u_off) * 1.3;
  h += 0.38 * sin(dot(w, u_dir) * 2.1 + t * 1.7);
  return h; // about -1.3..1.3
}
// waves calm down with distance, which also keeps the ray solve stable near the horizon
float dt_att(float z, float z0) { return 1.0 / (1.0 + 0.6 * max(z / z0 - 1.0, 0.0)); }

void main() {
  vec2 uv = fx_uv();
  float H = u_res.y;
  float hy = u_horizon * H;
  float sp = u_spacing * u_dpr;
  float F = 0.62 * H;                   // focal length, px (a wide lens, so rows crowd late)
  float z0 = F / sp;                    // depth of the row at the bottom edge (grid units)
  float camH = (H - hy) * 1.02 / sp;    // camera height (grid units), bottom row just below the frame
  float A = u_amplitude * (0.42 * camH + 16.5);  // wave height (grid units)
  float k = u_waveScale / 13.0;
  float t = u_time * u_speed * 1.5;

  float sx = gl_FragCoord.x - 0.5 * u_res.x;
  float sy = (H - gl_FragCoord.y) - hy; // px below the horizon

  // ground with a soft, wide lift over the horizon (wide enough never to read as a band)
  vec3 col = u_kGround;
  float hz = exp(-abs(sy) / ((sy < 0.0 ? 0.16 : 0.07) * H));
  col = mix(col, u_kHaze, hz * hz * u_haze);

  float calmM = 1.0 - u_calm * fx_calm(uv, vec2(u_calmX, u_calmY), 0.3 + 0.4 * u_calm);
  if (sy > 0.5) {
    // where this pixel's ray meets the waved ground
    float z = F * camH / sy;
    for (int i = 0; i < 3; i++) {
      float x = sx * z / F;
      float h = A * dt_att(z, z0) * dt_wave(vec2(x, z) * k, t);
      z = max(F * (camH - h) / sy, 1.0);
    }
    float xw = sx * z / F;
    // the slope there, lit from the front left: 0 in shadow .. 1 fully lit
    float att = A * dt_att(z, z0);
    float h0 = dt_wave(vec2(xw, z) * k, t);
    float hx = dt_wave(vec2(xw + 0.7, z) * k, t);
    float hz2 = dt_wave(vec2(xw, z + 0.7) * k, t);
    vec3 nrm = normalize(vec3(-(hx - h0) * att / 0.7, 1.0, -(hz2 - h0) * att / 0.7));
    float lit = clamp(dot(nrm, vec3(-0.46, 0.5, -0.73)) * 1.5 - 0.05, 0.0, 1.0);
    // dark grounds: points are light, so the lit side carries them; light grounds: the shaded side
    float tone = mix(1.0 - lit, lit, u_dark);
    float sizeK = mix(1.0, mix(0.62, 1.3, tone), u_shade);

    // the nearest points of three rows; each point is jittered off the grid by its own hash
    float j0 = floor(z + 0.5);
    float cov = 0.0;
    for (int m = -1; m <= 1; m++) {
      float zr = max(j0 + float(m), 1.0);
      float xr = sx * zr / F;
      float hr = A * dt_att(zr, z0) * dt_wave(vec2(xr, zr) * k, t);
      float r = max(0.5 * u_dot * u_dpr * z0 / zr * sizeK, 0.42 * u_dpr);
      float rr = max(r, 0.6);
      float ib = floor(xr);
      for (int n = 0; n < 2; n++) {
        float i = ib + float(n);
        vec2 jit = fx_hash2(vec2(i, zr) + 71.0) - 0.5;
        float xi = i + jit.x * 0.62, zi = max(zr + jit.y * 0.5, 0.6);
        vec2 dp = vec2(F * xi / zi, F * (camH - hr) / zi);
        float d = length(vec2(sx, sy) - dp);
        cov = max(cov, clamp(rr + 0.5 - d, 0.0, 1.0) * (r * r) / (rr * rr));
      }
    }
    // rows or columns closer than a few pixels: the points turn into a fine stipple of their average
    // tone (half dithered single pixels, half flat), so the land stays grainy up to the haze
    float gapY = F * camH / (z * z);
    float gapX = F / z;
    float r = 0.5 * u_dot * u_dpr * z0 / z * sizeK;
    float avg = min(1.0, 3.14159 * r * r / (gapX * gapY) * 1.7);
    float stip = step(fx_hash(gl_FragCoord.xy + 13.0), avg * 1.6);
    // (less stipple on dark grounds, where single bright pixels read as static)
    cov = mix(cov, mix(avg, stip * 0.8, mix(0.6, 0.3, u_dark)), smoothstep(2.6 * u_dpr, 1.0 * u_dpr, min(gapX, gapY)));
    // fog: near points full, far points fade into the ground
    float fog = pow(clamp(sy / (H - hy), 0.0, 1.0), 0.3 + 1.05 * u_fog);
    // crests catch the accent
    float cr = smoothstep(0.1, 0.85, h0 / 1.3);
    float a = min(1.0, cov * fog * u_opacity * 1.3 * mix(1.0, mix(0.2, 1.4, tone), u_shade) * (0.85 + 0.4 * cr)) * calmM;
    vec3 dotc = mix(u_kInk, u_kAcc, cr * u_crest * smoothstep(0.05 * H, 0.2 * H, sy));
    col = mix(col, dotc, a);
  }
  fxColor = vec4(fx_dither(fx_rgb(col)), 1.0);
}
`
  );
  function tones3(P2) {
    const { bg, ink, accent } = P2;
    const kind = paletteKind(P2);
    const dark = color.lab(ink)[0] > color.lab(bg)[0];
    let acc = accent;
    if (kind === "colour" && color.hueDistance(bg, accent) > 55 && color.contrast(bg, accent) < 2 || color.contrast(bg, accent) < 1.35) acc = color.mix(bg, ink, 0.85);
    return {
      dark,
      ground: bg,
      ink,
      acc,
      // a gentle lift over the horizon: a little lighter on light grounds, a little toward the ink otherwise
      haze: dark || kind === "colour" ? color.mix(bg, color.mix(ink, acc, 0.4), 0.1) : color.mix(bg, "#ffffff", 0.35)
    };
  }
  function uniforms3({ palette, seed }) {
    const k = tones3(palette);
    const a = seed * 2.399 % (Math.PI * 2);
    return {
      u_kGround: color.labVec(k.ground),
      u_kInk: color.labVec(k.ink),
      u_kAcc: color.labVec(k.acc),
      u_kHaze: color.labVec(k.haze),
      u_dark: k.dark ? 1 : 0,
      u_dir: [Math.cos(a) * 0.4, Math.sin(a) * 0.4 + 0.92],
      u_off: [seed * 0.0173 % 31 + 2.3, seed * 0.0291 % 29 - 5.1]
    };
  }
  function fallback2({ palette: P2, params: prm, height }) {
    const k = tones3(P2);
    const Hpx = height || 500, hz = prm.horizon * 100;
    const Hb = Hpx * (1 - prm.horizon);
    const layers = [];
    let d = 1, n = 0, y = 100;
    for (; n < 30; n++) {
      y = hz + (100 - hz) * (0.985 / d);
      const s2 = Math.max(2.5, prm.spacing / d);
      const r = Math.max(0.5, prm.dot / 2 / d);
      const fog = Math.pow(Math.max(0, (y - hz) / (100 - hz)), 0.3 + 1.05 * prm.fog);
      const c = color.mix(k.ground, n < 6 && prm.crest > 0 ? color.mix(k.ink, k.acc, 0.3) : k.ink, Math.min(1, prm.opacity * fog));
      const off = n * 7.3 % s2;
      layers.push(`radial-gradient(circle, ${c} ${r.toFixed(2)}px, ${c}00 ${(r + 0.7).toFixed(2)}px) ${off.toFixed(1)}px ${y.toFixed(2)}% / ${s2.toFixed(2)}px ${s2.toFixed(2)}px repeat-x`);
      d += Math.max(0.05, 0.8 * prm.spacing * d / Hb);
      if (s2 <= 2.6) break;
    }
    const far = color.mix(k.ground, k.ink, Math.min(0.3, prm.opacity * 0.22));
    layers.push(`linear-gradient(to bottom, ${k.ground} 0, ${k.haze} ${hz.toFixed(1)}%, ${far} ${Math.min(99, y).toFixed(1)}%, ${k.ground}00 ${Math.min(100, y + 2).toFixed(1)}%)`);
    layers.push(k.ground);
    return layers.join(", ");
  }
  var effect_default3 = {
    id: "dot-terrain",
    name: "Dot terrain",
    family: "pattern",
    params: params3,
    mount(el, { palette, params: given, seed }) {
      return shader(el, { frag: frag3, schema: params3, params: given, palette, seed, uniforms: uniforms3, still: 4, fallback: fallback2 });
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/grid-pulse/effect.js
  var params4 = {
    cell: { default: 48, min: 16, max: 128, step: 1 },
    // grid cell in CSS px
    lineOpacity: { default: 0.1, min: 0.02, max: 0.3, step: 5e-3 },
    // grid line strength
    pulses: { default: 6, min: 0, max: 12, step: 1 },
    // pulses on a 480x300 panel (more on larger ones, up to 2.5x; never fewer)
    tail: { default: 2.5, min: 0.5, max: 6, step: 0.1 },
    // tail length in cells
    speed: { default: 150, min: 20, max: 400, step: 1 },
    // pulse speed in CSS px a second
    turnChance: { default: 0.25, min: 0, max: 1, step: 0.01 },
    // chance to turn at a node
    mask: { default: 0, min: 0, max: 2, step: 1 },
    // 0 a soft pool away from the calm area, 1 fading down from the top, 2 edges only
    glow: { default: 0.6, min: 0, max: 1, step: 0.01 },
    // soft light around a pulse head
    trace: { default: 0.6, min: 0, max: 1, step: 0.01 },
    // how strongly passed nodes and cells light up
    calm: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // fade the grid where text sits
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.7, min: 0, max: 1, step: 0.01 }
  };
  function prepareHost2(el, palette) {
    const cs = getComputedStyle(el);
    if (cs.position === "static") el.style.position = "relative";
    if (cs.isolation !== "isolate") el.style.isolation = "isolate";
    const bg = cs.backgroundColor;
    if (el.dataset.fxOwnBg || !bg || bg === "transparent" || /rgba\(.*,\s*0\)$/.test(bg)) {
      el.style.backgroundColor = palette.bg;
      el.dataset.fxOwnBg = "1";
      return true;
    }
    return false;
  }
  var rgbArr = (hex) => color.rgb(hex).map((v) => Math.round(v * 255));
  var rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(4)})`;
  var smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  var TRACE_LIFE = 2.4;
  function makeLayer() {
    const c = document.createElement("canvas");
    c.className = "fx-canvas";
    c.setAttribute("aria-hidden", "true");
    Object.assign(c.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      display: "block",
      zIndex: "-1",
      pointerEvents: "none",
      opacity: "0",
      transition: "opacity .5s ease",
      borderRadius: "inherit"
    });
    return c;
  }
  function radialSprite(rgb, a, stops = [[0, 1], [0.25, 0.45], [0.6, 0.1], [1, 0]]) {
    const sp = document.createElement("canvas");
    sp.width = sp.height = 64;
    const s2 = sp.getContext("2d");
    const rg = s2.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [o, k] of stops) rg.addColorStop(o, rgba(rgb, a * k));
    s2.fillStyle = rg;
    s2.fillRect(0, 0, 64, 64);
    return sp;
  }
  var effect_default4 = {
    id: "grid-pulse",
    name: "Grid pulse",
    family: "pattern",
    params: params4,
    mount(el, { palette, params: given, seed }) {
      let P2 = normalizePalette(palette);
      let prm = resolveParams(params4, given);
      const ownBg = prepareHost2(el, P2);
      const rand = rng(seed ?? 1);
      const gridC = makeLayer(), pulseC = makeLayer();
      el.insertBefore(pulseC, el.firstChild);
      el.insertBefore(gridC, pulseC);
      const g = gridC.getContext("2d");
      const ctx = pulseC.getContext("2d");
      let w = 1, h2 = 1, dpr = 1, shown = false, clock = 0;
      let cols = {}, glowS = null, haloS = null;
      function colours() {
        const kind = paletteKind(P2);
        const dark = color.isDark(P2.bg);
        const acc = P2.accent;
        const sig = color.contrast(P2.bg, acc) < 1.6 ? color.mix(P2.bg, P2.ink, 0.8) : acc;
        cols = {
          line: rgbArr(P2.ink),
          acc: rgbArr(sig),
          // the head is a lighter step of the signal colour on dark grounds, the colour itself on light ones
          head: rgbArr(dark ? color.mix(sig, "#ffffff", 0.5) : sig),
          // lit cells: a tint of the signal colour
          cell: rgbArr(sig),
          halo: rgbArr(color.mix(P2.bg, "#ffffff", 0.85)),
          dark,
          kind,
          lineK: dark ? 1.3 : 1
        };
        glowS = radialSprite(cols.acc, dark ? 0.6 : 0.42);
        haloS = dark ? null : radialSprite(rgbArr(color.mix(P2.bg, "#ffffff", 0.9)), 0.95, [[0, 1], [0.35, 0.6], [0.7, 0.15], [1, 0]]);
      }
      function focus() {
        const k = Math.min(1, prm.calm * 2);
        const fx2 = Math.min(0.85, Math.max(0.15, 0.5 + (0.5 - prm.calmX) * 0.95 * k));
        const fy = Math.min(0.85, Math.max(0.15, 0.5 + (0.5 - prm.calmY) * 0.75 * k));
        return [fx2 * w, fy * h2];
      }
      function calmAt(x, y) {
        if (prm.calm <= 0) return 0;
        const r = (0.32 + 0.4 * prm.calm) * h2;
        const d = Math.hypot(x - prm.calmX * w, y - prm.calmY * h2);
        return prm.calm * (1 - smooth(r * 0.35, r, d));
      }
      let F = [0, 0];
      function maskAt(x, y) {
        const edge = Math.min(x, w - x, y, h2 - y);
        if (edge < 2) return 0;
        let m;
        if (prm.mask === 0) {
          const d = Math.hypot((x - F[0]) / (w * 0.95), (y - F[1]) / (h2 * 1.05));
          m = 1 - smooth(0.32, 1.1, d);
          m *= smooth(0, Math.min(w, h2) * 0.1, edge);
        } else if (prm.mask === 1) {
          m = 1 - smooth(0.04, 0.92, y / h2);
          m *= 1 - smooth(0.35, 0.5, Math.abs(x / w - 0.5)) * 0.85;
        } else {
          m = smooth(0, Math.min(w, h2) * 0.18, edge);
        }
        return m * (1 - calmAt(x, y));
      }
      const lineW = () => Math.max(1, Math.round(dpr));
      const snap = (v) => Math.round(v * dpr);
      const gx = (i) => w / 2 + i * prm.cell, gy = (j) => h2 / 2 + j * prm.cell;
      const iMin = () => -Math.floor(w / 2 / prm.cell), iMax = () => Math.floor(w / 2 / prm.cell);
      const jMin = () => -Math.floor(h2 / 2 / prm.cell), jMax = () => Math.floor(h2 / 2 / prm.cell);
      function drawGrid() {
        F = focus();
        const W = gridC.width, H = gridC.height, lw = lineW();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, W, H);
        g.fillStyle = rgba(cols.line, 1);
        for (let i = iMin() - 1; i <= iMax() + 1; i++) g.fillRect(snap(gx(i)) - (lw >> 1), 0, lw, H);
        for (let j = jMin() - 1; j <= jMax() + 1; j++) g.fillRect(0, snap(gy(j)) - (lw >> 1), W, lw);
        const mw = Math.max(8, Math.ceil(w / 8)), mh = Math.max(8, Math.ceil(h2 / 8));
        const mc = document.createElement("canvas");
        mc.width = mw;
        mc.height = mh;
        const mx = mc.getContext("2d");
        const img = mx.createImageData(mw, mh);
        const k = prm.lineOpacity * cols.lineK;
        for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
          const m = maskAt((x + 0.5) / mw * w, (y + 0.5) / mh * h2);
          const o = (y * mw + x) * 4;
          img.data[o] = img.data[o + 1] = img.data[o + 2] = 0;
          img.data[o + 3] = Math.round(Math.min(1, m * k) * 255);
        }
        mx.putImageData(img, 0, 0);
        g.globalCompositeOperation = "destination-in";
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = "high";
        g.drawImage(mc, 0, 0, W, H);
        g.globalCompositeOperation = "source-over";
      }
      const traces = /* @__PURE__ */ new Map();
      function lightUp(a, x0, y0, x1, y1, born) {
        const i = Math.round(x1), j = Math.round(y1);
        traces.set(`n${i},${j}`, { n: 1, i, j, born });
        const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
        const nx = dy * a.hand, ny = -dx * a.hand;
        const ci = dx ? Math.min(Math.round(x0), i) : nx > 0 ? i : i - 1;
        const cj = dy ? Math.min(Math.round(y0), j) : ny > 0 ? j : j - 1;
        traces.set(`c${ci},${cj}`, { n: 0, i: ci, j: cj, born });
      }
      const agents = [];
      function spawn(a) {
        const nodes = [];
        for (let ii = iMin() + 1; ii < iMax(); ii++) for (let jj = jMin() + 1; jj < jMax(); jj++) {
          const m = maskAt(gx(ii), gy(jj));
          if (m > 0.45) nodes.push([ii, jj, m]);
        }
        let i = 0, j = 0;
        for (let k = 0; k < 12 && nodes.length; k++) {
          [i, j] = nodes[Math.floor(rand() * nodes.length)];
          const busy = agents.some((o) => o !== a && o.state !== "wait" && (Math.abs(o.x - i) < 0.5 || Math.abs(o.y - j) < 0.5));
          if (!busy) break;
        }
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        let d = dirs[Math.floor(rand() * 4)];
        if (maskAt(gx(i + d[0] * 3), gy(j + d[1] * 3)) < maskAt(gx(i - d[0] * 3), gy(j - d[1] * 3))) d = [-d[0], -d[1]];
        Object.assign(a, {
          x: i,
          y: j,
          dx: d[0],
          dy: d[1],
          trail: [[i, j]],
          tail: 0,
          nodes: 0,
          hand: rand() < 0.5 ? 1 : -1,
          life: 6 + Math.floor(rand() * 9),
          state: "run",
          wait: 0,
          flash: 0,
          fx: i,
          fy: j
        });
      }
      function step2(a, dt, now) {
        const tailPx = prm.tail * prm.cell;
        if (a.flash > 0) a.flash = Math.max(0, a.flash - dt / 0.9);
        if (a.state === "wait") {
          a.wait -= dt;
          if (a.wait <= 0) spawn(a);
          return;
        }
        const v = prm.speed * dt;
        if (a.state === "fade") {
          a.tail -= v;
          if (a.tail <= 0) {
            a.state = "wait";
            a.wait = 0.1 + rand() * 0.4;
          }
          return;
        }
        a.tail = Math.min(tailPx, a.tail + v);
        let move = v / prm.cell;
        while (move > 1e-6) {
          const pos = a.dx ? a.x : a.y, dir = a.dx || a.dy;
          const next = dir > 0 ? Math.floor(pos + 1e-6) + 1 : Math.ceil(pos - 1e-6) - 1;
          const dn = Math.abs(next - pos);
          if (move < dn) {
            if (a.dx) a.x += dir * move;
            else a.y += dir * move;
            break;
          }
          const [px0, py0] = [a.x, a.y];
          if (a.dx) a.x = next;
          else a.y = next;
          move -= dn;
          a.trail.push([a.x, a.y]);
          if (a.trail.length > 16) a.trail.shift();
          a.nodes++;
          const m = maskAt(gx(a.x), gy(a.y));
          if (m >= 0.3) lightUp(a, a.dx ? a.x - a.dx : px0, a.dy ? a.y - a.dy : py0, a.x, a.y, now - move / Math.max(1e-6, prm.speed / prm.cell));
          if (a.nodes >= a.life || m < 0.3) {
            a.state = "fade";
            a.flash = m < 0.3 ? 0 : 1;
            a.fx = a.x;
            a.fy = a.y;
            break;
          }
          if (rand() < prm.turnChance) {
            const s2 = rand() < 0.5 ? 1 : -1;
            [a.dx, a.dy] = a.dx ? [0, s2] : [s2, 0];
          }
        }
      }
      function count() {
        const n = Math.round(prm.pulses);
        if (n <= 0) return 0;
        return Math.max(n, Math.min(Math.round(n * 2.5), Math.round(n * (w * h2) / (480 * 300))));
      }
      function setCount() {
        const n = count();
        while (agents.length > n) agents.pop();
        while (agents.length < n) {
          const a = {};
          for (let tries = 0; tries < 4; tries++) {
            spawn(a);
            const T = (0.25 + 0.6 * rand()) * a.life * prm.cell / prm.speed;
            for (let s2 = 0; s2 < T && a.state === "run"; s2 += 1 / 30) step2(a, 1 / 30, clock - T + s2);
            if (a.state === "run" && maskAt(gx(a.x), gy(a.y)) > 0.35) break;
          }
          agents.push(a);
        }
      }
      const px = (x) => snap(gx(x)) + (lineW() % 2 ? 0.5 : 0);
      const py = (y) => snap(gy(y)) + (lineW() % 2 ? 0.5 : 0);
      function drawTraces() {
        const k = prm.trace;
        if (k <= 0) {
          traces.clear();
          return;
        }
        const c = prm.cell * dpr, lw = lineW();
        for (const [key, tr] of traces) {
          const age = (clock - tr.born) / TRACE_LIFE;
          if (age >= 1) {
            traces.delete(key);
            continue;
          }
          const f = Math.pow(1 - Math.max(0, age), 2);
          if (tr.n) {
            const m = maskAt(gx(tr.i), gy(tr.j));
            const X = px(tr.i), Y = py(tr.j), s2 = (1.5 + 1.2 * k) * dpr;
            ctx.fillStyle = rgba(cols.head, f * m * (0.55 + 0.45 * k));
            ctx.fillRect(Math.round(X - s2), Math.round(Y - s2), Math.round(s2 * 2), Math.round(s2 * 2));
          } else {
            const m = maskAt(gx(tr.i + 0.5), gy(tr.j + 0.5));
            const X = snap(gx(tr.i)) + lw, Y = snap(gy(tr.j)) + lw;
            ctx.fillStyle = rgba(cols.cell, f * m * k * (cols.dark ? 0.2 : 0.15));
            ctx.fillRect(X, Y, Math.round(c) - lw, Math.round(c) - lw);
          }
        }
      }
      function drawPulse(a) {
        const lw = lineW();
        const tailC = prm.tail;
        if (a.flash > 0) {
          const m = maskAt(gx(a.fx), gy(a.fy));
          const s2 = (10 + 8 * prm.glow) * dpr;
          ctx.globalAlpha = a.flash * a.flash * m * (0.35 + 0.65 * prm.glow);
          if (haloS) ctx.drawImage(haloS, px(a.fx) - s2 * 1.6, py(a.fy) - s2 * 1.6, s2 * 3.2, s2 * 3.2);
          ctx.drawImage(glowS, px(a.fx) - s2, py(a.fy) - s2, s2 * 2, s2 * 2);
          ctx.globalAlpha = 1;
        }
        if (a.state === "wait" || a.tail <= 0) return;
        const pts = [[a.x, a.y]];
        let left = a.tail / prm.cell;
        for (let k = a.trail.length - 1; k >= 0 && left > 0; k--) {
          const [x0, y0] = pts[pts.length - 1];
          const [x1, y1] = a.trail[k];
          const d = Math.abs(x1 - x0) + Math.abs(y1 - y0);
          if (d < 1e-6) continue;
          if (d >= left) {
            pts.push([x0 + (x1 - x0) * left / d, y0 + (y1 - y0) * left / d]);
            left = 0;
            break;
          }
          pts.push([x1, y1]);
          left -= d;
        }
        const total = a.tail / prm.cell - left;
        if (total <= 1e-4) return;
        const strong = cols.dark ? 1 : 1.25;
        if (haloS && prm.glow > 0) {
          ctx.lineCap = "round";
          ctx.strokeStyle = rgba(cols.halo, 0.55 * prm.glow * maskAt(gx(a.x), gy(a.y)));
          ctx.lineWidth = 7 * dpr;
          ctx.beginPath();
          ctx.moveTo(px(pts[0][0]), py(pts[0][1]));
          for (let k = 1; k < pts.length; k++) ctx.lineTo(px(pts[k][0]), py(pts[k][1]));
          ctx.stroke();
        }
        ctx.lineCap = "butt";
        let s0 = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
          const d = Math.abs(x1 - x0) + Math.abs(y1 - y0);
          const s1 = s0 + d;
          const a0 = Math.min(1, strong * Math.pow(1 - s0 / tailC, 1.4) * maskAt(gx(x0), gy(y0)));
          const a1 = Math.min(1, strong * Math.pow(Math.max(0, 1 - s1 / tailC), 1.4) * maskAt(gx(x1), gy(y1)));
          const X0 = px(x0), Y0 = py(y0), X1 = px(x1), Y1 = py(y1);
          const gr = ctx.createLinearGradient(X0, Y0, X1, Y1);
          gr.addColorStop(0, rgba(cols.acc, a0));
          gr.addColorStop(1, rgba(cols.acc, a1));
          ctx.beginPath();
          ctx.moveTo(X0, Y0);
          ctx.lineTo(X1, Y1);
          ctx.strokeStyle = gr;
          ctx.globalAlpha = (cols.dark ? 0.22 : 0.16) * prm.glow;
          ctx.lineWidth = lw * 5;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.lineWidth = lw * (cols.dark ? 1 : 1.5);
          ctx.stroke();
          s0 = s1;
        }
        if (a.state === "run") {
          const m = maskAt(gx(a.x), gy(a.y));
          const grow = Math.min(1, a.tail / (prm.tail * prm.cell * 0.35));
          const X = px(a.x), Y = py(a.y);
          if (prm.glow > 0) {
            const s2 = (10 + 10 * prm.glow) * dpr;
            ctx.globalAlpha = m * grow * prm.glow;
            if (haloS) ctx.drawImage(haloS, X - s2 * 1.4, Y - s2 * 1.4, s2 * 2.8, s2 * 2.8);
            ctx.drawImage(glowS, X - s2, Y - s2, s2 * 2, s2 * 2);
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = rgba(cols.head, m * grow);
          ctx.beginPath();
          ctx.arc(X, Y, 1.7 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      function draw(t, dt) {
        if (dt > 0) {
          clock += dt;
          for (const a of agents) step2(a, dt, clock);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, pulseC.width, pulseC.height);
        drawTraces();
        for (const a of agents) drawPulse(a);
        if (!shown) {
          shown = true;
          gridC.style.opacity = "1";
          pulseC.style.opacity = "1";
        }
      }
      function fit() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = Math.max(1, el.clientWidth);
        h2 = Math.max(1, el.clientHeight);
        const W = Math.round(w * dpr), H = Math.round(h2 * dpr);
        for (const c of [gridC, pulseC]) if (c.width !== W || c.height !== H) {
          c.width = W;
          c.height = H;
        }
        drawGrid();
      }
      colours();
      fit();
      setCount();
      const lc = lifecycle(el, { draw, still: 3, fps: 60 });
      const ro = new ResizeObserver(() => {
        fit();
        setCount();
        lc.redraw();
      });
      ro.observe(el);
      return {
        pause: () => lc.pause(),
        resume: () => lc.resume(),
        redraw: () => lc.redraw(),
        set(next) {
          prm = resolveParams(params4, { ...prm, ...next });
          drawGrid();
          setCount();
          lc.redraw();
          return prm;
        },
        setPalette(p) {
          P2 = normalizePalette(p);
          if (ownBg) el.style.backgroundColor = P2.bg;
          colours();
          drawGrid();
          lc.redraw();
        },
        destroy() {
          lc.destroy();
          ro.disconnect();
          gridC.remove();
          pulseC.remove();
          if (ownBg) el.style.backgroundColor = P2.bg;
        },
        get canvas() {
          return pulseC;
        },
        get info() {
          return { webgl: 0, canvas: "2d", fallback: null, scale: 1, dpr, size: [pulseC.width, pulseC.height], running: lc.running, pulses: agents.length, active: agents.filter((a) => a.state === "run").length, traces: traces.size };
        }
      };
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/ruled-grounds/effect.js
  var params5 = {
    cell: { default: 16, min: 12, max: 28, step: 1 },
    // dot pitch in CSS px (snapped to whole device px)
    major: { default: 4, min: 0, max: 8, step: 1 },
    // every n-th node carries a small cross; under 3 none
    ink: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // strength of the ruling
    focus: { default: 0.6, min: 0, max: 1, step: 0.01 },
    // how much the wandering light brings the dots forward
    speed: { default: 0.8, min: 0, max: 2, step: 0.01 },
    // 1 = one sweep across in 25 s
    reach: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // how far the ruling reaches toward the text side
    grain: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // still paper grain on the ground
    calm: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // clear the ruling and the light where text sits
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.7, min: 0, max: 1, step: 0.01 }
  };
  var frag4 = (
    /* glsl */
    `
void main() {
  vec2 uv = fx_uv();
  vec2 hs = vec2(u_res.x / u_res.y, 1.0);
  vec2 p = uv * hs;                                    // height units, y down
  float dpr = max(1.0, u_dpr);
  float c = max(8.0, floor(u_cell * dpr + 0.5));       // pitch in whole device px
  // nodes sit on pixel centres, one of them in the middle of the frame
  vec2 rel = gl_FragCoord.xy - (floor(0.5 * u_res) + 0.5);
  vec2 k = floor(rel / c + 0.5);                       // the nearest node
  vec2 d = rel - k * c;                                // whole device px from it

  // where the ruling shows: thinner toward the text, gone before the edges and in the calm area
  float s = length(p - u_calmP) / u_span;              // 0 at the text, 1 at the far corner
  float dens = mix(smoothstep(0.08, 0.85, s), 1.0, u_floor);
  vec2 e = min(uv, 1.0 - uv) * hs;
  float edge = smoothstep(0.0, 0.12, min(e.x, e.y));
  float calm = min(1.0, u_calm * 1.6) * fx_calm(uv, vec2(u_calmX, u_calmY), 0.25 + 0.35 * u_calm);
  float field = dens * edge * (1.0 - calm);

  // the focus: a wide soft light on a slow open path across the far side, never behind the text
  float tt = u_time * u_speed * 0.2513 + u_ph.x;
  vec2 lp = u_pc + vec2(u_amp.x * sin(tt), u_amp.y * sin(tt * 0.647 + u_ph.y));
  vec2 dl = p - lp;
  float g = exp(-dot(dl, dl) / (u_pr * u_pr)) * (1.0 - calm);
  float lit = u_focus * g;

  // a round dot, anti-aliased by its coverage of this pixel; a little larger in the light
  float r = (0.6 + 0.35 * lit) * dpr + 0.3;
  float a = clamp(r + 0.5 - length(d), 0.0, 1.0) * u_aDot;
  // a small cross on every n-th node, in whole device pixels
  if (u_major > 2.5) {
    vec2 m = abs(k - u_major * floor(k / u_major + 0.5));
    if (m.x < 0.5 && m.y < 0.5) {
      float lo = -floor((u_lw - 1.0) * 0.5), hi = lo + u_lw - 1.0;
      float hb = step(lo - 0.5, d.y) * step(d.y, hi + 0.5) * step(abs(d.x), u_arm + 0.5);
      float vb = step(lo - 0.5, d.x) * step(d.x, hi + 0.5) * step(abs(d.y), u_arm + 0.5);
      a = max(a, max(hb, vb) * u_aMark);
    }
  }
  // faint everywhere, brought forward under the light (about three times at the default focus)
  a = min(a * field * (1.0 - 0.8 * u_focus + 2.6 * lit), 0.55);

  // the ground: a tonal ramp from the text side to the far corner, lifted where the light is
  vec3 col = mix(u_kNear, u_kFar, smoothstep(0.0, 1.0, s));
  col = mix(col, u_kPool, min(0.85, lit * 1.3));
  vec3 lc = mix(u_kLine, u_kGlow, min(1.0, g) * 0.7);
  col = mix(col, lc, a);

  // still grain on lightness, softer near white and black
  float amp = u_grainAmp * (1.0 - 0.6 * smoothstep(0.86, 1.0, col.x)) * (1.0 - 0.5 * smoothstep(0.22, 0.0, col.x));
  col.x += fx_grain(gl_FragCoord.xy, 0.0) * amp;

  fxColor = vec4(fx_dither(fx_rgb(col)), 1.0);
}
`
  );
  var inBand = (c) => {
    const [, C, h2] = color.lch(c);
    return C > 0.025 && h2 > 274 && h2 < 336;
  };
  var clean = (a, b) => {
    for (let i = 1; i <= 10; i++) if (inBand(color.mix(a, b, i / 10))) return false;
    return true;
  };
  var step = (bg, L, cmax = 0.02) => {
    const [, C, h2] = color.lch(bg);
    return color.fromLch([Math.min(1, Math.max(0, L)), Math.min(C, cmax), h2 > 262 && h2 < 276 ? 262 : h2]);
  };
  function tones4(P2, kind) {
    const { bg, surface, ink, accent } = P2;
    const Lb = color.lab(bg)[0], Li = color.lab(ink)[0];
    const up = Li > Lb ? 1 : -1;
    const neutral = color.chroma(bg) < 0.02;
    const line = clean(bg, ink) ? ink : step(bg, Li);
    const accOk = color.chroma(accent) > 0.03 && !inBand(accent) && clean(bg, accent) && (neutral || color.hueDistance(bg, accent) < 55);
    let T;
    if (kind === "dark") {
      const lift = color.lighten(color.mix(bg, surface, 0.7), 8e-3);
      T = {
        near: bg,
        aDot: 0.3,
        grain: 0.018,
        far: accOk ? color.mix(lift, accent, 0.05) : lift,
        pool: accOk ? color.lighten(color.mix(bg, accent, 0.2), 0.015) : step(bg, Lb + 0.07, 0.03),
        glow: accOk ? color.adjust(accent, { l: 0.06, c: 0.85 }) : color.lighten(line, 0.03)
      };
    } else if (kind === "colour") {
      T = {
        near: bg,
        aDot: 0.3,
        grain: 0.02,
        far: color.lighten(bg, -0.03 * up),
        pool: color.withLightness(color.saturate(bg, 1.05), Lb + 0.08 * up),
        glow: accOk ? color.adjust(accent, { l: 0.04 * up, c: 0.85 }) : color.lighten(line, 0.02 * up)
      };
    } else {
      const white = Lb > 0.97;
      const deep = color.mix(bg, ink, 0.055);
      const sheen = Math.min(0.995, Lb + 0.035);
      T = {
        near: white ? bg : color.lighten(bg, 0.012),
        aDot: 0.28,
        grain: 0.02,
        far: accOk ? color.mix(deep, accent, 0.03) : deep,
        pool: accOk ? color.withLightness(color.mix(bg, accent, 0.1), sheen) : color.withLightness(bg, sheen),
        glow: accOk ? color.darken(accent, 0.04) : line
      };
    }
    T.line = line;
    for (const k of ["far", "pool", "glow"]) if (!clean(bg, T[k]) || inBand(T[k])) T[k] = k === "glow" ? line : step(bg, color.lab(T[k])[0]);
    return T;
  }
  function geometry(prm, r, asp) {
    const C = [prm.calmX * asp, prm.calmY];
    const corners = [[0, 0], [asp, 0], [0, 1], [asp, 1]];
    const far = (c) => Math.hypot(c[0] - C[0], c[1] - C[1]) + 2e-3 * c[1] + 1e-3 * c[0];
    const corner = corners.reduce((a, b) => far(b) > far(a) ? b : a);
    const span = Math.max(0.4, Math.hypot(corner[0] - C[0], corner[1] - C[1]));
    const pc = [asp * 0.5 + (asp * 0.5 - C[0]) * 0.35, Math.min(0.7, Math.max(0.3, 0.5 + (0.5 - C[1]) * 0.5))];
    const ph = [r() * 6.283, r() * 6.283];
    return { C, corner, span, pc, amp: [0.28 * asp, 0.12], pr: 0.38 + 0.06 * r(), ph };
  }
  var lightAt = (g, prm, t) => {
    const tt = t * prm.speed * 0.2513 + g.ph[0];
    return [g.pc[0] + g.amp[0] * Math.sin(tt), g.pc[1] + g.amp[1] * Math.sin(tt * 0.647 + g.ph[1])];
  };
  function uniforms4({ palette, params: params9, rng: rng2, kind, dpr, width, height }) {
    const asp = width && height ? width / height : 16 / 9;
    const g = geometry(params9, rng2, asp);
    const T = tones4(palette, kind);
    const s2 = 0.4 + 1.2 * params9.ink;
    const D = Math.max(1, dpr || 1);
    const u = {
      u_calmP: g.C,
      u_span: g.span,
      u_floor: 0.25 + 0.6 * params9.reach,
      u_pc: g.pc,
      u_amp: g.amp,
      u_pr: g.pr,
      u_ph: g.ph,
      u_aDot: Math.min(0.5, T.aDot * s2),
      u_aMark: Math.min(0.5, T.aDot * s2 * 0.8),
      u_lw: Math.max(1, Math.floor(D + 0.3)),
      // one CSS px in whole device px
      u_arm: Math.max(2, Math.round(3 * D)),
      // cross arm, 3 CSS px
      u_grainAmp: T.grain * (0.4 + 1.2 * params9.grain)
    };
    for (const key of ["near", "far", "pool", "line", "glow"]) u["u_k" + key[0].toUpperCase() + key.slice(1)] = color.labVec(T[key]);
    return u;
  }
  function fallback3({ palette: P2, params: prm, kind, rng: rng2, width, height }) {
    const asp = width && height ? width / height : 16 / 9;
    const g = geometry(prm, rng2, asp);
    const T = tones4(P2, kind);
    const s2 = 0.4 + 1.2 * prm.ink;
    const rgba2 = (c2, a) => {
      const [r, gg, b] = color.rgb(c2).map((v) => Math.round(v * 255));
      return `rgba(${r},${gg},${b},${a.toFixed(3)})`;
    };
    const pct = (x, y) => `${(x / asp * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`;
    const c = prm.cell;
    const dot = color.mix(T.near, T.line, Math.min(0.5, T.aDot * s2 * 0.9));
    const at = pct(g.C[0], g.C[1]);
    const ang = Math.atan2(g.corner[0] - g.C[0], -(g.corner[1] - g.C[1])) * 180 / Math.PI;
    const R = 0.3 + 0.4 * prm.calm;
    const L = lightAt(g, prm, 6);
    const layers = [
      grainCSS(0.05),
      `radial-gradient(${(R / asp * 100).toFixed(1)}% ${(R * 100).toFixed(1)}% at ${at}, ${rgba2(T.near, Math.min(1, prm.calm * 1.6))} 35%, transparent 100%)`,
      `linear-gradient(${ang.toFixed(1)}deg, ${rgba2(T.near, 0.75 - 0.6 * prm.reach)}, transparent 75%)`,
      `radial-gradient(ellipse 58% 60% at 50% 50%, transparent 72%, ${rgba2(P2.bg, 0.92)} 100%)`
    ];
    if (prm.major > 2.5) {
      const M = c * prm.major, h2 = M / 2;
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${M}' height='${M}'><path d='M${h2 - 3} ${h2 + 0.5}h7M${h2 + 0.5} ${h2 - 3}v7' stroke='${color.mix(T.near, T.line, Math.min(0.5, T.aDot * s2 * 0.8))}' stroke-width='1' shape-rendering='crispEdges'/></svg>`;
      layers.push(`url("data:image/svg+xml,${encodeURIComponent(svg)}") calc(50% - ${h2}px) calc(50% - ${h2}px) / ${M}px ${M}px`);
    }
    layers.push(
      `radial-gradient(circle at 50% 50%, ${dot} 0.8px, transparent 1.3px) 50% 50% / ${c}px ${c}px`,
      `radial-gradient(${(g.pr * 1.6 / asp * 100).toFixed(1)}% ${(g.pr * 160).toFixed(1)}% at ${pct(L[0], L[1])}, ${rgba2(T.pool, prm.focus * 0.8)}, transparent 72%)`,
      `linear-gradient(${ang.toFixed(1)}deg, ${T.near}, ${color.mix(T.near, T.far, 0.5)} 55%, ${T.far})`
    );
    return `${layers.join(", ")}, ${P2.bg}`;
  }
  var effect_default5 = {
    id: "ruled-grounds",
    name: "Ruled dot ground",
    family: "pattern",
    params: params5,
    mount(el, { palette, params: given, seed }) {
      return shader(el, {
        frag: frag4,
        schema: params5,
        params: given,
        palette,
        seed,
        uniforms: uniforms4,
        fallback: fallback3,
        crisp: true,
        // dots and crosses on whole device pixels, never resampled
        maxDpr: 3,
        // so 3x and 2.6x screens are drawn 1:1, never pixel-upscaled
        fps: 30,
        // the light moves a few pixels a frame; 30 frames are plenty
        still: 6
      });
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/halftone-screen/effect.js
  var params6 = {
    cell: { default: 10, min: 5, max: 24, step: 0.5 },
    // screen cell, CSS px
    angle: { default: 30, min: 0, max: 90, step: 1 },
    // screen angle, degrees
    source: { default: -1, min: -1, max: 2, step: 1 },
    // -1 the seed picks, 0 sphere, 1 gradient hill, 2 slow noise
    secondInk: { default: 0, min: 0, max: 1, step: 1 },
    // 1 adds the accent on its own screen, 45 degrees on
    contrast: { default: 1.4, min: 0.6, max: 3, step: 0.01 },
    // empties the highlights, merges the shadows
    gooey: { default: 0, min: 0, max: 1, step: 0.01 },
    // dots melt into their neighbours
    size: { default: 1, min: 0.5, max: 1.6, step: 0.01 },
    // size of the form
    drift: { default: 0.02, min: 0, max: 0.2, step: 5e-3 },
    // slow wandering of the light; 0 is still
    calm: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // empties the text area
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.6, min: 0, max: 1, step: 0.01 }
  };
  var frag5 = (
    /* glsl */
    `
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

vec2 formC() { float t = u_time * u_drift; return u_form.xy + 0.012 * vec2(sin(t * 3.0), cos(t * 2.3)); }

// ink amount 0..1 (share of the cell the dot covers) at p, centred height units, y up. kind 0 is the
// form or field, kind 1 the sphere's cast shadow. On dark paper the ink is the light.
float amount(vec2 p, float kind) {
  float t = u_time * u_drift;
  float a = 0.0;
  float calmK = 1.0, cK = 1.0;
  if (u_mode < 0.5) {
    vec2 c = formC();
    float R = u_form.z;
    float ph = u_lightA + 0.5 * sin(t * 5.0);
    vec3 L = normalize(vec3(cos(ph), sin(ph), 0.9));
    if (kind > 0.5) {
      vec2 sc = c + vec2(-L.x * 0.55 * R, -0.96 * R);
      vec2 e = (p - sc) / (R * vec2(1.25, 0.24));
      a = 0.55 * exp(-dot(e, e) * 1.3);
    } else {
      vec2 r = (p - c) / R;
      float l = length(r);
      if (l > 0.995) r *= 0.995 / l;          // cells across the rim take the tone just inside it
      vec3 n = vec3(r, sqrt(max(1.0 - dot(r, r), 0.0)));
      float lam = max(dot(n, L), 0.0);
      float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 4.0);   // wide and soft
      // the lit body reaches about 0.85 and the highlight is wide and soft, so the lit side keeps fine
      // dots and only a small spot is bare paper (no bowling ball, no paper hole)
      float lit = 0.05 + 0.72 * lam + 0.18 * spec;
      float rim = pow(1.0 - n.z, 2.5);
      // on paper the limb darkens a little so the round edge reads on the lit side too
      a = u_sub > 0.5 ? 1.0 - lit + 0.25 * rim * lam : lit + 0.04 * rim * (1.0 - lam);
    }
    calmK = 0.5;                               // the form sits away from the text already
    cK = 0.5;                                  // and its tones are not pushed as hard
  } else if (u_mode < 1.5) {
    float s = dot(p - u_calmP, u_dir) / u_span;
    s += 0.18 * fx_noise(p * 1.3 + vec2(t * 2.0, 2.0)) + 0.06 * fx_noise(p * 3.1 - t);
    a = smoothstep(0.08, 1.0, s);
  } else {
    float s = dot(p - u_calmP, u_dir) / u_span;
    float n = fx_fbm(p * 1.25 + vec2(t * 2.0, -t * 1.4) + u_seed * 0.01);
    a = smoothstep(0.1, 0.75, n * 0.75 + s * 0.85 - 0.12);
  }
  vec2 uv = vec2(p.x * u_res.y / u_res.x + 0.5, 0.5 - p.y);
  float m = fx_calm(uv, vec2(u_calmX, u_calmY), 0.3 + 0.55 * u_calm) * u_calm * calmK;
  a *= 1.0 - min(1.0, 1.8 * m);
  // the deepest tone keeps paper gaps between the dots (on dark paper a wider margin, or it goes solid)
  return clamp((a - 0.42) * mix(1.0, u_contrast, cK) + 0.42, 0.0, 1.0) * u_cap;
}

// dot radius in cell units for an ink share: area-true up to touching dots, then closing the gaps
float dotR(float a) { return a <= 0.002 ? -1.0 : (a < 0.785 ? sqrt(a * 0.31831) : 0.5 + (a - 0.785) * 0.963); }
vec2 cellP(vec2 cell, float ang) { vec2 cq = rot((cell + 0.5) * u_cellPx, -ang); return (cq * u_dpr - 0.5 * u_res) / u_res.y; }

// signed distance (cell units) to the dot of one cell; the dot carries the tone of its centre
float dotD(vec2 g, vec2 cell, float ang, float second, float kind) {
  float a = amount(cellP(cell, ang), kind);
  // duotone: the accent plate carries the whole form, lighter; the ink plate only the shadows
  if (second > 0.5) a = min(0.7, 0.85 * a);
  else if (u_secondInk > 0.5) a = smoothstep(0.36 * u_cap, u_cap, a) * u_cap;
  return length(g - cell - 0.5) - dotR(a);
}

// Loops counted by a uniform. Written out call by call, amount() was inlined 16 times (4 cells x 2
// kinds x 2 plates) and the D3D compiler behind Chrome on Windows took about 40 s on it, freezing
// the page. WebGL2 runs these as real loops; WebGL1 needs a constant bound.
#if __VERSION__ >= 300
#define HT_FOR(i, n, most) for (int i = 0; i < int(n); i++)
#else
#define HT_FOR(i, n, most) for (int i = 0; i < most; i++) if (float(i) < (n))
#endif

float screenCov(vec2 q, float ang, float second, float kind) {
  vec2 g = rot(q, ang) / u_cellPx;
  vec2 cell = floor(g);
  float k = u_gooey * 0.6;
  vec2 f = fract(g) - 0.5;
  vec2 sx = vec2(f.x < 0.0 ? -1.0 : 1.0, 0.0), sy = vec2(0.0, f.y < 0.0 ? -1.0 : 1.0);
  float d = 1e3;
  // the cell's own dot, then (gooey) the three neighbours it melts into
  HT_FOR(j, u_gooey > 0.0 ? 4.0 : 1.0, 4) {
    vec2 o = j == 0 ? vec2(0.0) : j == 1 ? sx : j == 2 ? sy : sx + sy;
    float dj = dotD(g, cell + o, ang, second, kind);
    d = j == 0 ? dj : smin(d, dj, k);
  }
  float aa = 0.7 / (u_cellPx * u_dpr);
  return smoothstep(aa, -aa, d);
}

void main() {
  vec2 q = gl_FragCoord.xy / u_dpr;
  float ang = u_angle * 0.0174533;
  float inside = 1.0;
  if (u_mode < 0.5) inside = clamp(0.5 - (length(fx_p() - formC()) - u_form.z) * u_res.y, 0.0, 1.0);
  // passes: the ink plate's form and cast shadow, then the accent plate's (45 degrees on). The
  // sphere's dots stop at its antialiased round edge and the shadow's dots outside it, so the
  // silhouette is a clean circle, not a staircase of cells.
  float c1 = 0.0, c2 = 0.0;
  HT_FOR(i, u_secondInk > 0.5 ? 4.0 : 2.0, 4) {
    float second = i >= 2 ? 1.0 : 0.0;
    float kind = (i == 1 || i == 3) ? 1.0 : 0.0;
    float w = kind < 0.5 ? (u_mode > 0.5 ? 1.0 : inside) : (u_mode < 0.5 && u_sub > 0.5 ? 1.0 - inside : 0.0);
    if (w > 0.0) {
      float c = w * screenCov(q, ang + 0.7854 * second, second, kind);
      if (second > 0.5) c2 += c; else c1 += c;
    }
  }
  // transparent inks overprint (inverted for light inks on dark paper)
  vec3 b = u_base;
  b *= mix(vec3(1.0), u_T2, c2);
  b *= mix(vec3(1.0), u_T1, c1);
  vec3 col = fx_srgb(u_sub > 0.5 ? b : 1.0 - b);
  fxColor = vec4(fx_dither(col), 1.0);
}
`
  );
  var clamp2 = (v, a, b) => Math.min(b, Math.max(a, v));
  var lin = (c) => color.rgb(c).map((v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  function inks(P2) {
    const { bg, ink, accent } = P2;
    const Lp = color.lab(bg)[0];
    const sub = color.lab(ink)[0] < Lp;
    const side = (c) => {
      const L = color.lab(c)[0];
      if (sub) return L < Lp - 0.12 ? c : color.withLightness(c, Math.max(0.25, Lp - 0.3));
      if (L > Lp + 0.55) return color.mix(bg, c, 0.72);
      return L > Lp + 0.12 ? c : color.withLightness(c, Math.min(0.94, Lp + 0.32));
    };
    return { sub, ink: side(ink), second: side(accent) };
  }
  function layout(params9, r, asp, seed) {
    const pick = rng(`halftone-screen:pick:${seed}`)();
    const mode = params9.source >= 0 ? Math.round(params9.source) : pick < 0.22 ? 0 : pick < 0.6 ? 1 : 2;
    const C = [(params9.calmX - 0.5) * asp, 0.5 - params9.calmY];
    const R = clamp2(0.46 * params9.size * (0.92 + 0.16 * r()), 0.2, 0.75);
    const sx = C[0] > 0.08 * asp ? -1 : C[0] < -0.08 * asp ? 1 : r() < 0.5 ? -1 : 1;
    const fx2 = sx * (asp / 2 - R * (0.5 + 0.25 * r()));
    const fy = Math.abs(C[1]) > 0.12 ? -Math.sign(C[1]) * (0.5 - R * (0.55 + 0.25 * r())) : (r() - 0.5) * 0.3;
    const lightA = Math.atan2(C[1] - fy + 0.35, C[0] - fx2) + (r() - 0.5) * 0.3;
    const corners = [[-asp / 2, -0.5], [asp / 2, -0.5], [-asp / 2, 0.5], [asp / 2, 0.5]];
    const far = corners.reduce((a, b) => Math.hypot(b[0] - C[0], b[1] - C[1]) > Math.hypot(a[0] - C[0], a[1] - C[1]) ? b : a);
    const span = Math.max(0.3, Math.hypot(far[0] - C[0], far[1] - C[1]));
    return { mode, C, R, fx: fx2, fy, lightA, far, span };
  }
  function uniforms5({ palette, params: params9, seed, rng: r, width, height }) {
    const k = inks(palette);
    const P2 = lin(palette.bg);
    const base = k.sub ? P2 : P2.map((v) => 1 - v);
    const T = [k.ink, k.second].map((c) => lin(c).map((v, i) => k.sub ? clamp2(v / Math.max(P2[i], 1e-4), 0, 1) : clamp2((1 - v) / Math.max(1 - P2[i], 1e-4), 0, 1)));
    const L = layout(params9, r, width && height ? width / height : 4 / 3, seed);
    return {
      u_base: base,
      u_sub: k.sub ? 1 : 0,
      u_T1: T[0],
      u_T2: T[1],
      u_mode: L.mode,
      u_cap: k.sub ? 0.9 : 0.6,
      u_form: [L.fx, L.fy, L.R],
      u_lightA: L.lightA,
      u_calmP: L.C,
      u_dir: [(L.far[0] - L.C[0]) / L.span, (L.far[1] - L.C[1]) / L.span],
      u_span: L.span,
      u_cellPx: params9.cell
    };
  }
  var svgUrl = (s2) => `url("data:image/svg+xml,${encodeURIComponent(s2)}")`;
  var f1 = (v) => +v.toFixed(1);
  function fallback4({ palette: P2, params: prm, seed, rng: r, width, height }) {
    const W = Math.max(40, Math.round(width || 800)), H = Math.max(40, Math.round(height || 600));
    const k = inks(P2);
    const L = layout(prm, r, W / H, seed);
    const px = (x, y) => [f1(W / 2 + x * H), f1(H / 2 - y * H)];
    const cell = Math.max(6, prm.cell);
    const cap = k.sub ? 0.85 : 0.55;
    const N = 6;
    let grad;
    if (L.mode === 0) {
      const [cx, cy] = px(L.fx, L.fy);
      const [hx, hy] = px(L.fx + Math.cos(L.lightA) * L.R * 0.45, L.fy + Math.sin(L.lightA) * L.R * 0.45);
      grad = (id, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${f1(L.R * H)}" fx="${hx}" fy="${hy}">${stops}</radialGradient>`;
    } else {
      const [x1, y1] = px(L.C[0], L.C[1]);
      const [x2, y2] = px(L.far[0], L.far[1]);
      grad = (id, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
    }
    let defs = "", body = "";
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N;
      let a = L.mode === 0 ? k.sub ? 0.08 + 0.9 * t : 0.75 - 0.6 * t : Math.max(0, (t - 0.18) / 0.82);
      a = Math.min(cap, a);
      if (a < 0.03) continue;
      const rad = f1(cell * Math.sqrt(Math.min(a, 0.78) / Math.PI));
      const s2 = i / N, e = (i + 1) / N;
      const stop = (o, v) => `<stop offset="${Math.min(1, Math.max(0, o)).toFixed(3)}" stop-color="${v ? "#fff" : "#000"}"/>`;
      defs += `<pattern id="p${i}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse" patternTransform="rotate(${-prm.angle})"><circle cx="${cell / 2}" cy="${cell / 2}" r="${rad}" fill="${k.ink}"/></pattern>`;
      defs += grad(`g${i}`, stop(s2 - 2e-3, 0) + stop(s2, 1) + stop(e, 1) + stop(e + 2e-3, 0));
      defs += `<mask id="m${i}"><rect width="${W}" height="${H}" fill="url(#g${i})"/></mask>`;
      body += `<rect width="${W}" height="${H}" fill="url(#p${i})" mask="url(#m${i})"/>`;
    }
    return `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`)} center / 100% 100% no-repeat, ${P2.bg}`;
  }
  var effect_default6 = {
    id: "halftone-screen",
    name: "Halftone screen",
    family: "dither",
    params: params6,
    mount(el, { palette, params: given, seed }) {
      return shader(el, {
        frag: frag5,
        schema: params6,
        params: given,
        palette,
        seed,
        uniforms: uniforms5,
        crisp: true,
        maxDpr: 3,
        fps: 30,
        still: 2,
        fallback: fallback4
      });
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/ascii-shade/effect.js
  var params7 = {
    cell: { default: 12, min: 9, max: 20, step: 1 },
    // line height of a cell in CSS px
    source: { default: 1, min: 0, max: 2, step: 1 },
    // 0 cloud, 1 sphere, 2 wave across the frame
    ramp: { default: 0, min: 0, max: 2, step: 1 },
    // 0 " .,:;+*o%#@", 1 " .,:;ox%#@", 2 " .:01"
    speed: { default: 0.08, min: 0, max: 0.5, step: 0.01 },
    // slow, so glyphs change rarely
    scale: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // size of the form
    fill: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // how much of the panel the form covers
    accent: { default: 0.05, min: 0, max: 0.2, step: 0.01 },
    // share of the strong cells drawn in the accent
    calm: { default: 0.6, min: 0, max: 1, step: 0.01 },
    // empty area where text sits
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.7, min: 0, max: 1, step: 0.01 }
  };
  var RAMPS = [" .,:;+*o%#@", " .,:;ox%#@", " .:01"];
  var MONO = '"Geist Mono", "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace';
  function makeNoise(seed) {
    const r = rng(seed + 11);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const gx = new Float32Array(256), gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const a = r() * Math.PI * 2;
      gx[i] = Math.cos(a);
      gy[i] = Math.sin(a);
    }
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const a = perm[X + perm[Y]], b = perm[X + 1 + perm[Y]], c = perm[X + perm[Y + 1]], d = perm[X + 1 + perm[Y + 1]];
      const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
      const n00 = gx[a] * xf + gy[a] * yf, n10 = gx[b] * (xf - 1) + gy[b] * yf;
      const n01 = gx[c] * xf + gy[c] * (yf - 1), n11 = gx[d] * (xf - 1) + gy[d] * (yf - 1);
      const top = n00 + (n10 - n00) * u, bot = n01 + (n11 - n01) * u;
      return top + (bot - top) * v;
    };
    const fbm = (x, y) => {
      let s2 = noise(x, y);
      const x2 = 1.6 * x + 1.2 * y + 11.3, y2 = -1.2 * x + 1.6 * y + 11.3;
      s2 += 0.5 * noise(x2, y2);
      s2 += 0.25 * noise(1.6 * x2 + 1.2 * y2 + 7.7, -1.2 * x2 + 1.6 * y2 + 7.7);
      return s2 / 1.2;
    };
    return { noise, fbm };
  }
  var smooth2 = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  var hash2 = (x, y, s2) => {
    let h2 = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s2 | 0, 2246822519);
    h2 = Math.imul(h2 ^ h2 >>> 13, 1274126177);
    return ((h2 ^ h2 >>> 16) >>> 0) / 4294967296;
  };
  function tones5(P2, n) {
    const { bg, ink, accent } = P2;
    const kind = paletteKind(P2);
    const acc = color.contrast(bg, accent) >= 2.2 ? accent : color.mix(ink, accent, 0.5);
    const lo = kind === "light" ? 0.25 : 0.3;
    const ramp = [];
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 1;
      ramp.push(color.mix(bg, ink, lo + (1 - lo) * Math.pow(k, 0.85)));
    }
    return { ground: bg, ramp, accent: color.saturate(acc, 1.05) };
  }
  function fallbackCSS2(P2, prm) {
    const T = tones5(P2, 6);
    const x = Math.round((1 - prm.calmX) * 30 + 35), y = 50;
    return `radial-gradient(circle at ${x}% ${y}%, transparent 0 30%, ${P2.bg} 36%), radial-gradient(circle at 38% 34%, ${color.mix(P2.bg, T.ramp[5], 0.5)}, transparent 26%), ${grainCSS(0.03)}, radial-gradient(${T.ramp[3]} 0.8px, transparent 1.3px) 0 0 / 8px 12px, ${P2.bg}`;
  }
  function readMono(el) {
    const cs = getComputedStyle(el);
    for (const n of ["--fx-mono", "--font-mono", "--mono", "--font-code"]) {
      const v = cs.getPropertyValue(n).trim();
      if (v) return `${v}, ${MONO}`;
    }
    return MONO;
  }
  function mountAscii(el, { palette, params: given, seed }) {
    let prm = resolveParams(params7, given);
    let pal = normalizePalette(palette);
    const sd = hashSeed(seed ?? 1);
    const N = makeNoise(sd);
    const R = rng(sd);
    const jitter = [R(), R(), R(), R()];
    const cs = getComputedStyle(el);
    if (cs.position === "static") el.style.position = "relative";
    if (cs.isolation !== "isolate") el.style.isolation = "isolate";
    const bgNow = cs.backgroundColor;
    const ownBg = !!el.dataset.fxOwnBg || !bgNow || bgNow === "transparent" || /rgba\(.*,\s*0\)$/.test(bgNow);
    if (ownBg) {
      el.style.backgroundColor = pal.bg;
      el.dataset.fxOwnBg = "1";
    }
    const canvas = document.createElement("canvas");
    const g = config.forceFallback ? null : canvas.getContext("2d", { alpha: false });
    if (!g) {
      el.style.background = fallbackCSS2(pal, prm);
      el.dataset.fxFallback = config.forceFallback ? "forced" : "no-canvas";
      const off = () => {
        el.style.background = "";
        delete el.dataset.fxFallback;
        if (ownBg) el.style.backgroundColor = pal.bg;
      };
      return {
        pause() {
        },
        resume() {
        },
        redraw() {
        },
        set(next) {
          prm = resolveParams(params7, { ...prm, ...next });
          el.style.background = fallbackCSS2(pal, prm);
          return prm;
        },
        setPalette(p) {
          pal = normalizePalette(p);
          el.style.background = fallbackCSS2(pal, prm);
        },
        destroy: off,
        get canvas() {
          return null;
        },
        get info() {
          return { webgl: 0, canvas: null, fallback: el.dataset.fxFallback || null, scale: 1, dpr: 1, size: null, running: false };
        }
      };
    }
    canvas.className = "fx-canvas";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      display: "block",
      zIndex: "-1",
      pointerEvents: "none",
      opacity: "0",
      transition: "opacity .5s ease",
      borderRadius: "inherit"
    });
    el.insertBefore(canvas, el.firstChild);
    let W = 0, H = 0, dpr = 1, cw = 8, ch = 12, cols = 0, rows = 0, ox = 0, oy = 0, n = 10;
    let fcols = 0, frows = 0, coarse2 = null;
    let atlas = null, cur = null, state = null, tone = null, shown = false, family = MONO;
    function buildAtlas() {
      const chars = RAMPS[prm.ramp | 0] || RAMPS[0];
      const fontPx = prm.cell * 0.86 * dpr;
      const font = `500 ${fontPx}px ${family}`;
      const m = document.createElement("canvas").getContext("2d");
      m.font = font;
      const mM = m.measureText("M");
      cw = Math.max(2, Math.round(Math.max(mM.width * 1.22, prm.cell * 0.66 * dpr)));
      ch = Math.max(4, Math.round(prm.cell * dpr));
      const probe2 = document.createElement("canvas");
      probe2.width = cw;
      probe2.height = ch;
      const pg = probe2.getContext("2d", { willReadFrequently: true });
      const base = Math.round((ch + (mM.actualBoundingBoxAscent || fontPx * 0.7)) / 2);
      const cover = [...chars].map((c) => {
        pg.fillStyle = "#000";
        pg.fillRect(0, 0, cw, ch);
        pg.fillStyle = "#fff";
        pg.font = font;
        pg.textAlign = "center";
        pg.textBaseline = "alphabetic";
        pg.fillText(c, cw / 2, base);
        const d = pg.getImageData(0, 0, cw, ch).data;
        let s2 = 0;
        for (let i = 0; i < d.length; i += 4) s2 += d[i];
        return { c, s: s2 };
      });
      const glyphs = [" ", ...cover.filter((x) => x.c !== " ").sort((a2, b) => a2.s - b.s).map((x) => x.c)];
      n = glyphs.length;
      const T = tones5(pal, n);
      atlas = document.createElement("canvas");
      atlas.width = cw * n;
      atlas.height = ch * 2;
      const a = atlas.getContext("2d");
      a.fillStyle = T.ground;
      a.fillRect(0, 0, atlas.width, atlas.height);
      a.font = font;
      a.textAlign = "center";
      a.textBaseline = "alphabetic";
      glyphs.forEach((c, i) => {
        if (c === " ") return;
        a.fillStyle = T.ramp[i];
        a.fillText(c, i * cw + cw / 2, base);
        a.fillStyle = T.accent;
        a.fillText(c, i * cw + cw / 2, ch + base);
      });
    }
    function layout3() {
      W = el.clientWidth;
      H = el.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      family = readMono(el);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      buildAtlas();
      cols = Math.max(1, Math.floor(canvas.width / cw));
      rows = Math.max(1, Math.floor(canvas.height / ch));
      ox = Math.floor((canvas.width - cols * cw) / 2);
      oy = Math.floor((canvas.height - rows * ch) / 2);
      fcols = (cols >> 1) + 2;
      frows = (rows >> 1) + 2;
      coarse2 = new Float32Array(fcols * frows);
      cur = new Float32Array(cols * rows).fill(-9);
      state = new Int16Array(cols * rows).fill(-1);
      tone = new Float32Array(cols * rows);
      g.fillStyle = pal.bg;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    function makeField(t) {
      const asp = W / Math.max(1, H);
      const src = prm.source | 0;
      const light = paletteKind(pal) === "light";
      const sc = prm.scale, fill = prm.fill;
      const cx = (prm.calmX - 0.5) * asp, cy = prm.calmY - 0.5;
      const cr = 0.3 + 0.45 * prm.calm, ck = Math.min(1, prm.calm * 1.6);
      const calmAt = (x, y) => {
        const d = Math.hypot((x - cx) * 0.65, y - cy);
        return 1 - ck * (1 - smooth2(cr * 0.35, cr, d));
      };
      if (src === 1) {
        const Rr = Math.min(0.46, 0.3 + 0.16 * sc);
        const lim = Math.max(0, asp / 2 - Rr - 0.04);
        let ax = -cx, ay = -cy * 0.6;
        const al = Math.hypot(ax, ay);
        if (al < 0.12) {
          ax = jitter[0] < 0.5 ? -1 : 1;
          ay = 0;
        } else {
          ax /= al;
          ay /= al;
        }
        const fx0 = Math.max(-lim, Math.min(lim, ax * 0.32 + (jitter[0] - 0.5) * 0.08));
        const fy0 = Math.max(-0.12, Math.min(0.12, ay * 0.32));
        let lx = -0.55, ly = 0.6, lz = 0.58;
        const ll = Math.hypot(lx, ly, lz);
        lx /= ll;
        ly /= ll;
        lz /= ll;
        const spin = t * 0.9 + jitter[2] * 6.28;
        return (x, y) => {
          const dx = (x - fx0) / Rr, dy = (y - fy0) / Rr;
          const r2 = dx * dx + dy * dy;
          if (r2 >= 1) return 0;
          const nz = Math.sqrt(1 - r2), nx = dx, ny = -dy;
          const lam = Math.max(0, nx * lx + ny * ly + nz * lz);
          const lon = Math.atan2(nx, nz) + spin, lat = Math.asin(ny);
          const tex = N.fbm(lon * 1.3, lat * 2.2 + 3.7);
          let s2 = Math.pow(lam, 0.85) * (0.78 + 0.5 * tex);
          s2 = Math.min(1, Math.max(0, s2));
          const edge = smooth2(1, 0.88, r2);
          const v = light ? 0.1 + 0.88 * (1 - s2) : 0.07 + 0.93 * s2;
          return v * edge * calmAt(x, y);
        };
      }
      if (src === 2) {
        const fy0 = Math.max(-0.2, Math.min(0.2, -cy * 0.5 + (jitter[1] - 0.5) * 0.1));
        const ang = (jitter[2] - 0.5) * 0.35;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const amp = 0.08 + 0.1 * sc, wid = 0.07 + 0.07 * fill;
        return (x, y) => {
          const u = x * ca + (y - fy0) * sa, v = -x * sa + (y - fy0) * ca;
          let best = 0;
          for (let k = 0; k < 3; k++) {
            const off = (k - 1) * (wid * 2.4);
            const c = off + amp * Math.sin(u * 2.3 - t * 2 + k * 0.6) + amp * 0.45 * Math.sin(u * 4.1 + t * 1.3 + k);
            const w = wid * (0.75 + 0.35 * Math.sin(u * 1.6 + t * 0.8 + k * 1.7));
            const d = (v - c) / w;
            if (d * d >= 1) continue;
            const turn = 0.5 + 0.5 * Math.cos(u * 3.1 - t * 1.6 + d * 1.1 + k * 2.1);
            const across = Math.sqrt(1 - d * d);
            const s2 = across * (0.18 + 0.82 * turn) * (1 - 0.22 * Math.abs(k - 1));
            if (s2 > best) best = s2;
          }
          const fade = smooth2(asp * 0.56, asp * 0.36, Math.abs(x));
          const vv = best * fade;
          return (light ? vv * vv * 0.35 + vv * 0.65 : vv) * calmAt(x, y);
        };
      }
      const fs = 1.7 - 0.8 * sc;
      const ex = Math.max(-asp / 2 + 0.4, Math.min(asp / 2 - 0.4, -cx * 0.6 + (jitter[0] - 0.5) * 0.15));
      const ey = Math.max(-0.12, Math.min(0.12, -cy * 0.4));
      const rx = Math.min(asp * 0.42, 0.42 + 0.3 * fill), ry = 0.3 + 0.12 * fill;
      return (x, y) => {
        const qx = x * fs, qy = y * fs;
        const wx = N.noise(qx * 0.55 + 3.1 + t * 0.4, qy * 0.55);
        const wy = N.noise(qx * 0.55 - t * 0.35, qy * 0.55 + 7.7);
        const ux = qx + 0.9 * wx + t * 0.25, uy = qy + 0.9 * wy;
        const f = N.fbm(ux, uy);
        const ox2 = (x - ex) / rx, oy2 = (y - ey) / ry;
        const r = Math.sqrt(ox2 * ox2 + oy2 * oy2) - 0.5 * N.fbm(x * 2.2 + 5.1, y * 2.2 - 3.3);
        const env = smooth2(1, 0.35, r);
        if (env <= 0) return 0;
        const dens = smooth2(0.3, 0.8, 0.45 + 1.2 * f - 0.7 * (1 - env)) * (0.4 + 0.6 * env);
        if (dens <= 0) return 0;
        const lit = Math.min(1, Math.max(0, 0.5 + 4.5 * (f - N.fbm(ux - 0.07, uy - 0.09))));
        const shade = light ? 1 - lit : lit;
        return Math.pow(dens, 0.85) * (0.4 + 0.6 * shade) * calmAt(x, y);
      };
    }
    function draw(t) {
      if (!W || !H) return;
      const tt = t * prm.speed + jitter[3] * 10;
      const field = makeField(tt);
      const top = n - 1;
      for (let fr = 0, i = 0; fr < frows; fr++) {
        const y = (oy + (fr * 2 + 0.5) * ch) / dpr / H - 0.5;
        for (let fc = 0; fc < fcols; fc++, i++) {
          const x = ((ox + (fc * 2 + 0.5) * cw) / dpr - W / 2) / H;
          coarse2[i] = field(x, y);
        }
      }
      for (let r = 0, i = 0; r < rows; r++) {
        const fr = r >> 1, ky = (r & 1) * 0.5;
        const o0 = fr * fcols, o1 = o0 + fcols;
        for (let c = 0; c < cols; c++, i++) {
          const fc = c >> 1, kx = (c & 1) * 0.5;
          const a = coarse2[o0 + fc], b = coarse2[o0 + fc + 1], d = coarse2[o1 + fc], e = coarse2[o1 + fc + 1];
          tone[i] = (a + (b - a) * kx) * (1 - ky) + (d + (e - d) * kx) * ky;
        }
      }
      const accP = prm.accent / 0.35;
      for (let i = 0, r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++, i++) {
          const tv = tone[i];
          const v = tv * top + (BAYER4[(r & 3) * 4 + (c & 3)] - 0.5) * 0.9;
          let k = cur[i];
          if (k < 0 || Math.abs(v - k) > 0.75) {
            k = Math.max(0, Math.min(top, Math.round(v)));
            cur[i] = k;
          }
          if (tv < 0.05) k = 0;
          const acc = k >= top * 0.6 && tv > 0.55 && hash2(c, r, sd) < accP;
          const st = k + (acc ? n : 0);
          if (st !== state[i]) {
            state[i] = st;
            g.drawImage(atlas, k * cw, acc ? ch : 0, cw, ch, ox + c * cw, oy + r * ch, cw, ch);
          }
        }
      }
      if (!shown) {
        shown = true;
        canvas.style.opacity = "1";
      }
    }
    layout3();
    const lc = lifecycle(el, { draw, still: 7, fps: 24 });
    let fontsReady2 = false, dead = false;
    const relayout = () => {
      if (!dead) {
        layout3();
        lc.redraw();
      }
    };
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== W || el.clientHeight !== H) relayout();
    });
    ro.observe(el);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!fontsReady2) {
          fontsReady2 = true;
          relayout();
        }
      });
    }
    return {
      pause: () => lc.pause(),
      resume: () => lc.resume(),
      redraw: () => lc.redraw(),
      set(next) {
        const before = prm;
        prm = resolveParams(params7, { ...prm, ...next });
        if (before.cell !== prm.cell || before.ramp !== prm.ramp) layout3();
        else {
          state.fill(-1);
          cur.fill(-9);
        }
        lc.redraw();
        return prm;
      },
      setPalette(p) {
        pal = normalizePalette(p);
        if (ownBg) el.style.backgroundColor = pal.bg;
        layout3();
        lc.redraw();
      },
      destroy() {
        dead = true;
        lc.destroy();
        ro.disconnect();
        canvas.remove();
        if (ownBg) el.style.backgroundColor = pal.bg;
      },
      get canvas() {
        return canvas;
      },
      get info() {
        return { webgl: 0, canvas: "2d", fallback: null, scale: 1, dpr, size: [canvas.width, canvas.height], cells: cols * rows, running: lc.running };
      }
    };
  }
  var effect_default7 = {
    id: "ascii-shade",
    name: "ASCII shade",
    family: "dither",
    params: params7,
    mount: mountAscii
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/effects/line-engraving/effect.js
  var params8 = {
    pitch: { default: 6, min: 4, max: 14, step: 0.5 },
    // line spacing, CSS px
    minWidth: { default: 0.1, min: 0, max: 0.5, step: 0.01 },
    // hairline in the light, share of the pitch
    maxWidth: { default: 0.9, min: 0.3, max: 1, step: 0.01 },
    // line in the deepest shadow
    angle: { default: 20, min: 0, max: 180, step: 1 },
    // line direction, degrees
    bend: { default: 0.6, min: 0, max: 1.5, step: 0.01 },
    // how far the lines follow the form
    source: { default: 1, min: -1, max: 1, step: 1 },
    // 1 rolling hills (the default, a quiet ground), 0 a big sphere (focal), -1 the seed picks
    cross: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // cross-hatching in the darkest part
    guilloche: { default: 0, min: 0, max: 1, step: 0.01 },
    // a faint rosette of fine curves around the form
    size: { default: 1, min: 0.5, max: 1.6, step: 0.01 },
    // size of the form
    accent: { default: 0, min: 0, max: 1, step: 1 },
    // 1 prints in the accent instead of the ink
    drift: { default: 0, min: 0, max: 0.2, step: 5e-3 },
    // 0 is a still plate; above 0 the light wanders
    calm: { default: 0.5, min: 0, max: 1, step: 0.01 },
    // empties the text area
    calmX: { default: 0.25, min: 0, max: 1, step: 0.01 },
    calmY: { default: 0.6, min: 0, max: 1, step: 0.01 }
  };
  var frag6 = (
    /* glsl */
    `
// box-filtered coverage of a line of half-width w around v = 0 (v: 0 at the centre, 1 between lines)
float lineCov(float v, float w, float aa) {
  float lo = max(-w, v - aa), hi = min(w, v + aa);
  return clamp((hi - lo) / (2.0 * aa), 0.0, 1.0);
}
float hatch(float s, float gs, float w) {
  float v = abs(fract(s) - 0.5) * 2.0;
  float aa = max(2.0 * gs / u_dpr, 1e-4);   // v units per device pixel
  return lineCov(v, w, aa);
}

float hillH(vec2 p, float t) { return fx_fbm(p * 1.15 + vec2(t, 0.3 * t) + u_seed * 0.007); }

void main() {
  vec2 q = gl_FragCoord.xy / u_dpr;                 // CSS px, y up
  vec2 p = fx_p();
  vec2 uv = fx_uv();
  float Hpx = u_res.y / u_dpr;                      // frame height, CSS px
  float t = u_time * u_drift;
  float pitch = u_pitch;

  vec2 c = u_form.xy;
  float R = u_form.z, Rpx = R * Hpx;
  float ph = u_lightA + 0.5 * sin(t * 5.0);
  vec3 L = normalize(vec3(cos(ph), sin(ph), 0.85));

  float h = 0.0;            // height field the lines wrap around
  vec2 gh = vec2(0.0);      // its gradient per CSS px
  float a = 0.0;            // ink amount 0..1 (on dark paper the ink is the light)
  float pres = 0.0;         // where lines exist at all
  float bendPx = u_bend * 0.4;
  vec2 r = (p - c) / R;
  float rr = dot(r, r);

  if (u_mode < 0.5) {
    if (rr < 1.0) {
      h = 1.0 - rr;                                   // lines wrap the form and stay finite at the rim
      gh = -2.0 * r / Rpx;
      vec3 n = vec3(r, sqrt(1.0 - rr));
      float lam = max(dot(n, L), 0.0);
      float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 8.0);
      float lit = 0.06 + 0.66 * lam + 0.3 * spec;
      float rim = pow(1.0 - n.z, 2.5);
      // bounce light keeps the shadow rim on paper; on dark paper it lit the shadow side as brightly
      // as the lit side and the disc read flat
      lit += (u_sub > 0.5 ? 0.12 : 0.02) * rim * (1.0 - lam);
      // the limb darkens on paper, so the round edge reads even on the lit side
      a = clamp(u_sub > 0.5 ? 1.0 - lit + 0.4 * rim * lam : lit, 0.0, 1.0);
      pres = 1.0;
    } else if (u_sub > 0.5) {
      vec2 sc = c + vec2(-L.x * 0.55 * R, -0.97 * R);  // cast shadow on the floor
      vec2 e = (p - sc) / (R * vec2(1.35, 0.25));
      float sh = exp(-dot(e, e) * 1.1);
      a = 0.85 * sh;
      pres = smoothstep(0.04, 0.3, sh);
    }
    bendPx *= Rpx;
  } else {
    // rolling hills: lines ride over a soft height field, lit from the side
    float e = 1.5 / Hpx;
    float h0 = hillH(p, t);
    float hx = hillH(p + vec2(e, 0.0), t), hy = hillH(p + vec2(0.0, e), t);
    gh = vec2(hx - h0, hy - h0) / 1.5;
    h = h0;
    vec3 n = normalize(vec3(-gh * Hpx * 0.35, 1.0));
    float lit = clamp(0.5 + 1.4 * dot(n.xy, L.xy) + 0.25 * h0, 0.0, 1.0);
    a = u_sub > 0.5 ? 1.0 - lit : lit;
    // the hills rise away from the calm area
    float s = dot(p - u_calmP, u_dir) / u_span;
    pres = smoothstep(0.05, 0.6, s + 0.15 * h0);
    a *= pres;
    bendPx *= Hpx * 0.5;
  }

  // the text area stays clean paper
  float m = fx_calm(uv, vec2(u_calmX, u_calmY), 0.3 + 0.55 * u_calm) * u_calm;
  pres *= 1.0 - min(1.0, 1.8 * m);

  // main lines: displaced by the height field so they bend around the form
  vec2 d1 = vec2(cos(u_angR), sin(u_angR));
  float s1 = (dot(q, d1) + bendPx * h) / pitch;
  float g1 = length(d1 + bendPx * gh) / pitch;
  float w1 = mix(u_minWidth, u_maxWidth, a) * pres;
  float cov = hatch(s1, g1, w1);

  // cross-hatching in the deepest shadow, at its own angle, bent less. Only on paper: on dark paper
  // the ink is the light, and crossing lines chopped the highlight into dark dashes
  if (u_cross > 0.0 && u_sub > 0.5) {
    vec2 d2 = vec2(cos(u_angR + 1.05), sin(u_angR + 1.05));
    float s2 = (dot(q, d2) + 0.6 * bendPx * h) / pitch;
    float g2 = length(d2 + 0.6 * bendPx * gh) / pitch;
    float w2 = u_maxWidth * 0.75 * u_cross * smoothstep(0.62, 1.0, a) * pres;
    float c2 = hatch(s2, g2, w2);
    cov = 1.0 - (1.0 - cov) * (1.0 - c2);
  }

  // guilloche: a rosette of fine interlaced curves in a ring around the form
  if (u_guilloche > 0.0 && u_mode < 0.5) {
    vec2 rq = q - (c * Hpx + 0.5 * vec2(u_res.x, u_res.y) / u_dpr);
    float rho = length(rq), th = atan(rq.y, rq.x);
    float amp = 0.05 * Rpx, mm = 18.0, sp = max(pitch * 1.7, 0.045 * Rpx);
    float band = smoothstep(1.07, 1.14, rho / Rpx) * (1.0 - smoothstep(1.32, 1.45, rho / Rpx)) * (1.0 - min(1.0, 1.8 * m));
    float gA = sqrt(1.0 + pow(amp * mm * cos(mm * th) / max(rho, 1.0), 2.0)) / sp;
    float cA = hatch((rho + amp * sin(mm * th)) / sp, gA, 0.11 * band);
    float cB = hatch((rho + amp * sin(mm * th + 3.14159)) / sp, gA, 0.11 * band);
    float gl = 1.0 - (1.0 - cA) * (1.0 - cB);
    cov = 1.0 - (1.0 - cov) * (1.0 - gl * u_guilloche);
  }

  vec3 b = u_base * mix(vec3(1.0), u_T, cov);
  vec3 col = fx_srgb(u_sub > 0.5 ? b : 1.0 - b);
  fxColor = vec4(fx_dither(col), 1.0);
}
`
  );
  var clamp3 = (v, a, b) => Math.min(b, Math.max(a, v));
  var lin2 = (c) => color.rgb(c).map((v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  function inkOf(P2, prm) {
    const { bg } = P2;
    const Lp = color.lab(bg)[0];
    const sub = color.lab(P2.ink)[0] < Lp;
    let ink = prm.accent >= 0.5 ? P2.accent : P2.ink;
    const L = color.lab(ink)[0];
    if (sub && L > Lp - 0.12) ink = color.withLightness(ink, Math.max(0.2, Lp - 0.35));
    if (!sub && L < Lp + 0.12) ink = color.withLightness(ink, Math.min(0.95, Lp + 0.35));
    return { sub, ink };
  }
  function layout2(params9, r, asp, seed) {
    const pick = rng(`line-engraving:pick:${seed}`)();
    const mode = params9.source >= 0 ? Math.round(params9.source) : pick < 0.28 ? 0 : 1;
    const C = [(params9.calmX - 0.5) * asp, 0.5 - params9.calmY];
    const R = clamp3(0.46 * params9.size * (0.92 + 0.16 * r()), 0.2, 0.75);
    const sx = C[0] > 0.08 * asp ? -1 : C[0] < -0.08 * asp ? 1 : r() < 0.5 ? -1 : 1;
    const fx2 = sx * (asp / 2 - R * (0.5 + 0.25 * r()));
    const fy = Math.abs(C[1]) > 0.12 ? -Math.sign(C[1]) * (0.5 - R * (0.55 + 0.25 * r())) : (r() - 0.5) * 0.3;
    const lightA = Math.atan2(C[1] - fy + 0.35, C[0] - fx2) + (r() - 0.5) * 0.3;
    const corners = [[-asp / 2, -0.5], [asp / 2, -0.5], [-asp / 2, 0.5], [asp / 2, 0.5]];
    const far = corners.reduce((a, b) => Math.hypot(b[0] - C[0], b[1] - C[1]) > Math.hypot(a[0] - C[0], a[1] - C[1]) ? b : a);
    const span = Math.max(0.3, Math.hypot(far[0] - C[0], far[1] - C[1]));
    return { mode, C, R, fx: fx2, fy, lightA, far, span };
  }
  function uniforms6({ palette, params: params9, seed, rng: r, width, height }) {
    const k = inkOf(palette, params9);
    const P2 = lin2(palette.bg);
    const base = k.sub ? P2 : P2.map((v) => 1 - v);
    const T = lin2(k.ink).map((v, i) => k.sub ? clamp3(v / Math.max(P2[i], 1e-4), 0, 1) : clamp3((1 - v) / Math.max(1 - P2[i], 1e-4), 0, 1));
    const L = layout2(params9, r, width && height ? width / height : 4 / 3, seed);
    return {
      u_base: base,
      u_sub: k.sub ? 1 : 0,
      u_T: T,
      u_mode: L.mode,
      u_form: [L.fx, L.fy, L.R],
      u_lightA: L.lightA,
      u_angR: (params9.angle + 90) * Math.PI / 180,
      // the lines' normal
      u_calmP: L.C,
      u_dir: [(L.far[0] - L.C[0]) / L.span, (L.far[1] - L.C[1]) / L.span],
      u_span: L.span
    };
  }
  var svgUrl2 = (s2) => `url("data:image/svg+xml,${encodeURIComponent(s2)}")`;
  var f12 = (v) => +v.toFixed(1);
  function fallback5({ palette: P2, params: prm, seed, rng: r, width, height }) {
    const W = Math.max(40, Math.round(width || 800)), H = Math.max(40, Math.round(height || 600));
    const { sub, ink } = inkOf(P2, prm);
    const L = layout2(prm, r, W / H, seed);
    const px = (x, y) => [f12(W / 2 + x * H), f12(H / 2 - y * H)];
    const pitch = Math.max(4, prm.pitch);
    const N = 6;
    let grad;
    if (L.mode === 0) {
      const [cx, cy] = px(L.fx, L.fy);
      const [hx, hy] = px(L.fx + Math.cos(L.lightA) * L.R * 0.45, L.fy + Math.sin(L.lightA) * L.R * 0.45);
      grad = (id, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${f12(L.R * H)}" fx="${hx}" fy="${hy}">${stops}</radialGradient>`;
    } else {
      const [x1, y1] = px(L.C[0], L.C[1]);
      const [x2, y2] = px(L.far[0], L.far[1]);
      grad = (id, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
    }
    let defs = "", body = "";
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N;
      let a = L.mode === 0 ? sub ? 0.1 + 0.85 * t : 0.85 - 0.6 * t : Math.max(0, (t - 0.15) / 0.85) * (sub ? 0.9 : 0.75);
      if (a < 0.04) continue;
      const w = f12(Math.max(0.6, pitch * (prm.minWidth + (prm.maxWidth - prm.minWidth) * a) * 0.9));
      const s2 = i / N, e = (i + 1) / N;
      const stop = (o, v) => `<stop offset="${Math.min(1, Math.max(0, o)).toFixed(3)}" stop-color="${v ? "#fff" : "#000"}"/>`;
      defs += `<pattern id="p${i}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse" patternTransform="rotate(${-prm.angle})"><rect y="${f12((pitch - w) / 2)}" width="${pitch}" height="${w}" fill="${ink}"/></pattern>`;
      defs += grad(`g${i}`, stop(s2 - 2e-3, 0) + stop(s2, 1) + stop(e, 1) + stop(e + 2e-3, 0));
      defs += `<mask id="m${i}"><rect width="${W}" height="${H}" fill="url(#g${i})"/></mask>`;
      body += `<rect width="${W}" height="${H}" fill="url(#p${i})" mask="url(#m${i})"/>`;
    }
    return `${svgUrl2(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`)} center / 100% 100% no-repeat, ${P2.bg}`;
  }
  function holdStill(c, read) {
    let user = false, cur = read();
    const sync = () => user || cur.drift <= 0 ? c.pause() : c.resume();
    sync();
    return {
      pause() {
        user = true;
        sync();
      },
      resume() {
        user = false;
        sync();
      },
      set(next) {
        cur = c.set(next);
        sync();
        return cur;
      },
      setPalette: (p) => c.setPalette(p),
      redraw: () => c.redraw(),
      destroy: () => c.destroy(),
      get canvas() {
        return c.canvas;
      },
      get info() {
        return { ...c.info, still: user || cur.drift <= 0 };
      }
    };
  }
  var effect_default8 = {
    id: "line-engraving",
    name: "Line engraving",
    family: "dither",
    params: params8,
    mount(el, { palette, params: given, seed }) {
      const c = shader(el, {
        frag: frag6,
        schema: params8,
        params: given,
        palette,
        seed,
        uniforms: uniforms6,
        crisp: true,
        maxDpr: 3,
        fps: 30,
        still: 0,
        fallback: fallback5
      });
      return holdStill(c, () => resolveParams(params8, given));
    }
  };

  // ../../../../../.claude/skills/design-taste-frontend/assets/diagrams/diagram.js
  var NS = "http://www.w3.org/2000/svg";
  var HERE = "file:///taste-kit/assets/x/";
  var ICON_BASE = new URL("../icons/", HERE).href;
  var clamp4 = (v, a, b) => Math.max(a, Math.min(b, v));
  var ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp4(u, 0, 1));
  var unease = (y) => Math.acos(1 - 2 * clamp4(y, 0, 1)) / Math.PI;
  var r1 = (v) => Math.round(v * 10) / 10;
  var reducedMQ = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var phoneMQ = typeof matchMedia === "function" ? matchMedia("(max-width: 639px)") : { matches: false };
  var uid = 0;
  var kindOther = () => {
    if (typeof document === "undefined") return false;
    const m = document.querySelector('meta[name="site-kind"]');
    return document.documentElement.dataset.type === "place" || !!m && m.content.trim().toLowerCase() === "other";
  };
  function h(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var iconCache = /* @__PURE__ */ new Map();
  var cleanName = (n) => String(n).toLowerCase().replace(/[^a-z0-9._-]/g, "");
  function iconSource(spec, base) {
    const m = /^([a-z]+):(.+)$/.exec(spec);
    if (!m && /[/.]/.test(spec)) return { set: "url", urls: [new URL(spec, document.baseURI).href] };
    if (!m) return { set: "app", urls: [base + cleanName(spec) + ".svg"] };
    const [, set, raw] = m, name = cleanName(raw);
    if (set === "ui") return { set, urls: [base + "ui-" + name + ".svg"] };
    const short = name.replace(/^(file-type-|default-)/, "").replace(/-icon$/, "");
    return { set: "app", urls: [.../* @__PURE__ */ new Set([base + name + ".svg", base + short + ".svg"])] };
  }
  var missing = /* @__PURE__ */ new Map();
  var missingT = 0;
  function relOut(base) {
    try {
      const b = new URL(base), d = new URL(".", document.baseURI);
      if (b.origin !== d.origin) return base;
      const bs = b.pathname.split("/").filter(Boolean), ds = d.pathname.split("/").filter(Boolean);
      let i = 0;
      while (i < bs.length && i < ds.length && bs[i] === ds[i]) i++;
      return [...ds.slice(i).map(() => ".."), ...bs.slice(i)].join("/") || ".";
    } catch {
      return "assets/icons";
    }
  }
  function reportMissing(spec, base) {
    if (!missing.has(base)) missing.set(base, /* @__PURE__ */ new Set());
    missing.get(base).add(spec);
    clearTimeout(missingT);
    missingT = setTimeout(() => {
      for (const [b, ids] of missing) {
        if (!ids.size) continue;
        const list = [...ids].join(" ");
        console.error(`diagram.js: ${ids.size} icon${ids.size > 1 ? "s are" : " is"} not in ${b} and show${ids.size > 1 ? "" : "s"} as a letter: ${list}
Fetch ${ids.size > 1 ? "them" : "it"} from the site root:  node <skill>/scripts/icons.mjs fetch ${list} --out ${relOut(b)}   (or: icons.mjs scan <page.html> --out ${relOut(b)})`);
        ids.clear();
      }
    }, 600);
  }
  function loadIcon(spec, base) {
    const key = base + "|" + spec;
    if (iconCache.has(key)) return iconCache.get(key);
    const src = iconSource(spec, base);
    const p = (async () => {
      for (const url of src.urls) {
        if (/\.(png|jpe?g|webp|avif)(\?|$)/i.test(url)) return { img: url };
        try {
          const r = await fetch(url);
          if (r.ok) {
            const t = await r.text();
            if (/<svg[\s>]/i.test(t)) return { ...src, svg: t };
          }
        } catch {
        }
      }
      if (location.protocol === "file:" && src.set !== "ui") return { img: src.urls[0] };
      reportMissing(spec, base);
      return null;
    })();
    iconCache.set(key, p);
    return p;
  }
  var lum = (hex) => {
    let x = hex.replace("#", "");
    if (x.length === 3) x = x.split("").map((c) => c + c).join("");
    const v = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  function inkify(body) {
    const fills = body.match(/fill="#[0-9a-fA-F]{3,6}"/g) || [];
    const hasWhite = /fill="(#fff|#ffffff|white)"/i.test(body) || fills.some((f) => lum(f.slice(6, -1)) > 0.85);
    if (hasWhite) return body;
    return body.replace(/fill="(#[0-9a-fA-F]{3,6})"/g, (all, c) => lum(c) < 0.05 ? 'fill="currentColor"' : all);
  }
  var rgbOf = (c) => {
    let x = String(c).trim().toLowerCase().replace("#", "");
    if (!/^[0-9a-f]{3,8}$/.test(x)) return null;
    if (x.length <= 4) x = x.slice(0, 3).split("").map((k) => k + k).join("");
    return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
  };
  var COLOUR_RE = /(fill|stroke|stop-color)(\s*=\s*"|\s*:\s*)(#[0-9a-f]{3,8})/gi;
  function monoMark(body) {
    return body.replace(COLOUR_RE, (all, prop, eq, hex) => {
      const c = rgbOf(hex);
      const paper = c && Math.min(...c) >= 235;
      if (paper && prop.toLowerCase() === "fill" && eq.includes("=")) return `style="fill:var(--dg-node)" data-p${eq}${hex}`;
      return `${prop}${eq}${paper ? hex : "currentColor"}`;
    });
  }
  var iconMeta = /* @__PURE__ */ new Map();
  var letter = (span, text) => {
    span.classList.add("dg-ic--text", "dg-ic--missing");
    span.textContent = (text || "?").trim().slice(0, 1).toUpperCase();
  };
  function putIcon(span, spec, color2, fallbackText, base, onWide) {
    if (!spec) {
      span.remove();
      return;
    }
    span.dataset.icon = spec;
    if (spec.startsWith("text:")) {
      span.classList.add("dg-ic--text");
      span.textContent = spec.slice(5, 7);
      return;
    }
    const key = (base || ICON_BASE) + "|" + spec;
    if (iconMeta.get(key)?.wide) span.classList.add("dg-ic--wide");
    loadIcon(spec, base || ICON_BASE).then((d) => {
      if (!d) return letter(span, fallbackText);
      if (d.img) {
        const im = h("img", "", span);
        im.src = d.img;
        im.alt = "";
        im.decoding = "async";
        im.draggable = false;
        im.onerror = () => {
          im.remove();
          letter(span, fallbackText);
        };
        return;
      }
      const id = "dgi" + ++uid;
      let t = d.svg.replace(/<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<title>[\s\S]*?<\/title>|<script[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+="[^"]*"/gi, "").replace(/\sid="([^"]+)"/g, ` id="$1-${id}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${id})`).replace(/href="#([^"]+)"/g, `href="#$1-${id}"`);
      const tag = (t.match(/<svg\b[^>]*\sdata-ic="([a-z]+)"/i) || [])[1] || "";
      if (d.set === "ui") t = t.replace(/stroke-width="2"/g, 'stroke-width="1.75"');
      else if (tag === "violet") {
        t = /<svg\b[^>]*\sfill="#/i.test(t) ? t.replace(/(<svg\b[^>]*\sfill=")#[0-9a-f]{3,8}"/i, '$1currentColor"') : monoMark(t);
        span.classList.add("dg-ic--mono");
      } else if (tag === "ink" || !tag) t = inkify(t);
      if (color2 && /<svg\b[^>]*\sfill="#/i.test(t) && /^#[0-9a-f]{3,6}$/i.test(color2.trim())) t = t.replace(/(<svg\b[^>]*\sfill=")#[0-9a-f]{3,8}"/i, `$1${color2.trim()}"`);
      span.innerHTML = t;
      const svg = span.querySelector("svg");
      if (!svg) return letter(span, fallbackText);
      const w = svg.getAttribute("width"), hh = svg.getAttribute("height");
      if (!svg.hasAttribute("viewBox") && w && hh) svg.setAttribute("viewBox", `0 0 ${parseFloat(w)} ${parseFloat(hh)}`);
      svg.removeAttribute("width");
      svg.removeAttribute("height");
      svg.removeAttribute("class");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      const vb = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
      const wide = vb.length === 4 && vb[3] > 0 && vb[2] / vb[3] > 1.8;
      if (wide && !span.classList.contains("dg-ic--wide")) {
        iconMeta.set(key, { wide: true });
        span.classList.add("dg-ic--wide");
        if (onWide) onWide();
      }
    });
  }
  var NODE_FIELDS = ["label", "sub", "meta", "icon", "color", "kind", "kindCompact", "tone", "done", "rows", "at", "atCompact", "cap"];
  function normalise(spec) {
    const nodes = /* @__PURE__ */ new Map();
    const used = /* @__PURE__ */ new Set();
    const slug = (t) => String(t || "n").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "n";
    function add(raw, role, parent) {
      if (raw == null) return null;
      const n = typeof raw === "string" ? { label: raw } : { ...raw };
      let id = n.id || slug(n.label);
      while (used.has(id)) id += "-";
      used.add(id);
      const node = { id, role, parent: parent || null, kids: [] };
      for (const k of NODE_FIELDS) if (n[k] !== void 0) node[k] = n[k];
      nodes.set(id, node);
      if (parent) nodes.get(parent).kids.push(id);
      return node;
    }
    const arr = (v) => v == null ? [] : Array.isArray(v) ? v : [v];
    const L = spec.layout || "free";
    const m = { layout: L, nodes };
    if (L === "hub" || L === "ring") {
      m.center = add(spec.center, "core").id;
      m.spokes = arr(spec.spokes || spec.ring).map((sp) => {
        const n = add(sp, "spoke");
        for (const c of arr(sp && sp.children)) add(c, "child", n.id);
        return n.id;
      });
    } else if (L === "tree") {
      const walk = (raw, parent, depth) => {
        const n = add(raw, depth === 0 ? "root" : depth === 1 ? "branch" : "leaf", parent);
        for (const c of arr(raw && raw.children)) walk(c, n.id, depth + 1);
        return n.id;
      };
      m.root = walk(spec.root, null, 0);
    } else if (L === "lanes") {
      m.inputs = arr(spec.input).map((n) => add(n, "input").id);
      m.core = add(spec.core, "core").id;
      m.lanes = arr(spec.lanes).map((l) => arr(l).map((n) => add(n, "lane").id));
      m.output = spec.output ? add(spec.output, "output").id : null;
    } else if (L === "fanin" || L === "bowtie") {
      m.sources = arr(spec.sources).map((n) => add(n, "source").id);
      const tg = spec.target || spec.core;
      m.target = add(tg, tg && tg.kind ? "node" : "core").id;
      if (L === "bowtie" || spec.targets) {
        m.layout = "bowtie";
        m.targets = arr(spec.targets).map((n) => add(n, "dest").id);
      } else m.then = arr(spec.then).map((n) => add(n, "node").id);
    } else if (L === "sync") {
      m.left = add(spec.left, "system").id;
      m.link = add(spec.link || { label: "Sync", icon: "ui:refresh-cw" }, "link").id;
      m.right = add(spec.right, "system").id;
    } else if (L === "timeline") {
      m.steps = arr(spec.steps).map((n) => add(n, "step").id);
    } else if (L === "grid") {
      m.group = add({ label: spec.group || "", kind: "group" }, "group").id;
      m.tiles = arr(spec.sources).map((n) => add(n, "tile", m.group).id);
      m.stages = arr(spec.stages).map((n) => add(n, "stage").id);
      m.output = spec.output ? add(spec.output, "stage").id : null;
    } else {
      m.layout = "free";
      for (const n of arr(spec.nodes)) add(n, n.role || "node");
      m.edges = arr(spec.edges).map((e) => typeof e === "string" ? { from: e.split(">")[0], to: e.split(">")[1] } : Array.isArray(e) ? { from: e[0], to: e[1] } : e);
      m.shots = spec.shots || null;
    }
    return m;
  }
  function kindOf(n, ctx) {
    const { tier, L, level, mind } = ctx;
    if (tier === "c" && n.kindCompact) return n.kindCompact;
    if (n.kind) return n.kind;
    const icon = !!n.icon;
    if (ctx.outline) return n.role === "core" ? "core-pill" : "pill";
    if (L === "ring" && n.role === "spoke") return icon ? "disc" : "pill";
    const hubKids = L === "hub" && n.role === "spoke" && n.kids.length;
    if (hubKids && (tier === "c" || level >= 1) && icon) return "tile";
    switch (n.role) {
      // a core without an icon is a pill with its name, never a letter in a tile
      // (in a radial web too: the pill carries its name inside, where a caption under a tile would lie on the rays)
      // a crowded mind map (the tight try) takes the icon tile with its name below, to give its sides room
      case "core":
        return !icon || (L === "hub" || L === "ring") && tier !== "c" && !(mind && ctx.tight) ? "core-pill" : "core";
      case "system":
        return "system";
      case "group":
        return "group";
      case "link":
        return "chip";
      case "step":
        return icon ? "tile" : "step";
      case "tile":
        return "gtile";
      // a branch's leaves: pills in a mind map; in a radial web an icon leaf is a small tile, the rest dots
      case "child":
        return ctx.radial && icon && level < 2 ? "tile" : tier === "c" || level >= 1 || !mind ? "dot" : "pill";
      default:
        if (tier === "c") return icon && ["spoke", "source", "dest", "lane", "input", "output"].includes(n.role) ? "tile" : "pill";
        return tier === "l" && n.sub ? "card" : "pill";
    }
  }
  var CAPS = { lanes: true, timeline: true, grid: false, fanin: false, bowtie: false, hub: false, ring: false, tree: false, free: true, sync: false };
  var CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6.2 5 8.2 9 3.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function makeNode(n, kind, ctx, layer, reg) {
    const { tier, L } = ctx;
    const el = h("div", `dg-node dg-node--${kind}`, layer);
    el.dataset.id = n.id;
    const isCore = kind === "core" || kind === "core-pill";
    const tone = n.tone || (isCore ? ctx.coreTone || "ink" : null);
    if (tone === "accent") el.classList.add("is-accent");
    else if (tone === "ink") el.classList.add("is-ink");
    const ic = (cls) => {
      const sp = h("span", "dg-ic" + (cls ? " " + cls : ""), null);
      putIcon(sp, n.icon, n.color, n.label, ctx.iconBase, ctx.relayout);
      return sp;
    };
    const label = n.label || "";
    const status = () => {
      if (n.done) h("span", "dg-st", el).innerHTML = CHECK;
    };
    if (kind === "pill" || kind === "core-pill" || kind === "chip") {
      if (n.icon) el.appendChild(ic());
      h("span", "dg-label", el, label);
      if (n.meta && tier !== "c" && kind !== "chip") h("span", "dg-meta", el, n.meta);
      if (kind === "pill") status();
    } else if (kind === "card") {
      const logo = h("span", "dg-logo", el);
      if (n.icon) logo.appendChild(ic());
      else logo.remove();
      const txt = h("span", "dg-txt", el);
      h("span", "dg-label", txt, label);
      if (n.sub) h("span", "dg-sub", txt, n.sub);
      if (n.meta) h("span", "dg-meta", el, n.meta);
      status();
    } else if (kind === "tile" || kind === "disc" || kind === "core" || kind === "gtile") {
      if (n.icon) el.appendChild(ic());
      else h("span", "dg-ic dg-ic--text", el, label.slice(0, 1).toUpperCase());
      const wantsCap = kind === "core" ? !!label && n.cap !== false && !(tier === "c" && (L === "hub" || L === "ring")) : kind === "disc" ? n.cap === true || n.cap !== false && ctx.ringLabels : n.cap === true || n.cap !== false && kind === "tile" && (tier === "c" && ctx.caps || n.role === "step");
      if (wantsCap && label) {
        const cap = h("span", kind === "core" ? "dg-cap dg-cap--in" : "dg-cap", el);
        h("span", "dg-cap__l", cap, label);
        if (n.role === "step" && n.sub) h("span", "dg-cap__s", cap, n.sub);
      }
    } else if (kind === "step" || kind === "dot") {
      h("i", "dg-dot", el).innerHTML = kind === "step" ? CHECK : "";
      if (kind === "dot" && ctx.mind && n.role === "child") el.classList.add("dg-node--side");
      if (label && (kind === "step" || n.cap || kind === "dot" && ctx.mind)) {
        const cap = h("span", "dg-cap", el);
        h("span", "dg-cap__l", cap, label);
        if (n.sub) h("span", "dg-cap__s", cap, n.sub);
      }
    } else if (kind === "system") {
      const head2 = h("div", "dg-sys__head", el);
      if (n.icon) head2.appendChild(ic());
      h("span", "dg-label", head2, label);
      if (n.meta) h("span", "dg-meta", head2, n.meta);
      const rows = (n.rows || []).slice(0, tier === "c" ? 2 : 4);
      rows.forEach((r, i) => {
        const row = h("div", "dg-row", el);
        const rr = typeof r === "string" ? { label: r } : r;
        h("span", "dg-row__l", row, rr.label || "");
        if (rr.meta) h("span", "dg-meta", row, rr.meta);
        reg.set(`${n.id}#${i}`, row);
      });
    } else if (kind === "group") {
      if (label) h("span", "dg-group__label", el, label);
      h("div", "dg-group__grid", el);
    }
    if ((n.done || n.role === "step") && ["tile", "disc", "core", "gtile", "system"].includes(kind)) h("span", "dg-check", el).innerHTML = CHECK;
    if (ctx.level >= 1) el.querySelectorAll(".dg-meta, .dg-sub").forEach((x) => {
      if (!x.closest(".dg-row, .dg-sys__head")) x.remove();
    });
    reg.set(n.id, el);
    return el;
  }
  var CAPGAP = 6;
  function geo(n, el) {
    const cap = el.querySelector(":scope > .dg-cap:not(.dg-cap--in)");
    const side = el.classList.contains("dg-node--side");
    const g = { id: n.id, el, w: el.offsetWidth, h: el.offsetHeight, capW: 0, capH: 0, capB: 0, side, round: el.matches(".dg-node--step, .dg-node--dot, .dg-node--disc") };
    if (cap) {
      g.capW = cap.offsetWidth;
      g.capH = cap.offsetHeight;
      if (!side) g.capB = CAPGAP + g.capH;
    }
    g.x = 0;
    g.y = 0;
    return g;
  }
  function spread(sizes, a, b, gmin = 8, gmax = Infinity) {
    const n = sizes.length;
    if (!n) return [];
    const tot = sizes.reduce((x, y) => x + y, 0);
    const gap = n > 1 ? clamp4((b - a - tot) / (n - 1), gmin, gmax) : 0;
    let p = a + (b - a - (tot + gap * (n - 1))) / 2;
    return sizes.map((sz) => {
      const c = p + sz / 2;
      p += sz + gap;
      return c;
    });
  }
  function axesOf(B) {
    const v = B.vert;
    return {
      v,
      M: v ? B.H : B.W,
      C: v ? B.W : B.H,
      ax: v ? "y" : "x",
      // main and cross extents of a node's box with its caption
      mE: (g) => v ? g.h + g.capB : Math.max(g.w, g.capW),
      cE: (g) => v ? Math.max(g.w, g.side ? 0 : g.capW) + (g.side ? CAPGAP + 4 + g.capW : 0) : g.h + g.capB,
      // place a node by its box centre on the main axis and its box-and-caption centre on the cross axis.
      // In a row that runs sideways a column lines up on the side its lines meet: align "start" (the
      // left edges, for nodes lines come into) or "end" (the right edges, for nodes lines leave), in a
      // column `col` wide
      put(g, u, c, crossIsBox, align, col) {
        if (v) {
          g.x = c;
          g.y = u - g.capB / 2;
        } else {
          g.x = u;
          g.y = crossIsBox ? c : c - g.capB / 2;
        }
        if (v && g.side) g.x = c - (CAPGAP + 4 + g.capW) / 2;
        if (!v && align && col) {
          const bw = Math.max(g.w, g.capW);
          g.x = align === "start" ? u - col / 2 + bw / 2 : u + col / 2 - bw / 2;
        }
      }
    };
  }
  var portOut = (g, ax) => ax === "x" ? [g.x + g.w / 2, g.y] : [g.x, g.y + g.h / 2 + (g.side ? 0 : g.capB)];
  var portIn = (g, ax) => ax === "x" ? [g.x - g.w / 2, g.y] : [g.x, g.y - g.h / 2];
  function rayPort(g, ang, extra = 0) {
    const c = Math.cos(ang), sn = Math.sin(ang);
    if (g.round) {
      const r = g.w / 2 + extra;
      return [g.x + c * r, g.y + sn * r];
    }
    const hw = g.w / 2 + extra, hh = g.h / 2 + extra;
    const t = Math.min(Math.abs(c) > 1e-6 ? hw / Math.abs(c) : 1e9, Math.abs(sn) > 1e-6 ? hh / Math.abs(sn) : 1e9);
    return [g.x + c * t, g.y + sn * t];
  }
  var P = (p) => `${r1(p[0])} ${r1(p[1])}`;
  function pLine(a, b) {
    return `M${P(a)}L${P(b)}`;
  }
  function pCurve(a, b, ax) {
    const d = ax === "x" ? b[0] - a[0] : b[1] - a[1];
    if (Math.abs(ax === "x" ? b[1] - a[1] : b[0] - a[0]) < 0.75) return pLine(a, b);
    const k = Math.max(12, Math.abs(d) * 0.5) * Math.sign(d || 1);
    return ax === "x" ? `M${P(a)}C${r1(a[0] + k)} ${r1(a[1])} ${r1(b[0] - k)} ${r1(b[1])} ${P(b)}` : `M${P(a)}C${r1(a[0])} ${r1(a[1] + k)} ${r1(b[0])} ${r1(b[1] - k)} ${P(b)}`;
  }
  function pElbow(a, b, ax, r = 12, bus) {
    if (ax === "y") {
      const flip = (q) => [q[1], q[0]];
      return pElbow(flip(a), flip(b), "x", r, bus).replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => `${y} ${x}`);
    }
    const dy = b[1] - a[1];
    if (Math.abs(dy) < 0.75) return pLine(a, b);
    const bx = bus == null ? (a[0] + b[0]) / 2 : bus;
    const sg = Math.sign(dy), sx = Math.sign(b[0] - a[0]) || 1;
    const rr = Math.max(0, Math.min(r, Math.abs(dy) / 2, Math.abs(bx - a[0]), Math.abs(b[0] - bx)));
    return `M${P(a)}L${r1(bx - sx * rr)} ${r1(a[1])}Q${r1(bx)} ${r1(a[1])} ${r1(bx)} ${r1(a[1] + sg * rr)}L${r1(bx)} ${r1(b[1] - sg * rr)}Q${r1(bx)} ${r1(b[1])} ${r1(bx + sx * rr)} ${r1(b[1])}L${P(b)}`;
  }
  function joint(curve, a, b, ax, bus, r) {
    return curve === "elbow" ? pElbow(a, b, ax, r, bus) : curve === "line" ? pLine(a, b) : pCurve(a, b, ax);
  }
  function outline(B, G, root, kids, E) {
    const rows = [];
    const walk = (id, d) => {
      rows.push([id, d]);
      kids(id).forEach((c) => walk(c, d + 1));
    };
    walk(root, 0);
    const rootH = Math.max(G[root].h + 8, 28);
    const rowMin = Math.max(28, ...rows.slice(1).map(([id]) => G[id].h + 4));
    const rowH = clamp4((B.H - 2 * B.pad - rootH) / Math.max(1, rows.length - 1), rowMin, Math.max(rowMin, 42));
    const indent = B.tier === "c" ? 20 : 26;
    const widest = Math.max(...rows.map(([id, d]) => d * indent + G[id].w));
    const x0 = Math.max(B.pad, (B.W - widest) / 2);
    const y0 = (B.H - rootH - rowH * (rows.length - 1)) / 2;
    rows.forEach(([id, d], i) => {
      const g = G[id];
      g.x = x0 + d * indent + g.w / 2;
      g.y = i ? y0 + rootH + rowH * (i - 0.5) : y0 + rootH / 2 - 4;
    });
    const link = (a, b) => {
      const pa = G[a], pb = G[b];
      const tx = pa.x - pa.w / 2 + Math.min(14, pa.w / 2);
      const st = [tx, pa.y + pa.h / 2], en = [pb.x - pb.w / 2, pb.y];
      const r = Math.min(8, (en[1] - st[1]) / 2, en[0] - tx);
      return E.push({ from: a, to: b, d: `M${P(st)}L${r1(tx)} ${r1(en[1] - r)}Q${r1(tx)} ${r1(en[1])} ${r1(tx + r)} ${r1(en[1])}L${P(en)}` }) - 1;
    };
    return kids(root).map((b) => ({ head: link(root, b), tail: kids(b).map((l) => link(b, l)) }));
  }
  var LAYOUTS = {
    lanes(m, B, G, A) {
      const ins = m.inputs.map((id) => G[id]), core = G[m.core], out = m.output ? G[m.output] : null;
      const depth = Math.max(1, ...m.lanes.map((l) => l.length));
      const cols = [ins, [core]];
      for (let d = 0; d < depth; d++) cols.push(m.lanes.map((l) => G[l[d]]).filter(Boolean));
      if (out) cols.push([out]);
      const colW = cols.map((c) => Math.max(...c.map(A.mE)));
      const us = spread(colW, B.pad, A.M - B.pad, 24, B.gapMax);
      const mid = A.C / 2;
      const ic = spread(ins.map(A.cE), B.pad, A.C - B.pad, 8, 20);
      ins.forEach((g, i) => A.put(g, us[0], ins.length > 1 ? ic[i] : mid, ins.length === 1, "end", colW[0]));
      A.put(core, us[1], mid, true);
      const lc = spread(m.lanes.map((l) => Math.max(...l.map((id) => A.cE(G[id])))), B.pad, A.C - B.pad, B.tier === "c" ? 6 : 10, B.tier === "l" ? 56 : 36);
      m.lanes.forEach((l, i) => l.forEach((id, d) => A.put(G[id], us[2 + d], lc[i], false, "start", colW[2 + d])));
      if (out) A.put(out, us[us.length - 1], mid, true);
      const E = [], ax = A.ax, curve = B.curve || "elbow";
      const eIn = ins.map((g) => E.push({ from: g.id, to: core.id, d: joint("curve", portOut(g, ax), portIn(core, ax), ax) }) - 1);
      const coreOut = portOut(core, ax);
      const firstIn = portIn(G[m.lanes[0][0]], ax);
      const bus = ax === "x" ? (coreOut[0] + firstIn[0]) / 2 : (coreOut[1] + firstIn[1]) / 2;
      const eSplit = m.lanes.map((l) => E.push({ from: core.id, to: l[0], d: joint(curve, coreOut, portIn(G[l[0]], ax), ax, bus, B.tier === "c" ? 8 : 12) }) - 1);
      const eChain = [];
      for (let d = 1; d < depth; d++) eChain.push(m.lanes.filter((l) => l[d]).map((l) => E.push({ from: l[d - 1], to: l[d], d: pLine(portOut(G[l[d - 1]], ax), portIn(G[l[d]], ax)) }) - 1));
      let eJoin = [];
      if (out) {
        const oi = portIn(out, ax);
        const lastOuts = m.lanes.map((l) => portOut(G[l[l.length - 1]], ax));
        const far = Math.max(...lastOuts.map((p) => ax === "x" ? p[0] : p[1]));
        const jb = (far + (ax === "x" ? oi[0] : oi[1])) / 2;
        eJoin = m.lanes.map((l, i) => E.push({ from: l[l.length - 1], to: out.id, d: joint(curve, lastOuts[i], oi, ax, jb, B.tier === "c" ? 8 : 12) }) - 1);
      }
      const marks = (id) => m.nodes.get(id).done ? { mark: true } : null;
      return {
        edges: E,
        program(Pr) {
          Pr.step(eIn, 0.25);
          Pr.step(eSplit.map((e) => [e, 1, marks(E[e].to)]), 0.14);
          eChain.forEach((ch) => Pr.step(ch.map((e) => [e, 1, marks(E[e].to)]), 0.14));
          if (eJoin.length) Pr.step(eJoin.map((e) => [e, 1, marks(E[e].to)]), 0.1);
        }
      };
    },
    fanin(m, B, G, A) {
      const src = m.sources.map((id) => G[id]), tg = G[m.target], then = m.then.map((id) => G[id]);
      const cols = [src, [tg], ...then.map((g) => [g])];
      const colW = cols.map((c) => Math.max(...c.map(A.mE)));
      const us = spread(colW, B.pad, A.M - B.pad, 32, B.gapMax);
      const cs = spread(src.map(A.cE), B.pad, A.C - B.pad, 6, B.tier === "l" ? 18 : 12);
      src.forEach((g, i) => A.put(g, us[0], cs[i], false, "end", colW[0]));
      A.put(tg, us[1], A.C / 2, true);
      then.forEach((g, i) => A.put(g, us[2 + i], A.C / 2, true));
      const E = [], ax = A.ax;
      const tin = portIn(tg, ax);
      const eSrc = src.map((g) => E.push({ from: g.id, to: tg.id, d: pCurve(portOut(g, ax), tin, ax) }) - 1);
      const eThen = then.map((g, i) => E.push({ from: (i ? then[i - 1] : tg).id, to: g.id, d: pLine(portOut(i ? then[i - 1] : tg, ax), portIn(g, ax)) }) - 1);
      return {
        edges: E,
        program(Pr) {
          const n = eSrc.length, order = [];
          for (let k = 0; k < n; k++) order.push((k * (n > 4 ? 3 : 1) + (n > 4 && n % 3 === 0 ? Math.floor(k / (n / 3)) : 0)) % n);
          const seen = /* @__PURE__ */ new Set(), ord = order.filter((i) => !seen.has(i) && seen.add(i));
          for (let i = 0; i < n; i++) if (!seen.has(i)) ord.push(i);
          let last = Pr.t;
          ord.forEach((i, k) => {
            last = Math.max(last, Pr.fire(eSrc[i], Pr.t + k * 0.42));
          });
          Pr.t = last + 0.3;
          eThen.forEach((e) => Pr.step([e]));
        }
      };
    },
    // many into one and out to many: each source in turn reaches the core, which answers two destinations
    bowtie(m, B, G, A) {
      const src = m.sources.map((id) => G[id]), core = G[m.target], dst = m.targets.map((id) => G[id]);
      const colW = [Math.max(...src.map(A.mE)), A.mE(core), Math.max(...dst.map(A.mE))];
      const us = spread(colW, B.pad, A.M - B.pad, 36, B.gapMax * 1.15);
      const gm = B.tier === "c" ? 6 : 8, gx = B.tier === "l" ? 20 : 14;
      const cs = spread(src.map(A.cE), B.pad, A.C - B.pad, gm, gx);
      const ct = spread(dst.map(A.cE), B.pad, A.C - B.pad, gm, gx);
      src.forEach((g, i) => A.put(g, us[0], cs[i], false, "end", colW[0]));
      A.put(core, us[1], A.C / 2, true);
      dst.forEach((g, i) => A.put(g, us[2], ct[i], false, "start", colW[2]));
      const E = [], ax = A.ax;
      const cin = portIn(core, ax), cout = portOut(core, ax);
      const eS = src.map((g) => E.push({ from: g.id, to: core.id, d: pCurve(portOut(g, ax), cin, ax) }) - 1);
      const eD = dst.map((g) => E.push({ from: core.id, to: g.id, d: pCurve(cout, portIn(g, ax), ax) }) - 1);
      return {
        edges: E,
        program(Pr) {
          const n = eS.length, k = eD.length;
          const shots = Math.min(Math.max(n, 3), 4);
          for (let i = 0; i < shots; i++) {
            Pr.step([eS[(i * (n > 3 ? 2 : 1) + (n > 3 && i >= Math.ceil(shots / 2) ? 1 : 0)) % n]], 0, 0.06);
            const a = i * 2 % k, b = (i * 2 + 1 + Math.floor(k / 2)) % k;
            Pr.step((a === b ? [eD[a]] : [eD[a], eD[b]]).map((e) => [e, 1, m.nodes.get(E[e].to).done ? { mark: true } : null]), 0.14, 0.4);
          }
        }
      };
    },
    tree(m, B, G, A) {
      const kids = (id) => m.nodes.get(id).kids;
      const E = [], branches = [];
      if (!B.vert) {
        const levels = [];
        const leaves = [];
        const walk = (id, d) => {
          (levels[d] = levels[d] || []).push(id);
          const k = kids(id);
          if (!k.length) leaves.push(id);
          k.forEach((c) => walk(c, d + 1));
        };
        walk(m.root, 0);
        const colW = levels.map((l) => Math.max(...l.map((id) => A.mE(G[id]))));
        const us = spread(colW, B.pad, A.M - B.pad, 28, B.gapMax);
        const cs = spread(leaves.map((id) => A.cE(G[id])), B.pad, A.C - B.pad, 6, B.tier === "l" ? 22 : 14);
        leaves.forEach((id, i) => {
          G[id].cc = cs[i];
        });
        const place = (id, d) => {
          const k = kids(id);
          k.forEach((c2) => place(c2, d + 1));
          const c = k.length ? k.reduce((a, c2) => a + G[c2].y, 0) / k.length : G[id].cc;
          A.put(G[id], us[d], c, !!k.length, d ? "start" : "end", colW[d]);
        };
        place(m.root, 0);
        const link = (a, b) => E.push({ from: a, to: b, d: joint(B.curve || "curve", portOut(G[a], "x"), portIn(G[b], "x"), "x", null, 12) }) - 1;
        kids(m.root).forEach((b) => branches.push({ head: link(m.root, b), tail: kids(b).map((l) => link(b, l)), deep: [] }));
      } else {
        outline(B, G, m.root, kids, E).forEach((b) => branches.push(b));
      }
      const marks = (e) => m.nodes.get(E[e].to).done ? { mark: true } : null;
      return {
        edges: E,
        program(Pr) {
          Pr.ripple(branches.map((br) => () => {
            Pr.step([[br.head, 1, marks(br.head)]]);
            if (br.tail.length) Pr.step(br.tail.map((e) => [e, 1, marks(e)]), 0.12);
          }), 0.3);
        }
      };
    },
    hub(m, B, G, A) {
      if (B.mind) return LAYOUTS.mind(m, B, G, A);
      const hasKids = m.spokes.some((id) => m.nodes.get(id).kids.length);
      if (B.outline) {
        const E2 = [];
        const kidsOf = (id) => id === m.center ? m.spokes : m.nodes.get(id).kids;
        const br = outline(B, G, m.center, kidsOf, E2);
        return { edges: E2, program(Pr) {
          Pr.ripple(br.map((b) => () => {
            Pr.step([b.head]);
            if (b.tail.length) Pr.step(b.tail, 0.12);
          }), 0.26);
        } };
      }
      const c = G[m.center], sp = m.spokes.map((id) => G[id]);
      c.x = B.W / 2;
      c.y = B.H / 2;
      const n = sp.length;
      const allKids = m.spokes.flatMap((id) => m.nodes.get(id).kids.map((k) => G[k]));
      const outer = hasKids ? allKids : sp;
      const ow = Math.max(...outer.map((g) => Math.max(g.w, g.capW))), oh = Math.max(...outer.map((g) => g.h + g.capB));
      const rx = Math.max(40, B.W / 2 - B.pad - ow / 2), ry = Math.max(30, B.H / 2 - B.pad - oh / 2);
      const a0 = -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n) + (B.turn || 0);
      const ang = sp.map((g, i) => a0 + 2 * Math.PI * i / n);
      const spreadOf = (i) => {
        const kk = m.nodes.get(m.spokes[i]).kids;
        const base = Math.min(2 * Math.PI / n * 0.4, 0.66);
        if (kk.length < 2) return base;
        const kw = Math.max(...kk.map((k) => Math.max(G[k].w, G[k].capW)));
        const rl = Math.hypot(rx * Math.cos(ang[i]), ry * Math.sin(ang[i]));
        return clamp4((kw + 14) / Math.max(rl, 1), base, 2 * Math.PI / n / Math.max(1, kk.length - 1) * 0.62);
      };
      let k1 = 1;
      if (hasKids) {
        const gap = (a, ax, ay, b, bx, by) => Math.max(Math.abs(ax - bx) - (a.w + b.w) / 2, Math.abs(ay - by) - (a.h + b.h) / 2);
        const cBox = { w: Math.max(c.w, c.capW), h: c.h + 2 * c.capB };
        let best = -1e9;
        for (let k = 0.4; k <= 0.8; k += 0.02) {
          let worst = 1e9;
          sp.forEach((g, i) => {
            const x = c.x + rx * k * Math.cos(ang[i]), y = c.y + ry * k * Math.sin(ang[i]);
            worst = Math.min(worst, gap(g, x, y, cBox, c.x, c.y));
            const kk = m.nodes.get(g.id).kids;
            kk.forEach((kid, j) => {
              const a = ang[i] + (j - (kk.length - 1) / 2) * spreadOf(i);
              worst = Math.min(worst, gap(g, x, y, G[kid], c.x + rx * Math.cos(a), c.y + ry * Math.sin(a)));
            });
          });
          if (worst > best + 0.5) {
            best = worst;
            k1 = k;
          }
        }
      }
      sp.forEach((g, i) => {
        g.x = c.x + rx * k1 * Math.cos(ang[i]);
        g.y = c.y + ry * k1 * Math.sin(ang[i]) - g.capB / 2;
      });
      const E = [], spokes = [], twigs = [];
      const cv = B.curve || "line";
      const sideOf = (t) => {
        const a = (t % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        return Math.abs(Math.cos(a)) > 0.77 ? "x" : "y";
      };
      const link = (a, b, cls, t0) => {
        const ga = G[a], gb = G[b];
        const t = Math.atan2(gb.y - ga.y, gb.x - ga.x);
        let d;
        if (cv === "line" || cv === "swirl" || ga.id !== c.id || B.radial) {
          const p1 = rayPort(ga, t, ga.id === c.id ? 2 : 0), p2 = rayPort(gb, t + Math.PI);
          if (cv === "swirl") {
            const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2, len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
            d = `M${P(p1)}Q${r1(mx - Math.sin(t) * len * 0.16)} ${r1(my + Math.cos(t) * len * 0.16)} ${P(p2)}`;
          } else d = pLine(p1, p2);
        } else {
          const ax = B.curve === "elbow" ? Math.abs(gb.x - ga.x) > ga.w / 2 + 24 ? "x" : "y" : sideOf(t0 == null ? t : t0);
          const sg = ax === "x" ? Math.sign(gb.x - ga.x) || 1 : Math.sign(gb.y - ga.y) || 1;
          const p1 = ax === "x" ? [ga.x + sg * (ga.w / 2 + 2), ga.y] : [ga.x, ga.y + sg * (ga.h / 2 + 2)];
          const p2 = ax === "x" ? [gb.x - sg * gb.w / 2, gb.y] : [gb.x, gb.y - sg * (gb.h / 2) + (sg < 0 ? gb.capB : 0)];
          d = B.curve === "elbow" ? pElbow(p1, p2, ax, 14) : pCurve(p1, p2, ax);
        }
        return E.push({ from: a, to: b, d, cls }) - 1;
      };
      if (B.web && n > 2) {
        E.push({ track: true, d: `M${r1(c.x + rx * k1)} ${r1(c.y)}A${r1(rx * k1)} ${r1(ry * k1)} 0 1 1 ${r1(c.x - rx * k1)} ${r1(c.y)}A${r1(rx * k1)} ${r1(ry * k1)} 0 1 1 ${r1(c.x + rx * k1)} ${r1(c.y)}`, cls: "track" });
      }
      m.spokes.forEach((id, i) => {
        spokes.push(link(m.center, id, void 0, ang[i]));
        const kk = m.nodes.get(id).kids;
        const spreadA = spreadOf(i);
        twigs.push(kk.map((kid, j) => {
          const a = ang[i] + (j - (kk.length - 1) / 2) * spreadA;
          const g = G[kid];
          g.x = c.x + rx * Math.cos(a);
          g.y = c.y + ry * Math.sin(a) - g.capB / 2;
          return link(id, kid);
        }));
      });
      const mode = B.order || (hasKids ? "branch" : "route");
      return {
        edges: E,
        program(Pr) {
          if (mode === "branch") {
            Pr.ripple(spokes.map((e, i) => () => {
              Pr.step([e]);
              if (twigs[i].length) Pr.step(twigs[i], 0.12);
            }), 0.26);
          } else if (mode === "broadcast") {
            Pr.step(spokes, 0.16);
          } else if (mode === "gather") {
            Pr.step(spokes.map((e) => [e, -1]), 0.3);
          } else {
            const routes = Math.min(n, B.routes || 3), half = Math.floor(n / 2);
            Pr.ripple(Array.from({ length: routes }, (_, k) => () => {
              const a = k % n, b = (a + half) % n;
              Pr.step([[spokes[a], -1]], 0, 0.12);
              Pr.step([spokes[b]]);
            }), 0.5);
          }
        }
      };
    },
    // a hub whose spokes have children, in a wide box: branches out to both sides (a mind map)
    mind(m, B, G, A) {
      const c = G[m.center];
      c.x = B.W / 2;
      c.y = B.H / 2;
      const n = m.spokes.length, half = Math.ceil(n / 2);
      const sides = [{ ids: m.spokes.slice(0, half), dir: 1 }, { ids: m.spokes.slice(half), dir: -1 }];
      const kidsOf = (id) => m.nodes.get(id).kids;
      const bw = (g) => g.w + (g.side ? CAPGAP + 4 + g.capW : 0);
      const E = [], branches = [];
      for (const side of sides) {
        if (!side.ids.length) continue;
        const sw = Math.max(...side.ids.map((id) => G[id].w));
        const kw = Math.max(0, ...side.ids.flatMap((id) => kidsOf(id).map((k) => bw(G[k]))));
        const avail = B.W / 2 - B.pad - c.w / 2;
        const gap = clamp4((avail - sw - kw) / 2, 14, B.tier === "l" ? 120 : 72);
        const inner = B.W / 2 + side.dir * (c.w / 2 + gap);
        const kidIn = inner + side.dir * (sw + gap);
        const items = [];
        side.ids.forEach((id, i) => {
          if (i) items.push({ gap: true });
          const kk = kidsOf(id);
          if (kk.length) kk.forEach((k) => items.push({ id: k, h: G[k].h + 10 }));
          else items.push({ id, h: G[id].h + 10, self: true });
        });
        const ys = spread(items.map((it) => it.gap ? B.tier === "l" ? 22 : 14 : it.h), B.pad, B.H - B.pad, 0, B.tier === "l" ? 30 : 20);
        items.forEach((it, i) => {
          if (!it.gap) it.y = ys[i];
        });
        side.ids.forEach((id) => {
          const g = G[id], kk = kidsOf(id);
          const own = items.filter((it) => kk.includes(it.id) || it.id === id);
          g.y = own.reduce((a, it) => a + it.y, 0) / own.length;
          g.x = inner + side.dir * (g.w / 2);
          kk.forEach((k) => {
            const kg = G[k];
            kg.y = items.find((it) => it.id === k).y;
            kg.x = kidIn + side.dir * (kg.w / 2);
            if (side.dir < 0 && kg.side) kg.el.classList.add("dg-node--side-l");
          });
          const ps = side.dir > 0 ? [c.x + c.w / 2, c.y] : [c.x - c.w / 2, c.y];
          const pi = side.dir > 0 ? [g.x - g.w / 2, g.y] : [g.x + g.w / 2, g.y];
          const head2 = E.push({ from: m.center, to: id, d: pCurve(ps, pi, "x") }) - 1;
          const po = side.dir > 0 ? [g.x + g.w / 2, g.y] : [g.x - g.w / 2, g.y];
          const tail = kk.map((k) => {
            const kg = G[k];
            return E.push({ from: id, to: k, d: pCurve(po, side.dir > 0 ? [kg.x - kg.w / 2, kg.y] : [kg.x + kg.w / 2, kg.y], "x") }) - 1;
          });
          branches.push({ head: head2, tail });
        });
      }
      const half2 = Math.ceil(branches.length / 2), order = [];
      for (let i = 0; i < half2; i++) {
        order.push(branches[i]);
        if (branches[half2 + i]) order.push(branches[half2 + i]);
      }
      return {
        edges: E,
        program(Pr) {
          Pr.ripple(order.map((br) => () => {
            Pr.step([br.head]);
            if (br.tail.length) Pr.step(br.tail, 0.12);
          }), 0.26);
        }
      };
    },
    // an orbit: the satellites (logo discs) sit on a ring round the core, a second ring hugs the core.
    // The light runs along the orbit from one satellite to the next, then in to the core.
    ring(m, B, G, A) {
      const c = G[m.center], sp = m.spokes.map((id) => G[id]), n = sp.length;
      c.x = B.W / 2;
      c.y = B.H / 2;
      const ow = Math.max(...sp.map((g) => Math.max(g.w, g.capW))), oh = Math.max(...sp.map((g) => g.h + g.capB));
      const ry = Math.max(30, B.H / 2 - B.pad - oh / 2);
      const rx = Math.max(40, Math.min(B.W / 2 - B.pad - ow / 2, ry * 1.55));
      const t0 = -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n) + (B.turn || 0);
      const T = sp.map((g, i) => t0 + 2 * Math.PI * i / n);
      const pt = (t, k = 1) => [c.x + rx * k * Math.cos(t), c.y + ry * k * Math.sin(t)];
      sp.forEach((g, i) => {
        [g.x, g.y] = pt(T[i]);
        g.y -= g.capB / 2;
      });
      const ell = (k) => `M${r1(c.x + rx * k)} ${r1(c.y)}A${r1(rx * k)} ${r1(ry * k)} 0 1 1 ${r1(c.x - rx * k)} ${r1(c.y)}A${r1(rx * k)} ${r1(ry * k)} 0 1 1 ${r1(c.x + rx * k)} ${r1(c.y)}`;
      const E = [], arcs = [], spokes = [];
      const kIn = clamp4((Math.max(c.w / 2 * ry / rx, c.h / 2) + (B.tier === "c" ? 14 : 22)) / ry, 0.3, 0.62);
      E.push({ d: ell(1), cls: "track" });
      E.push({ d: ell(kIn), cls: "track" });
      const inside = (g, p, pad) => Math.hypot(p[0] - g.x, p[1] - g.y) < Math.max(g.w, g.h) / 2 + pad;
      const trim = (g, t, dir) => {
        let tt = t;
        for (let i = 0; i < 400 && inside(g, pt(tt), 4); i++) tt += dir * 4e-3;
        return tt;
      };
      for (let i = 0; i < n; i++) {
        const a = sp[i], b = sp[(i + 1) % n];
        const ta = trim(a, T[i], 1), tb = trim(b, T[i] + 2 * Math.PI / n, -1);
        arcs.push(E.push({ from: a.id, to: b.id, arc: true, cls: "ghost", d: `M${P(pt(ta))}A${r1(rx)} ${r1(ry)} 0 ${tb - ta > Math.PI ? 1 : 0} 1 ${P(pt(tb))}` }) - 1);
      }
      sp.forEach((g, i) => {
        const t = Math.atan2(g.y + g.capB / 2 - c.y, g.x - c.x);
        const p1 = pt(T[i], kIn), p2 = rayPort(g, t + Math.PI, 3);
        spokes.push(E.push({ from: c.id, to: g.id, d: pLine(p1, p2), cls: "spoke" }) - 1);
      });
      return {
        edges: E,
        program(Pr) {
          const shots = Math.min(n, B.routes || 3);
          for (let k = 0; k < shots; k++) {
            const i = k * 2 % n, j = (i + 1) % n;
            Pr.step([arcs[i]], 0, 0.04);
            Pr.step([[spokes[j], -1]], 0, 0.5);
          }
        }
      };
    },
    sync(m, B, G, A) {
      const L = G[m.left], C = G[m.link], R = G[m.right];
      const us = spread([L, C, R].map(A.mE), B.pad, A.M - B.pad, 28, B.tier === "l" ? 120 : 64);
      [L, C, R].forEach((g, i) => A.put(g, us[i], A.C / 2, true));
      const ax = A.ax;
      const E = [];
      const eL = E.push({ from: L.id, to: C.id, d: pLine(portOut(L, ax), portIn(C, ax)) }) - 1;
      const eR = E.push({ from: C.id, to: R.id, d: pLine(portOut(C, ax), portIn(R, ax)) }) - 1;
      const rowsL = (m.nodes.get(m.left).rows || []).length, rowsR = (m.nodes.get(m.right).rows || []).length;
      const lim = B.tier === "c" ? 2 : 4;
      return {
        edges: E,
        program(Pr) {
          const shots = Math.max(2, Math.min(4, Math.max(rowsL, rowsR)));
          for (let k = 0; k < shots; k++) {
            if (k % 2 === 0) {
              Pr.step([eL], 0, 0.05);
              Pr.step([[eR, 1, rowsR ? { row: `${m.right}#${(k >> 1) % Math.min(rowsR, lim)}` } : null]]);
            } else {
              Pr.step([[eR, -1]], 0, 0.05);
              Pr.step([[eL, -1, rowsL ? { row: `${m.left}#${((k >> 1) + 1) % Math.min(rowsL, lim)}` } : null]]);
            }
            Pr.wait(0.55);
          }
        }
      };
    },
    timeline(m, B, G, A) {
      const st = m.steps.map((id) => G[id]);
      const E = [];
      if (!B.vert) {
        const us = spread(st.map(A.mE), B.pad, A.M - B.pad, 16, B.gapMax);
        const capB = Math.max(...st.map((g) => g.capB));
        st.forEach((g, i) => {
          g.x = us[i];
          g.y = A.C / 2 - capB / 2;
        });
      } else {
        const us = spread(st.map((g) => Math.max(g.h, g.side ? g.capH : 0)), B.pad, B.H - B.pad, 10, 44);
        const wid = Math.max(...st.map((g) => g.w + (g.side ? CAPGAP + 4 + g.capW : 0)));
        const x0 = Math.max(B.pad, (B.W - wid) / 2);
        st.forEach((g, i) => {
          g.x = x0 + g.w / 2;
          g.y = us[i];
        });
      }
      const ax = A.ax;
      for (let i = 1; i < st.length; i++) E.push({ from: st[i - 1].id, to: st[i].id, d: pLine(portOut(st[i - 1], ax), portIn(st[i], ax)) });
      return {
        edges: E,
        rest: 2.2,
        program(Pr) {
          Pr.ping(st[0].id, { mark: true }).wait(0.55);
          E.forEach((e, i) => Pr.step([[i, 1, { mark: true, keep: true }]], 0, 0.42));
        }
      };
    },
    grid(m, B, G, A) {
      const grp = G[m.group], stg = m.stages.map((id) => G[id]), out = m.output ? G[m.output] : null;
      const chain = [grp, ...stg, ...out ? [out] : []];
      const us = spread(chain.map(A.mE), B.pad, A.M - B.pad, 28, B.gapMax);
      chain.forEach((g, i) => A.put(g, us[i], A.C / 2, true));
      const ax = A.ax, E = [];
      for (let i = 1; i < chain.length; i++) E.push({ from: chain[i - 1].id, to: chain[i].id, d: pLine(portOut(chain[i - 1], ax), portIn(chain[i], ax)) });
      return {
        edges: E,
        program(Pr) {
          const nt = m.tiles.length, shots = Math.min(3, nt);
          for (let k = 0; k < shots; k++) {
            Pr.ping(m.tiles[(k * Math.max(1, Math.floor(nt / shots)) + k) % nt]).wait(0.3);
            E.forEach((e, i) => Pr.step([i], 0, 0.12));
            Pr.wait(0.35);
          }
        }
      };
    },
    free(m, B, G, A) {
      for (const [id, n] of m.nodes) {
        const g = G[id];
        const at = B.tier === "c" && n.atCompact || n.at || [0.5, 0.5];
        g.x = clamp4(at[0] * B.W, B.pad + g.w / 2, B.W - B.pad - g.w / 2);
        g.y = clamp4(at[1] * B.H, B.pad + g.h / 2, B.H - B.pad - g.h / 2 - g.capB);
      }
      const E = m.edges.map((e) => {
        const a = G[e.from], b = G[e.to];
        if (!a || !b) return null;
        const dx = b.x - a.x, dy = b.y - a.y;
        const ax = e.axis || (Math.abs(dx) >= Math.abs(dy) ? "x" : "y");
        const flip = ax === "x" ? dx < 0 : dy < 0;
        const pa = flip ? portIn(a, ax) : portOut(a, ax), pb = flip ? portOut(b, ax) : portIn(b, ax);
        return { from: e.from, to: e.to, d: joint(e.curve || "curve", pa, pb, ax, null, 12), cls: e.idle ? "idle" : e.faint ? "faint" : "" };
      }).filter(Boolean);
      const idx = (a, b) => E.findIndex((e) => e.from === a && e.to === b);
      return {
        edges: E,
        program(Pr) {
          if (m.shots) {
            for (const shot of m.shots) {
              for (const stepList of shot) {
                const list = (Array.isArray(stepList) ? stepList : [stepList]).map((x) => {
                  const [a, b] = String(x).split(">");
                  let e = idx(a, b), dir = 1;
                  if (e < 0) {
                    e = idx(b, a);
                    dir = -1;
                  }
                  const tgt = m.nodes.get(b);
                  return e < 0 ? null : [e, dir, tgt && tgt.done ? { mark: true } : null];
                }).filter(Boolean);
                if (list.length) Pr.step(list, 0.12);
              }
              Pr.wait(0.45);
            }
            return;
          }
          const live = E.map((e, i) => i).filter((i) => E[i].cls !== "idle");
          const into = new Set(live.map((i) => E[i].to));
          let front = [...m.nodes.keys()].filter((id) => !into.has(id));
          const done = /* @__PURE__ */ new Set();
          while (front.length) {
            const step2 = live.filter((i) => front.includes(E[i].from) && !done.has(i));
            if (!step2.length) break;
            step2.forEach((i) => done.add(i));
            Pr.step(step2.map((i) => [i, 1, m.nodes.get(E[i].to).done ? { mark: true } : null]), 0.12);
            front = [...new Set(step2.map((i) => E[i].to))];
          }
        }
      };
    }
  };
  function Program(E, speed) {
    const F = [];
    const Pr = {
      F,
      t: 0.35,
      fire(e, at, dir = 1, extra) {
        const ed = E[e];
        const d = clamp4((ed.len + ed.c) / (205 * speed), 0.55, 2.3);
        const hitT = d * unease(ed.len / (ed.len + ed.c));
        F.push({ e, t0: at, dur: d, dir, hitT, hit: dir > 0 ? ed.to : ed.from, ...extra || {} });
        return at + hitT;
      },
      step(list, stagger = 0.12, dwell = 0.2) {
        let end = Pr.t;
        list.forEach((x, i) => {
          const [e, dir, extra] = Array.isArray(x) ? x : [x, 1, null];
          end = Math.max(end, Pr.fire(e, Pr.t + i * stagger, dir, extra));
        });
        Pr.t = end + dwell;
        return Pr;
      },
      // branches run as a ripple: each starts `gap` after the one before it, while that one is still travelling, so the
      // lines overlap and stay staggered (a hub, a tree) instead of waiting in a queue; the program ends when the last ends
      ripple(fns, gap = 0.24) {
        const t0 = Pr.t;
        let end = t0;
        fns.forEach((fn, k) => {
          Pr.t = t0 + k * gap;
          fn();
          end = Math.max(end, Pr.t);
        });
        Pr.t = end;
        return Pr;
      },
      ping(id, extra) {
        F.push({ e: -1, t0: Pr.t, dur: 0.01, dir: 1, hitT: 0, hit: id, ...extra || {} });
        return Pr;
      },
      wait(sec) {
        Pr.t += sec;
        return Pr;
      }
    };
    return Pr;
  }
  var HIT = 0.95;
  var DECAY = 0.9;
  var Diagram = class {
    constructor(el, spec, opts = {}) {
      this.el = el;
      this.spec = spec || {};
      this.opts = opts;
      this.model = normalise(this.spec);
      this.t = 0;
      this.playing = false;
      this.userPaused = false;
      this.visible = false;
      this.focusId = null;
      this.reg = /* @__PURE__ */ new Map();
      this.cls = { hit: /* @__PURE__ */ new Set(), done: /* @__PURE__ */ new Set() };
      el.classList.add("dg");
      el.dataset.layout = this.model.layout;
      if (!el.hasAttribute("role")) el.setAttribute("role", "img");
      if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", this.spec.alt || this.altText());
      this.cycles = +(el.closest("[data-ui-cycles]")?.dataset.uiCycles || this.spec.cycles || 0);
      this.tick = this.tick.bind(this);
      this.relayout = () => {
        if (this.rq) return;
        this.rq = requestAnimationFrame(() => {
          this.rq = 0;
          if (this.el.isConnected) this.build();
        });
      };
      this.ro = new ResizeObserver(() => this.queue());
      this.ro.observe(el);
      this.io = new IntersectionObserver((es) => {
        this.visible = es[es.length - 1].isIntersecting;
        this.sync();
      }, { threshold: 0.12 });
      this.io.observe(el);
      this.onVis = () => this.sync();
      document.addEventListener("visibilitychange", this.onVis);
      this.onRM = () => {
        this.build();
        this.sync();
      };
      this.bindCard();
      reducedMQ.addEventListener?.("change", this.onRM);
      phoneMQ.addEventListener?.("change", this.onRM);
      if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => {
        if (this.el.isConnected) this.build();
      });
      this.build();
    }
    altText() {
      const labels = [...this.model.nodes.values()].map((n) => n.label).filter(Boolean);
      return labels.length ? `Diagram: ${labels.slice(0, 8).join(", ")}` : "Diagram";
    }
    // how many nodes (with their captions) leave the box or overlap another, as laid out
    problems(G) {
      const o = this.el.getBoundingClientRect();
      const boxes = [];
      for (const id in G) {
        const el = G[id].el;
        const b = el.getBoundingClientRect();
        boxes.push({ id, l: b.left - o.left, t: b.top - o.top, r: b.right - o.left, b: b.bottom - o.top });
        const cap = el.querySelector(":scope > .dg-cap");
        if (cap) {
          const c = cap.getBoundingClientRect();
          boxes.push({ id, l: c.left - o.left, t: c.top - o.top, r: c.right - o.left, b: c.bottom - o.top });
        }
      }
      let n = 0;
      this.extH = boxes.length ? Math.max(...boxes.map((b) => b.b)) - Math.min(...boxes.map((b) => b.t)) : 0;
      for (const b of boxes) if (b.l < -0.5 || b.t < -0.5 || b.r > o.width + 0.5 || b.b > o.height + 0.5) n++;
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.id === b.id) continue;
        if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) n++;
      }
      return n;
    }
    // one still picture instead of a loop: reduced motion, "pulse": "none", a held group
    // ([data-ui-still], as system.js marks every visual but a group's one loop), or a phone (under
    // 640px nothing loops, as in the rest of the system; data-dg-phone="loop" or "phoneLoop": true
    // keeps this one moving)
    get still() {
      const m = this.spec.motion || {};
      const phone2 = phoneMQ.matches && !(this.spec.phoneLoop || this.el.closest('[data-dg-phone="loop"]'));
      return reducedMQ.matches || kindOther() || m.pulse === "none" || phone2 || this.heldByPage && !this.hoverPlay;
    }
    // held by hand: data-dg-still on the element or around it (a diagram card's pulse is its own loop, so data-ui-still,
    // which the page puts on every fragment but a group's one loop, does not hold it)
    get heldByPage() {
      return !!this.el.closest("[data-dg-still]");
    }
    // a held diagram plays while the pointer is on its card: it starts from its still and, after the
    // pointer leaves, runs on to that same moment and rests there, so it never jumps
    bindCard() {
      const host = this.el.closest(".card") || this.el.closest(".frame, .panel") || this.el;
      this.onEnter = (ev) => {
        if (ev.pointerType === "touch" || reducedMQ.matches || phoneMQ.matches || kindOther() || (this.spec.motion || {}).pulse === "none" || this.spec.hoverPlay === false) return;
        if (!this.heldByPage) return this.restart();
        if (!this.hoverPlay) {
          this.hoverPlay = true;
          this.t = this.stillT;
        }
        this.stopAt = null;
        this.el.classList.remove("is-still");
        this.sync();
      };
      this.onFocus = (ev) => {
        if (ev.target.matches && ev.target.matches(":focus-visible")) this.onEnter({ pointerType: "keyboard" });
      };
      this.onLeave = () => {
        if (!this.hoverPlay) return;
        const ph = (this.t % this.T + this.T) % this.T;
        this.stopAt = this.t + (((this.stillT - ph) % this.T + this.T) % this.T || this.T);
      };
      host.addEventListener("pointerenter", this.onEnter);
      host.addEventListener("pointerleave", this.onLeave);
      host.addEventListener("focusin", this.onFocus);
      this.hoverHost = host;
    }
    // the loop starts again from its first beat (pointer or focus entering the card); a loop the visitor paused stays paused,
    // a still (phone, reduced motion) stays a still
    restart() {
      if (this.still || this.userPaused || this.finished || !this.E || !this.E.length) return;
      this.t = 0;
      this.stopAt = null;
      this.render(0);
      if (!this.playing) this.sync();
    }
    // is the ground dark? (the ink is light) - a dark ground takes a stronger halo
    darkGround() {
      const c = (getComputedStyle(this.el).color.match(/[\d.]+/g) || [0, 0, 0]).map(Number);
      return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 > 0.5;
    }
    queue() {
      if (this.q) return;
      this.q = requestAnimationFrame(() => {
        this.q = 0;
        const W = this.el.clientWidth, H = this.el.clientHeight;
        if (Math.abs(W - this.W) > 0.5 || Math.abs(H - this.H) > 0.5) this.build();
      });
    }
    build() {
      const el = this.el, sp = this.spec, m = this.model;
      const fill = getComputedStyle(el).position === "absolute";
      const W0 = el.clientWidth;
      if (!fill && W0) {
        const size = sp.size === "section" ? [1200, 560] : sp.size === "band" ? [560, 220] : Array.isArray(sp.size) ? sp.size : [560, 340];
        const small = sp.sizeCompact || (W0 < 480 ? [6, 5] : null);
        el.style.aspectRatio = small ? `${small[0]} / ${small[1]}` : `${size[0]} / ${size[1]}`;
      }
      const W = el.clientWidth, H = el.clientHeight;
      this.W = W;
      this.H = H;
      if (!W || !H) return;
      const L = m.layout;
      const tier = W < 480 ? "c" : W >= 900 && H >= 380 ? "l" : "n";
      const flowL = ["lanes", "fanin", "bowtie", "tree", "grid", "timeline", "sync"].includes(L);
      const orient = sp.orient || "auto";
      const vert = flowL && (orient === "v" || orient === "auto" && (tier === "c" || H > W * 1.15));
      el.replaceChildren();
      if (this.btn && !this.btn.isConnected) this.btn = null;
      this.cls = { hit: /* @__PURE__ */ new Set(), done: /* @__PURE__ */ new Set() };
      const svg = s("svg", { class: "dg-svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", focusable: "false" }, el);
      const defs = s("defs", {}, svg);
      const layer = h("div", "dg-nodes", el);
      layer.setAttribute("aria-hidden", "true");
      const hasKids = L === "hub" && m.spokes.some((id) => m.nodes.get(id).kids.length);
      const ringLabels = sp.labels ?? (L === "ring" && m.spokes.some((id) => !/^[a-z0-9-]+$|^(logos|brands|file|si):/.test(m.nodes.get(id).icon || "ui:")));
      const baseRaw = sp.iconBase || el.closest("[data-icon-base]")?.dataset.iconBase || this.opts.iconBase;
      this.iconBase = baseRaw ? new URL(baseRaw.replace(/\/?$/, "/"), document.baseURI).href : ICON_BASE;
      const radialOK = sp.shape === "radial" && L === "hub" && m.spokes.length <= 4;
      const attempt = (level, t, v, tight) => {
        layer.replaceChildren();
        this.reg = /* @__PURE__ */ new Map();
        el.dataset.tier = t;
        el.dataset.orient = v ? "v" : "h";
        el.classList.toggle("dg--tight", !!tight);
        const pad = tight ? 16 : t === "c" ? 14 : t === "l" ? 40 : 24;
        const ctx = {
          tier: t,
          L,
          level,
          mind: hasKids && t !== "c" && level < 2 && W > H * 1.1 && !radialOK,
          radial: hasKids && t !== "c" && radialOK,
          outline: hasKids && t === "c",
          // the core's tone: "coreTone" ("ink", "accent", "plain"); a string "core" works too where the
          // layout does not use "core" for its node (lanes and bowtie do)
          iconBase: this.iconBase,
          coreTone: sp.coreTone || (typeof sp.core === "string" ? sp.core : null),
          ringLabels,
          // tiles keep their names below them in a hub drawn small on a box 480px or wider (a desktop card)
          caps: CAPS[L] || L === "hub" && W >= 480,
          relayout: this.relayout,
          tight: !!tight
        };
        if (L === "sync") el.style.setProperty("--dg-sys-w", Math.round(v ? Math.min(W - 2 * pad, 300) : clamp4((W - 2 * pad - 112 - 56) / 2, 150, t === "l" ? 270 : 220)) + "px");
        const G2 = {};
        for (const [id, n] of m.nodes) {
          if (n.role === "tile") continue;
          const kind = kindOf(n, ctx);
          const nodeEl = makeNode(n, kind, ctx, layer, this.reg);
          if (L === "timeline" && v) nodeEl.classList.add("dg-node--side");
          if (kind === "group") {
            const grid = nodeEl.querySelector(".dg-group__grid");
            const tiles = m.tiles || [];
            const cols = tiles.length <= 4 ? tiles.length : level >= 1 && !v ? 2 : Math.ceil(tiles.length / 2);
            grid.style.setProperty("--cols", cols);
            tiles.forEach((tid) => makeNode(m.nodes.get(tid), "gtile", ctx, grid, this.reg));
          }
        }
        for (const [id, n] of m.nodes) if (n.role !== "tile") G2[id] = geo(n, this.reg.get(id));
        const B2 = { W, H, tier: t, vert: v, level, mind: ctx.mind, radial: ctx.radial, outline: ctx.outline, pad, gapMax: sp.gapMax || (t === "l" ? 140 : 96), curve: sp.curve, web: sp.web, order: (sp.motion || {}).order, routes: sp.routes, turn: sp.turn };
        let out2;
        try {
          out2 = (LAYOUTS[L] || LAYOUTS.free)(m, B2, G2, axesOf(B2));
        } catch (err) {
          console.warn("diagram: layout failed", err);
          return null;
        }
        for (const id in G2) {
          const g = G2[id];
          g.el.style.left = Math.round(g.x - g.w / 2) + "px";
          g.el.style.top = Math.round(g.y - g.h / 2) + "px";
        }
        const issues = this.problems(G2);
        return { level, t, v, G: G2, B: B2, out: out2, issues, extH: this.extH };
      };
      const plan = [[0, tier, vert], [1, tier, vert]];
      if (L === "hub" && tier !== "c") plan.push([1, tier, vert, true]);
      if (tier !== "c") plan.push([2, tier === "l" ? "n" : "c", vert]);
      if (flowL && !vert && orient === "auto") plan.push([3, "c", true]);
      let best = null, lastRun = null;
      for (const [lv, t, v, tg] of plan) {
        lastRun = attempt(lv, t, v, tg);
        if (lastRun) lastRun.tight = !!tg;
        if (lastRun && (!best || lastRun.issues < best.issues)) best = lastRun;
        if (lastRun && !lastRun.issues) break;
      }
      if (!best) return;
      const FLAT = ["timeline", "sync", "grid", "tree", "free", "lanes", "fanin", "bowtie"];
      let up = null;
      if (!best.issues && best.t === "n" && tier === "n" && !best.v && best.level === 0 && FLAT.includes(L) && best.extH < 0.55 * H && W >= 480 && sp.fit !== false) {
        up = attempt(0, "l", false);
        if (up && !up.issues && up.extH > best.extH + 8) {
          best = up;
          lastRun = up;
        } else lastRun = up;
        if (L === "timeline" && best.extH < 0.45 * H && orient === "auto") {
          const dn = attempt(0, "n", true);
          lastRun = dn;
          if (dn && !dn.issues && dn.extH > best.extH * 1.6) best = dn;
        }
      }
      const last = best === lastRun ? best : attempt(best.level, best.t, best.v, best.tight);
      if (!last) return;
      const hostP = el.parentElement;
      if (hostP && hostP.matches(".panel")) {
        const band = sp.size === "band" || sp.size == null && last.t !== "c" && tier !== "l" && !last.v && FLAT.includes(L) && last.extH < 0.45 * H || el.dataset.size === "band" && tier === "n" && sp.size == null;
        if (band) el.dataset.size = "band";
        else delete el.dataset.size;
      }
      const { G, B, out } = last;
      const tierUsed = last.t;
      this.level = last.level;
      const host = el.parentElement;
      if (last.issues && host && host.matches(".panel, .panel__screen, .frame") && last.extH + 2 * B.pad > H + 1) {
        const need = Math.ceil(last.extH + 2 * Math.min(B.pad, 18));
        if (need > (parseFloat(host.style.getPropertyValue("--dg-min")) || 0)) host.style.setProperty("--dg-min", need + "px");
      }
      el.classList.toggle("is-still", this.still);
      el.dataset.ground = this.darkGround() ? "dark" : "light";
      const onFx = !!el.closest("[data-fx], [data-effect], [data-ground-fx]");
      const lead = tier === "l" && !!(m.center || m.core || m.target);
      const ground = String(kindOther() ? "none" : sp.ground || (onFx ? "none" : L === "hub" && !B.mind && !B.outline ? lead ? "glow rings" : "rings" : ["ring", "timeline", "sync"].includes(L) ? lead ? "glow" : "none" : lead ? "glow dots" : "dots"));
      el.dataset.dgGround = ground;
      const coreId = m.center || m.core || (m.layout === "fanin" || m.layout === "bowtie" ? m.target : null);
      const cg = coreId && G[coreId];
      el.style.setProperty("--dg-cx", r1(cg ? cg.x : W / 2) + "px");
      el.style.setProperty("--dg-cy", r1(cg ? cg.y : H / 2) + "px");
      if (/\brings\b/.test(ground)) {
        const cx = cg ? cg.x : W / 2, cy = cg ? cg.y : H / 2;
        const step2 = clamp4(Math.min(W, H) * 0.19, 46, 112);
        const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
        const n = Math.max(2, Math.floor(far / step2));
        const rg = s("g", { class: "dg-rings" }, svg);
        for (let k2 = 1; k2 <= n; k2++) s("circle", { cx: r1(cx), cy: r1(cy), r: r1(step2 * k2), "stroke-opacity": r1(Math.max(0, 1 - (k2 - 0.6) / (n * 0.82)) * 100) / 100 }, rg);
      }
      if (coreId && G[coreId] && sp.halo !== false) {
        const gid = "dgh" + ++uid;
        const rg = s("radialGradient", { id: gid }, defs);
        s("stop", { offset: "0", class: "dg-halo__in" }, rg);
        s("stop", { offset: "1", class: "dg-halo__out" }, rg);
        const g = G[coreId];
        s("circle", { class: "dg-halo", cx: r1(g.x), cy: r1(g.y), r: r1(Math.min(W, H) * (tierUsed === "c" ? 0.36 : 0.3)), fill: `url(#${gid})` }, svg);
      }
      {
        const boxes = [];
        for (const id in G) {
          const g = G[id];
          boxes.push([g.x - g.w / 2, g.y - g.h / 2, g.x + g.w / 2, g.y + g.h / 2 + g.capB]);
          if (g.side && g.capW) boxes.push([g.x - g.w / 2, g.y - g.h / 2, g.x + g.w / 2 + CAPGAP + 4 + g.capW, g.y + g.h / 2]);
          if (!g.side && g.capW > g.w) boxes.push([g.x - g.capW / 2, g.y, g.x + g.capW / 2, g.y + g.h / 2 + g.capB]);
        }
        const free = (x0, y0) => !boxes.some((b) => b[0] < x0 + 44 && b[2] > x0 && b[1] < y0 + 44 && b[3] > y0);
        const corners = [["br", W - 50, H - 50], ["tr", W - 50, 6], ["bl", 6, H - 50], ["tl", 6, 6]];
        this.corner = (corners.find(([, x, y]) => free(x, y)) || corners[0])[0];
      }
      const edgesG = s("g", { class: "dg-edges" }, svg);
      const pulse = (sp.motion || {}).pulse || "comet";
      this.E = out.edges.map((e, i) => {
        const g = s("g", { class: "dg-e" + (e.cls ? " is-" + e.cls : "") }, edgesG);
        const line = s("path", { class: "dg-line", d: e.d }, g);
        const len = line.getTotalLength();
        const ed = { ...e, i, g, line, len, layers: [], lit: null, c: clamp4(len * 0.4, 30, tierUsed === "l" ? 150 : 112), litState: "" };
        if (e.cls === "track" || e.cls === "idle") return ed;
        ed.lit = s("path", { class: "dg-lit", d: e.d }, g);
        const big = len + ed.c * 2 + 40;
        const gid = "dgc" + ++uid;
        ed.grad = s("linearGradient", { id: gid, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
        s("stop", { offset: "0", class: "dg-c0" }, ed.grad);
        s("stop", { offset: "0.55", class: "dg-c1" }, ed.grad);
        s("stop", { offset: "1", class: "dg-c2" }, ed.grad);
        const tail = pulse === "dot" ? ed.c * 0.45 : ed.c;
        const L2 = [["dg-glow", tail * 0.55], ["dg-comet", tail]];
        for (const [cls, l] of L2) {
          const p = s("path", { class: cls, d: e.d, stroke: `url(#${gid})`, "stroke-dasharray": `${r1(l)} ${r1(big)}`, "stroke-dashoffset": r1(big) }, g);
          ed.layers.push({ el: p, len: l });
        }
        ed.tailLen = tail;
        ed.halo = s("circle", { class: "dg-spark-halo", r: tierUsed === "c" ? 5 : 6, cx: -50, cy: -50 }, g);
        ed.spark = s("circle", { class: "dg-spark", r: tierUsed === "l" ? 2.4 : 2.1, cx: -50, cy: -50 }, g);
        return ed;
      });
      if (sp.ports !== false) {
        const portsG = s("g", { class: "dg-ports" }, svg);
        for (const e of this.E) {
          if (e.cls === "track" || e.arc) continue;
          const a = e.line.getPointAtLength(0), b = e.line.getPointAtLength(e.len);
          for (const [p, id] of [[a, e.from], [b, e.to]]) {
            const node = m.nodes.get(id);
            const k2 = this.reg.get(id)?.className || "";
            if (!node || /--(step|dot|gtile|disc)/.test(k2)) continue;
            s("circle", { class: "dg-port", cx: r1(p.x), cy: r1(p.y), r: 2 }, portsG);
          }
        }
      }
      const Pr = Program(this.E, (sp.motion || {}).speed || 1);
      out.program(Pr);
      this.F = Pr.F.filter((f) => f.e < 0 || this.E[f.e] && this.E[f.e].lit);
      const end0 = Math.max(0.5, ...this.F.map((f) => f.t0 + f.dur));
      const mo = sp.motion || {};
      const cycle = clamp4(+mo.cycle || 3.2, 2.5, 4);
      const rest = clamp4(mo.rest ?? cycle * 0.28, 0.5, 1.2);
      const k = clamp4((cycle - rest) / end0, 0.25, 1.6);
      this.F.forEach((f) => {
        f.t0 *= k;
        f.dur *= k;
        f.hitT *= k;
      });
      this.T = clamp4(end0 * k + rest, 2.5, 4);
      this.byEdge = this.E.map(() => []);
      this.F.forEach((f) => {
        if (f.e >= 0) this.byEdge[f.e].push(f);
      });
      this.stillT = this.pickStill();
      this.applyFocus();
      this.bindHover(layer);
      this.render(this.still || this.finished ? this.stillT : this.t % this.T);
      this.sync();
    }
    // the busiest moment of the loop: the most lines lit or running, frozen as the still
    pickStill() {
      let best = 0, bestScore = -1;
      for (let k = 0; k < 160; k++) {
        const lt = this.T * k / 160;
        const st = this.state(lt);
        let score = 0;
        st.run.forEach((f, e) => {
          if (f) {
            const u = (lt - f.t0) / f.dur;
            score += u > 0.25 && u < 0.62 ? 2.2 : 0.6;
          }
        });
        st.lit.forEach((a) => {
          score += a > 0.5 ? 1 : 0;
        });
        score += st.hits.size * 0.5 + st.done.size * 0.4;
        if (score > bestScore + 0.01) {
          bestScore = score;
          best = lt;
        }
      }
      return best;
    }
    state(lt) {
      const run = new Array(this.E.length).fill(null);
      const lit = new Array(this.E.length).fill(0);
      const hits = /* @__PURE__ */ new Set(), done = /* @__PURE__ */ new Set();
      for (const f of this.F) {
        const dt = lt - f.t0;
        if (dt < 0) continue;
        const ht = dt - f.hitT;
        if (ht >= 0 && ht < HIT) {
          hits.add(f.hit);
          if (f.row) hits.add(f.row);
        }
        if (f.mark && ht >= 0 && lt < this.T - 0.35) done.add(f.hit);
      }
      this.E.forEach((e, i) => {
        const fs = this.byEdge[i];
        if (!fs || !fs.length) return;
        let last = null;
        for (const f of fs) {
          const dt = lt - f.t0;
          if (dt >= 0 && dt < f.dur) run[i] = f;
          if (dt >= f.hitT && (!last || f.t0 > last.t0)) last = f;
        }
        if (run[i]) lit[i] = 1;
        else if (last) lit[i] = last.keep ? lt < this.T - 0.35 ? 1 : 0 : clamp4(1 - (lt - last.t0 - last.hitT) / DECAY, 0, 1);
      });
      return { run, lit, hits, done };
    }
    render(lt) {
      if (!this.E) return;
      const st = this.state(lt);
      this.E.forEach((e, i) => {
        if (!e.lit) return;
        const f = st.run[i];
        if (f) {
          const u = (lt - f.t0) / f.dur;
          const p = ease(u) * (e.len + e.c);
          for (const ly of e.layers) ly.el.setAttribute("stroke-dashoffset", r1(f.dir > 0 ? ly.len - p : p - e.len));
          const at = (d) => e.line.getPointAtLength(clamp4(f.dir > 0 ? d : e.len - d, 0, e.len));
          const hd = at(p), td = at(p - e.tailLen);
          if (Math.hypot(hd.x - td.x, hd.y - td.y) > 0.5) {
            e.grad.setAttribute("x1", r1(td.x));
            e.grad.setAttribute("y1", r1(td.y));
            e.grad.setAttribute("x2", r1(hd.x));
            e.grad.setAttribute("y2", r1(hd.y));
          }
          const sa = p <= e.len ? clamp4(p / 10, 0, 1) : 0;
          e.spark.setAttribute("cx", r1(hd.x));
          e.spark.setAttribute("cy", r1(hd.y));
          e.halo.setAttribute("cx", r1(hd.x));
          e.halo.setAttribute("cy", r1(hd.y));
          e.spark.style.opacity = e.halo.style.opacity = sa;
          const q = Math.min(p, e.len);
          e.lit.setAttribute("stroke-dasharray", f.dir > 0 ? `${r1(q)} ${r1(e.len + 2)}` : `0 ${r1(e.len - q)} ${r1(q)} ${r1(e.len + 2)}`);
          e.lit.style.opacity = "1";
          if (!e.running) {
            e.g.classList.add("is-run");
            e.running = true;
          }
        } else {
          if (e.running) {
            e.g.classList.remove("is-run");
            e.running = false;
          }
          const a = st.lit[i];
          if (a > 0) {
            e.lit.setAttribute("stroke-dasharray", "none");
            e.lit.style.opacity = r1(a * 100) / 100 + "";
          } else if (e.lit.style.opacity !== "0") e.lit.style.opacity = "0";
        }
      });
      this.swap("hit", st.hits, "is-hit");
      this.swap("done", st.done, "is-done");
    }
    swap(key, next, cls) {
      const prev = this.cls[key];
      for (const id of prev) if (!next.has(id)) this.reg.get(id)?.classList.remove(cls);
      for (const id of next) if (!prev.has(id)) this.reg.get(id)?.classList.add(cls);
      this.cls[key] = next;
    }
    /* ---------------------------------------------------------------- motion */
    sync() {
      const can = !this.still && !this.held && this.visible && !document.hidden && !this.userPaused && !this.finished && this.E && this.E.length;
      if (can && !this.playing) this.play(true);
      else if (!can && this.playing) this.stop();
      this.pauseButton();
    }
    play(auto2) {
      if (!auto2) {
        this.userPaused = false;
        this.held = false;
        if (!this.visible) return this.sync();
      }
      if (this.playing || this.still) return;
      this.playing = true;
      this.started = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
      this.pauseButton();
    }
    stop() {
      this.playing = false;
      cancelAnimationFrame(this.raf);
    }
    pause() {
      this.userPaused = true;
      this.stop();
      this.pauseButton();
    }
    tick(now) {
      if (!this.playing) return;
      const dt = Math.min(0.05, (now - this.last) / 1e3);
      this.last = now;
      this.t += dt;
      if (this.stopAt != null && this.t >= this.stopAt) {
        this.t = this.stopAt;
        this.stopAt = null;
        this.hoverPlay = false;
        this.stop();
        this.render(this.stillT);
        this.el.classList.add("is-still");
        this.pauseButton();
        return;
      }
      if (this.cycles && this.t >= this.cycles * this.T) {
        this.finished = true;
        this.stop();
        this.render(this.stillT);
        this.pauseButton();
        return;
      }
      this.render(this.t % this.T);
      this.raf = requestAnimationFrame(this.tick);
    }
    // hold one moment (screenshots, a scrubber): seek(d.stillT) is the still, seek(d.T - 0.05) the rest
    seek(sec) {
      this.stop();
      this.held = true;
      this.el.classList.remove("is-still");
      this.t = sec;
      this.render((sec % this.T + this.T) % this.T);
      this.pauseButton();
    }
    // the system's pause button: one solid disc in the corner of the visual's box, for a loop that runs on
    pauseButton() {
      const loops = !this.still && !this.hoverPlay && !this.finished && !(this.cycles && this.cycles * this.T <= 5) && this.E && this.E.some((e) => e.lit);
      const host = this.el.closest(".panel__screen, .panel, .frame") || this.el;
      let b = this.btn;
      if (!loops || this.opts.controls === false) {
        if (b) {
          b.remove();
          this.btn = null;
        }
        return;
      }
      if (!b) {
        const other = host.querySelector(":scope > .loop-pause");
        if (other && other !== b) return;
        b = this.btn = h("button", "loop-pause dg-pause", host);
        b.type = "button";
        b.addEventListener("click", () => this.userPaused ? this.play() : this.pause());
      }
      const corner = this.corner || "br";
      if (b.dataset.corner !== corner) {
        b.dataset.corner = corner;
        b.style.top = corner[0] === "t" ? "12px" : "";
        b.style.bottom = corner[0] === "t" ? "auto" : "";
        b.style.left = corner[1] === "l" ? "12px" : "";
        b.style.right = corner[1] === "l" ? "auto" : "";
      }
      const paused = this.userPaused;
      b.setAttribute("aria-pressed", paused ? "true" : "false");
      b.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
      b.classList.toggle("is-paused", paused);
      const icon = paused ? '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2.5v9l7.5-4.5z"/></svg>' : '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 2.5h2.5v9H3.5zM8 2.5h2.5v9H8z"/></svg>';
      if (b.dataset.state !== String(paused)) {
        b.innerHTML = icon;
        b.dataset.state = String(paused);
      }
    }
    /* ---------------------------------------------------------------- hover: light every path through a node */
    bindHover(layer) {
      if (this.spec.hover === false) return;
      layer.addEventListener("pointerover", (ev) => {
        if (ev.pointerType === "touch") return;
        const n = ev.target.closest(".dg-node");
        const id = n && n.dataset.id || null;
        if (id !== this.focusId) {
          this.focusId = id;
          this.applyFocus();
        }
      });
      layer.addEventListener("pointerleave", () => {
        this.focusId = null;
        this.applyFocus();
      });
    }
    applyFocus() {
      const id = this.focusId;
      this.el.classList.toggle("is-focus", !!id);
      this.reg.forEach((el) => el.classList && el.classList.remove("is-focus"));
      (this.E || []).forEach((e) => e.g.classList.remove("is-focus"));
      if (!id || !this.E) return;
      const live = this.E.filter((e) => e.cls !== "track" && e.from && e.to);
      const nodes = /* @__PURE__ */ new Set([id]);
      const up = [id], down = [id];
      const parentOf = (nid) => this.model.nodes.get(nid)?.parent;
      const walks = (e) => e.cls !== "faint" && e.cls !== "ghost";
      while (up.length) {
        const x = up.pop();
        for (const e of live) if (e.to === x && walks(e) && !nodes.has(e.from)) {
          nodes.add(e.from);
          up.push(e.from);
        }
      }
      while (down.length) {
        const x = down.pop();
        for (const e of live) if (e.from === x && walks(e) && !nodes.has(e.to)) {
          nodes.add(e.to);
          down.push(e.to);
        }
      }
      const p = parentOf(id);
      if (p && this.model.layout === "grid") nodes.add(p);
      live.forEach((e) => {
        if (nodes.has(e.from) && nodes.has(e.to)) e.g.classList.add("is-focus");
      });
      nodes.forEach((nid) => this.reg.get(nid)?.classList.add("is-focus"));
    }
    destroy() {
      this.stop();
      cancelAnimationFrame(this.rq);
      this.ro.disconnect();
      this.io.disconnect();
      document.removeEventListener("visibilitychange", this.onVis);
      reducedMQ.removeEventListener?.("change", this.onRM);
      phoneMQ.removeEventListener?.("change", this.onRM);
      if (this.btn) this.btn.remove();
      if (this.hoverHost) {
        this.hoverHost.removeEventListener("pointerenter", this.onEnter);
        this.hoverHost.removeEventListener("pointerleave", this.onLeave);
        this.hoverHost.removeEventListener("focusin", this.onFocus);
      }
      this.el.replaceChildren();
      instances.delete(this);
    }
  };
  var instances = /* @__PURE__ */ new Set();
  var presetsP = null;
  function presets(url) {
    if (!presetsP || url) presetsP = fetch(url || new URL("presets.json", HERE)).then((r) => r.json()).then((j) => j.presets || j);
    return presetsP;
  }
  function mount2(el, spec, opts) {
    const old = [...instances].find((d2) => d2.el === el);
    if (old) old.destroy();
    const d = new Diagram(el, spec, opts);
    instances.add(d);
    return d;
  }
  function fallbackList(el, text) {
    const names = [...new Set([...String(text || "").matchAll(/"label"\s*:\s*"([^"]{1,40})"/g)].map((x) => x[1]))].slice(0, 8);
    el.classList.add("dg", "dg--broken");
    el.replaceChildren();
    if (!names.length) return;
    const ul = h("ul", "dg-fallback", el);
    names.forEach((t) => h("li", "", ul, t));
  }
  async function auto(root = document, opts = {}) {
    const els = [...root.querySelectorAll("[data-diagram]")];
    const out = [];
    for (const el of els) {
      let spec = null;
      const v = (el.dataset.diagram || "").trim();
      const inline = el.querySelector(':scope > script[type="application/json"]');
      try {
        if (inline) spec = JSON.parse(inline.textContent);
        else if (v.startsWith("{")) spec = JSON.parse(v);
        else if (v) {
          const all = await presets(opts.presets);
          spec = all[v] && JSON.parse(JSON.stringify(all[v]));
        }
      } catch (err) {
        console.error(`diagram.js: the spec on this element is not valid JSON (${err.message}). A label with ' or " in it: put the spec in a <script type="application/json"> inside the .dg instead of data-diagram='{...}'.`, el);
      }
      if (!spec) {
        if (!(v.startsWith("{") || inline)) console.error(`diagram.js: no preset called "${v}" (presets.json)`, el);
        fallbackList(el, inline ? inline.textContent : v);
        continue;
      }
      if (el.dataset.diagramOpts) {
        try {
          Object.assign(spec, JSON.parse(el.dataset.diagramOpts));
        } catch {
        }
      }
      out.push(mount2(el, spec, opts));
    }
    return out;
  }
  function ready() {
    return Promise.all([...iconCache.values()]).then(() => new Promise((r) => requestAnimationFrame(() => r())));
  }
  var api = { mount: mount2, auto, presets, ready, instances, version: "1.2.0" };
  if (typeof window !== "undefined") window.TPDiagram = api;
  var diagram_default = api;

  // ../../../../../.claude/skills/design-taste-frontend/assets/moments/lib.js
  var lib_exports = {};
  __export(lib_exports, {
    blocks: () => blocks,
    clamp: () => clamp5,
    coarse: () => coarse,
    ease: () => ease2,
    fontsReady: () => fontsReady,
    inCard: () => inCard,
    lerp: () => lerp,
    lines: () => lines,
    once: () => once,
    phone: () => phone,
    reduced: () => reduced,
    scrub: () => scrub,
    split: () => split,
    still: () => still,
    stillWhy: () => stillWhy
  });
  var rq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduced = () => !!(rq && rq.matches);
  var pq = typeof matchMedia === "function" ? [matchMedia("(max-width: 639px)"), matchMedia("(pointer: coarse) and (max-height: 499px) and (max-width: 959px)")] : [];
  var phone = () => pq.some((q) => q.matches);
  var still = () => reduced() || phone();
  var stillWhy = () => reduced() ? "reduced" : phone() ? "phone" : "";
  var inCard = (el) => !!(el && el.closest && el.closest(".card, .plan, .result, .knock, [data-card], .bento > *"));
  var coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  var clamp5 = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  var lerp = (a, b, t) => a + (b - a) * t;
  var ease2 = {
    out: (t) => 1 - Math.pow(1 - t, 3),
    quint: (t) => 1 - Math.pow(1 - t, 5),
    expo: (t) => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    inOut: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    smooth: (a, b, x) => {
      const t = clamp5((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    }
  };
  function scrub(el, fn, { mode = "hold", margin = "25% 0px" } = {}) {
    let on = true, raf = 0, last = -1;
    const tick = () => {
      raf = 0;
      if (!on) return;
      const r = el.getBoundingClientRect(), vh = innerHeight;
      let p = mode === "view" ? (vh - r.top) / (vh + r.height) : -r.top / Math.max(1, r.height - vh);
      p = clamp5(p);
      if (p !== last) {
        last = p;
        fn(p, r);
      }
    };
    const req = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((es) => {
      on = es[es.length - 1].isIntersecting;
      removeEventListener("scroll", req);
      removeEventListener("resize", req);
      if (on) {
        addEventListener("scroll", req, { passive: true });
        addEventListener("resize", req);
        req();
      }
    }, { rootMargin: margin });
    io.observe(el);
    addEventListener("scroll", req, { passive: true });
    addEventListener("resize", req);
    req();
    return {
      update: () => {
        last = -1;
        req();
      },
      destroy() {
        io.disconnect();
        removeEventListener("scroll", req);
        removeEventListener("resize", req);
        if (raf) cancelAnimationFrame(raf);
      }
    };
  }
  function once(el, fn, { threshold = 0.35, margin = "0px", rescue = 3e3 } = {}) {
    let timer = 0, starve = 0, done = false;
    const go = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(starve);
      io.disconnect();
      fn();
    };
    const steps = [0];
    for (let t = 0.1; t < threshold - 1e-6; t += 0.1) steps.push(+t.toFixed(2));
    steps.push(threshold);
    const io = new IntersectionObserver((es) => {
      clearTimeout(starve);
      const e = es[es.length - 1];
      if (!e.isIntersecting) {
        clearTimeout(timer);
        timer = 0;
        return;
      }
      const vh = e.rootBounds ? e.rootBounds.height : innerHeight;
      if (e.intersectionRatio >= threshold || e.intersectionRect.height >= vh * threshold) return go();
      if (!timer) timer = setTimeout(go, rescue);
    }, { threshold: steps, rootMargin: margin });
    const wait = () => {
      starve = setTimeout(() => document.hidden ? wait() : go(), 1500);
    };
    wait();
    io.observe(el);
    return { destroy() {
      done = true;
      clearTimeout(timer);
      clearTimeout(starve);
      io.disconnect();
    } };
  }
  function split(el, unit = "words") {
    if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    const inners = [];
    const wrap = (text, cls) => {
      const s2 = document.createElement("span");
      s2.className = cls;
      const i = document.createElement("span");
      i.className = "mo-i";
      i.textContent = text;
      s2.append(i);
      inners.push(i);
      return s2;
    };
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag7 = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag7.append(" ");
              return;
            }
            if (unit === "chars") {
              const w = document.createElement("span");
              w.className = "mo-w";
              for (const ch of part) w.append(wrap(ch, "mo-c"));
              frag7.append(w);
            } else frag7.append(wrap(part, "mo-w"));
          });
          n.replaceWith(frag7);
        } else if (n.nodeType === 1 && !n.classList.contains("mo-w")) {
          if (n.matches("a[href], button") && !n.getAttribute("aria-label") && n.textContent.trim()) n.setAttribute("aria-label", n.textContent.replace(/\s+/g, " ").trim());
          walk(n);
        }
      });
    };
    walk(el);
    el.querySelectorAll(".mo-w").forEach((w) => w.setAttribute("aria-hidden", "true"));
    return inners;
  }
  function lines(words) {
    const out = [];
    let top = null;
    for (const w of words) {
      const t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 2) {
        out.push([]);
        top = t;
      }
      out[out.length - 1].push(w);
    }
    return out;
  }
  var fontsReady = (ms = 900) => Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, ms))]);
  var BLOCK = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figcaption,label,a,button,img,picture,video,canvas,svg,table,figure,.frame,.dw,[data-moment-block]";
  function blocks(root, skip = []) {
    const list = [];
    const walk = (el) => {
      for (const c of el.children) {
        if (skip.includes(c) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(c.tagName)) continue;
        const own = [...c.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (c.matches(BLOCK) || own) list.push({ el: c, was: c.style.opacity, l: 0, t: 0, r: 0, b: 0 });
        else walk(c);
      }
    };
    walk(root);
    const measure = () => {
      const rr = root.getBoundingClientRect();
      for (const b of list) {
        const r = b.el.getBoundingClientRect();
        b.l = r.left - rr.left;
        b.t = r.top - rr.top;
        b.r = r.right - rr.left;
        b.b = r.bottom - rr.top;
      }
    };
    measure();
    const set = (fn) => {
      for (const b of list) {
        const o = fn(b);
        b.el.style.opacity = o >= 0.999 ? b.was : o <= 0 ? "0" : o.toFixed(3);
      }
    };
    const release = () => {
      for (const b of list) b.el.style.opacity = b.was;
    };
    return { list, measure, set, release };
  }

  // ../../../../../.claude/skills/design-taste-frontend/assets/moments/counter-rolls/moment.js
  function moment_default(root, opts, lib) {
    const nums = root.matches("[data-count], .t-stat") ? [root] : [...root.querySelectorAll("[data-count], .t-stat")];
    if (!nums.length || lib.reduced()) return {};
    const dur = opts.duration || 1400, stagger = opts.stagger ?? 90;
    const built = nums.map((el) => {
      const text = el.textContent.trim();
      el.setAttribute("aria-label", text);
      el.classList.add("mo-cr");
      const frag7 = document.createDocumentFragment();
      const cols = [];
      for (const ch of text) {
        if (/\d/.test(ch)) {
          const target = +ch, turns = Math.min(4, 1 + cols.length);
          const col = document.createElement("span");
          col.className = "mo-cr__col";
          col.setAttribute("aria-hidden", "true");
          const strip = document.createElement("span");
          strip.className = "mo-cr__strip";
          for (let d = 0; d <= turns * 10; d++) {
            const s2 = document.createElement("span");
            s2.textContent = String((target + d) % 10);
            strip.append(s2);
          }
          col.append(strip);
          frag7.append(col);
          cols.push({ strip, turns });
        } else {
          const s2 = document.createElement("span");
          s2.className = "mo-cr__ch";
          s2.setAttribute("aria-hidden", "true");
          s2.textContent = ch;
          frag7.append(s2);
        }
      }
      el.textContent = "";
      el.append(frag7);
      return { el, cols };
    });
    const anims = [];
    const run = () => built.forEach(({ el, cols }, n) => {
      el.classList.add("is-on");
      cols.forEach(({ strip, turns }, c) => {
        const a = strip.animate([{ transform: "translateY(0)" }, { transform: `translateY(${-turns * 10}em)` }], { duration: dur + c * 140, delay: n * stagger, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" });
        a.finished.then(() => {
          try {
            a.cancel();
          } catch {
          }
        }, () => {
        });
        anims.push(a);
      });
    });
    const seen = lib.once(root, run, { threshold: 0.4 });
    return { destroy() {
      seen.destroy();
      anims.forEach((a) => {
        try {
          a.cancel();
        } catch {
        }
      });
    } };
  }

  // ../../../../../.claude/skills/design-taste-frontend/assets/moments/marquee-row/moment.js
  function moment_default2(root, opts, lib) {
    const track = root.querySelector(".mo-mq__track") || root.firstElementChild;
    if (!track) return {};
    root.classList.add("mo-mq");
    root.style.setProperty("--mo-gap", `${Math.max(24, +opts.gap || 64)}px`);
    if (lib.reduced() || track.children.length < 2) {
      root.classList.add("is-still");
      return {};
    }
    const speed = lib.clamp(+opts.speed || 36, 16, 80);
    const clone = track.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.classList.add("mo-mq__clone");
    const rail = document.createElement("div");
    rail.className = "mo-mq__rail";
    track.replaceWith(rail);
    rail.append(track, clone);
    const pause = document.createElement("button");
    pause.type = "button";
    pause.className = "loop-pause mo-mq__pause";
    const icon = (on) => `<svg viewBox="0 0 14 14" aria-hidden="true">${on ? '<path d="M3 2h3v10H3zM8 2h3v10H8z"/>' : '<path d="M4 2l8 5-8 5z"/>'}</svg>`;
    const setPaused = (p) => {
      root.classList.toggle("is-paused", p);
      pause.setAttribute("aria-label", p ? "Play" : "Pause");
      pause.innerHTML = icon(!p);
    };
    setPaused(false);
    pause.addEventListener("click", () => setPaused(!root.classList.contains("is-paused")));
    root.append(pause);
    root.classList.add("is-live");
    const fit = () => {
      const w = track.scrollWidth;
      root.style.setProperty("--mo-w", `${w}px`);
      root.style.setProperty("--mo-dur", `${(w / speed).toFixed(2)}s`);
    };
    fit();
    lib.fontsReady().then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(track);
    const io = new IntersectionObserver((es) => root.classList.toggle("is-on", es[es.length - 1].isIntersecting));
    io.observe(root);
    return { destroy() {
      ro.disconnect();
      io.disconnect();
      clone.remove();
      pause.remove();
      rail.replaceWith(track);
      root.classList.remove("is-live", "is-on", "is-paused");
    } };
  }

  // ../../../../../.claude/skills/design-taste-frontend/assets/moments/liquid-type/moment.js
  var uid2 = 0;
  function moment_default3(root, opts, lib) {
    const type = root.matches("h1, h2, .mo-lt__type") ? root : root.querySelector(".mo-lt__type, h1, h2");
    if (!type) return {};
    root.classList.add("mo-lt");
    if (lib.reduced() || lib.coarse() || typeof SVGFEDisplacementMapElement === "undefined") return {};
    const strength = lib.clamp(+opts.strength || 1, 0.3, 1.6), reach = lib.clamp(+opts.radius || 0.3, 0.1, 0.6);
    const ns = "http://www.w3.org/2000/svg";
    const id = `mo-lt-${++uid2}`;
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;pointer-events:none";
    svg.innerHTML = `<filter id="${id}" x="-5%" y="-20%" width="110%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.013" numOctaves="1" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    document.body.append(svg);
    const turb = svg.querySelector("feTurbulence"), disp = svg.querySelector("feDisplacementMap");
    let energy = 0, raf = 0, on = false, lastX = 0, lastY = 0, hasLast = false, t0 = 0, px = 0.5, w = 1, h2 = 1;
    const apply = () => {
      const sc = Math.min(44, energy) * strength;
      if (sc < 0.6) {
        if (on) {
          type.style.filter = "";
          on = false;
        }
        return false;
      }
      disp.setAttribute("scale", sc.toFixed(1));
      const dx = 6e-3 + (px - 0.5) * 2e-3, dy = 0.013 + Math.sin(t0 / 700) * 3e-3;
      turb.setAttribute("baseFrequency", `${dx.toFixed(4)} ${dy.toFixed(4)}`);
      if (!on) {
        type.style.filter = `url(#${id})`;
        on = true;
      }
      return true;
    };
    const tick = (now) => {
      raf = 0;
      t0 = now;
      energy *= 0.93;
      if (apply()) raf = requestAnimationFrame(tick);
      else energy = 0;
    };
    const move = (e) => {
      const r = type.getBoundingClientRect();
      w = r.width;
      h2 = r.height;
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const inside = x > -w * 0.04 && x < w * 1.04 && y > -h2 * 0.2 && y < h2 * 1.2;
      if (!inside) {
        hasLast = false;
        return;
      }
      px = lib.clamp(x / w);
      if (hasLast) {
        const v = Math.hypot(e.clientX - lastX, e.clientY - lastY);
        energy = Math.min(44, energy + Math.min(9, v * 0.3) * (0.5 + reach));
      }
      lastX = e.clientX;
      lastY = e.clientY;
      hasLast = true;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = () => {
      hasLast = false;
    };
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return { destroy() {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      if (raf) cancelAnimationFrame(raf);
      type.style.filter = "";
      svg.remove();
    } };
  }

  // ../../../../../.claude/skills/design-taste-frontend/assets/moments/cursor-spotlight/moment.js
  function moment_default4(root, opts, lib) {
    root.classList.add("mo-cs");
    if (opts.grid === false) root.classList.add("mo-cs--plain");
    const light = document.createElement("div");
    light.className = "mo-cs__light";
    light.setAttribute("aria-hidden", "true");
    root.prepend(light);
    const rest = Array.isArray(opts.rest) && opts.rest.length === 2 ? opts.rest : [0.72, 0.28];
    root.style.setProperty("--mo-r", `${Math.max(160, +opts.radius || 420)}px`);
    const set = (x, y) => {
      root.style.setProperty("--mo-x", `${(x * 100).toFixed(2)}%`);
      root.style.setProperty("--mo-y", `${(y * 100).toFixed(2)}%`);
    };
    set(rest[0], rest[1]);
    if (lib.reduced() || lib.coarse()) return { destroy() {
      light.remove();
    } };
    let tx = rest[0], ty = rest[1], cx = tx, cy = ty, raf = 0;
    const tick = () => {
      raf = 0;
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      set(cx, cy);
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 1e-3) raf = requestAnimationFrame(tick);
      else {
        cx = tx;
        cy = ty;
        set(tx, ty);
      }
    };
    const req = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e) => {
      const r = root.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width;
      ty = (e.clientY - r.top) / r.height;
      req();
    };
    const leave = () => {
      tx = rest[0];
      ty = rest[1];
      req();
    };
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    return { destroy() {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      if (raf) cancelAnimationFrame(raf);
      light.remove();
    } };
  }

  // ../../../../../AppData/Local/Temp/claude/1dd3a35290c23005/7b408d88-d4ad-4fea-926b-1fdc090a26fc/scratchpad/kit-entry/entry.js
  [effect_default, effect_default2, effect_default3, effect_default4, effect_default5, effect_default6, effect_default7, effect_default8].forEach(register);
  var MOMENTS = { "counter-rolls": moment_default, "marquee-row": moment_default2, "liquid-type": moment_default3, "cursor-spotlight": moment_default4 };
  function moment(el, id, opts = {}) {
    document.documentElement.classList.add("mo-js");
    if (el.__mo) return el.__mo;
    try {
      el.__mo = MOMENTS[id](el, opts, lib_exports) || {};
      el.setAttribute("data-moment-mounted", id);
    } catch (e) {
      console.warn("moment failed", id, e);
      el.classList.add("mo-safe");
      el.__mo = {};
    }
    return el.__mo;
  }
  window.TasteKit = { fx: fx_exports, lib: lib_exports, moment, dg: diagram_default, effects: ["contour-lines", "bayer-dither", "dot-terrain", "grid-pulse", "ruled-grounds", "halftone-screen", "ascii-shade", "line-engraving"] };
})();
