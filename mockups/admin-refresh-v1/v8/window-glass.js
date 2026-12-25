// The window of v8. Locked: the glass is fogged and the hour is written on it by a finger, stroke by stroke; the city shows
// through the strokes. A new minute fogs the old figure and writes the new one. Unlocked: a hand wipes the glass in one
// movement, the city stands clear, by day with a rainbow; a little fog stays in the corners. Afterwards one drop runs down
// each minute, nothing else moves. City = 2D canvas (sharp + blurred), glass = fragment shader. Exposes window.Glass.
(function () {
  const FRAG = `
uniform sampler2D uSharp,uSoft,uMask; uniform float uDark,uAspect,uSlide,uSlideX,uWet; uniform vec3 uFog;
float h1(float n){return fract(sin(n*127.1)*43758.5453);} vec2 h22(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h22(i).x,h22(i+vec2(1,0)).x,f.x),mix(h22(i+vec2(0,1)).x,h22(i+vec2(1,1)).x,f.x),f.y);}
// drops: normal (xy) and cover (z). Each cell holds one drop of its own size; some have run and left a tail
vec3 drops(vec2 p,float n,float keep){vec2 g=p*n,i=floor(g),r=h22(i+n);if(r.x>keep)return vec3(0.);vec2 c=.28+.44*h22(i*1.7+n);vec2 q=fract(g)-c;q.x+=.05*sin(g.y*5.+r.y*6.);float s=.07+.17*r.y*r.y;q.y*=.82;float d=length(q);float m=smoothstep(s,s*.72,d);return vec3(q/s*m,m);}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes,p=vec2(uv.x*uAspect,uv.y); vec4 k=texture2D(uMask,uv); float clear=k.r, wet=k.g;
  float dry=clamp(uWet,0.,1.);
  vec3 d=drops(p,9.,.30*dry); vec3 e=drops(p+3.1,17.,.42*dry); vec3 f=drops(p+7.7,34.,.5); vec3 a=d.z>.0?d:e.z>.0?e:f; a*=mix(1.,.0,smoothstep(.2,.9,clear)*(d.z>0.?.0:.55));
  // the one drop that runs, and its tail
  float sy=1.06-uSlide*1.2; vec2 q=vec2((uv.x-uSlideX-.006*sin(uv.y*23.))*uAspect,uv.y-sy); float sd=length(vec2(q.x,q.y*(q.y>0.?.45:1.))); float sm=uSlide>.001&&uSlide<.999?smoothstep(.021,.014,sd):0.; if(sm>0.)a=vec3(q/.02*sm,sm); float tail=uSlide>.001?smoothstep(.011,.004,abs(q.x))*step(0.,q.y)*exp(-q.y*2.2)*(1.-smoothstep(.9,1.,uSlide)):0.; clear=max(clear,tail*.9);
  vec2 off=-a.xy*.085*vec2(1./uAspect,1.)*a.z; vec2 streak=vec2(ns(p*vec2(7.,2.)+4.)-.5,ns(p*vec2(5.,3.))-.5)*.006*clear;
  vec3 sharp=texture2D(uSharp,uv+off+streak).rgb, soft=texture2D(uSoft,uv).rgb; sharp*=sharp; soft*=soft;
  float grain=ns(p*150.)*.55+ns(p*70.)*.45; vec3 fogc=uFog*uFog; vec3 fog=mix(soft,fogc,mix(.62,.5,uDark)+.12*(ns(p*2.3)-.5)); fog*=.965+.07*grain; fog+=smoothstep(.7,.95,grain)*soft*.10;
  vec3 view=mix(soft,sharp,.55+.45*smoothstep(.4,1.,clear)); vec3 col=mix(fog,view,smoothstep(.08,.85,clear));
  col*=1.-wet*.10; vec3 lens=texture2D(uSharp,uv+off*2.2).rgb;lens*=lens; if(a.z>0.){ float rim=smoothstep(.45,1.,length(a.xy)); vec3 dr=lens*(1.12-.5*rim); dr+=vec3(1.)*smoothstep(.34,.0,length(a.xy-vec2(-.34,.42)))*.38*(1.-.35*uDark); col=mix(col,dr,a.z*.94); }
  vec2 v=uv*(1.-uv); col*=mix(.86,1.,smoothstep(0.,.035,min(v.x*uAspect,v.y)));
  gl_FragColor=vec4(sqrt(clamp(col,0.,1.))+(h1(dot(gl_FragCoord.xy,vec2(.37,1.13)))-.5)/255.,1.);
}`;
  const rnd = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
  const DAY = [
    [0, { top: '#1a2c50', low: '#4a5a80', b1: '#3a4b70', b2: '#2a3a5c', b3: '#182644', lit: '#ffcf87', water: '#34486c', fog: '#8d9bb4', leaf: '#16283a', night: 1 }], [5.8, { top: '#6f8fb8', low: '#ffc0a0', b1: '#c79aa0', b2: '#94798f', b3: '#5d5878', lit: '#ffd89a', water: '#d9a6a0', fog: '#e9d3cc', leaf: '#3a4a4e', night: 0.4 }],
    [9, { top: '#6cb2d8', low: '#dff0e8', b1: '#a9cbd3', b2: '#7ba7b4', b3: '#4c7f8c', lit: '#fff0c4', water: '#a7d0d3', fog: '#dfeaea', leaf: '#2f6b4c', night: 0 }], [15.5, { top: '#68abd2', low: '#f7ecd0', b1: '#b3c9c9', b2: '#84a6ac', b3: '#527d86', lit: '#ffe9b0', water: '#b2cfca', fog: '#e4eae2', leaf: '#33694a', night: 0 }],
    [17.6, { top: '#5d79b4', low: '#ff9f6e', b1: '#c07f7c', b2: '#875f78', b3: '#4d4668', lit: '#ffca78', water: '#cf8a78', fog: '#e5c0ae', leaf: '#2f3e44', night: 0.35 }], [19.5, { top: '#1a2c50', low: '#4a5a80', b1: '#3a4b70', b2: '#2a3a5c', b3: '#182644', lit: '#ffcf87', water: '#34486c', fog: '#8d9bb4', leaf: '#16283a', night: 1 }],
  ];
  const NIGHT = [
    [0, { top: '#0a1024', low: '#26304f', b1: '#202a47', b2: '#151d35', b3: '#0b1020', lit: '#ffb860', water: '#161f38', fog: '#626d86', leaf: '#080c18', night: 1 }], [5.8, { top: '#1c2449', low: '#c0604f', b1: '#6d4458', b2: '#432f4a', b3: '#211d35', lit: '#ffc070', water: '#6a4152', fog: '#9c8387', leaf: '#12131f', night: 0.8 }],
    [9, { top: '#123750', low: '#6fa29c', b1: '#3d6a74', b2: '#274c58', b3: '#15303b', lit: '#ffd58c', water: '#2f5a63', fog: '#9fb3b1', leaf: '#0d2723', night: 0.35 }], [15.5, { top: '#143049', low: '#c98f5e', b1: '#5d6468', b2: '#374a55', b3: '#1a2c37', lit: '#ffcb7a', water: '#5b5f5e', fog: '#b0ab9b', leaf: '#0f2322', night: 0.5 }],
    [17.6, { top: '#16193c', low: '#d6603f', b1: '#74404c', b2: '#452b40', b3: '#1f1a2e', lit: '#ffbe66', water: '#713f45', fog: '#a08084', leaf: '#100f1a', night: 0.9 }], [19.5, { top: '#0a1024', low: '#26304f', b1: '#202a47', b2: '#151d35', b3: '#0b1020', lit: '#ffb860', water: '#161f38', fog: '#626d86', leaf: '#080c18', night: 1 }],
  ];

  /** The view: towers in three depths, a river with their lights in it, trees at the near bank; by day a rainbow. */
  function city(C, a) {
    const c = document.createElement('canvas'), H2 = 760, W = Math.round(H2 * a), g = c.getContext('2d'), base = H2 * 0.7;
    c.width = W; c.height = H2;
    const s = g.createLinearGradient(0, 0, 0, base);
    s.addColorStop(0, C.top); s.addColorStop(1, C.low);
    g.fillStyle = s; g.fillRect(0, 0, W, H2);
    for (let i = 0; i < 9; i++) { g.fillStyle = C.low; g.globalAlpha = 0.16 + 0.12 * rnd(i); const y = H2 * (0.08 + 0.4 * rnd(i + 4)), w = W * (0.2 + 0.35 * rnd(i + 8)), x = W * rnd(i + 12); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + (k - 2) * w * 0.17, y + Math.sin(k * 2 + i) * 6, w * 0.2, 9 + 9 * rnd(i * 5 + k), 0, 0, 7); g.fill(); } }
    g.globalAlpha = 1;
    if (C.night < 0.45) { const R = H2 * 0.72; g.save(); g.lineWidth = 7.5; ['#e2574c', '#ef8f45', '#f3cf55', '#6fb86a', '#4b9fd0', '#5a6fc0'].forEach((col, i) => { g.strokeStyle = col; g.globalAlpha = 0.4 * (1 - C.night * 1.6); g.beginPath(); g.arc(W * 0.4, base + H2 * 0.13, R - i * 7.5, Math.PI, 2 * Math.PI); g.stroke(); }); g.restore(); }
    [[C.b1, 0.34, 0.052, 1], [C.b2, 0.42, 0.07, 2], [C.b3, 0.33, 0.096, 3]].forEach(([col, tall, wd, z]) => {
      for (let x = -20, i = 0; x < W; i++) {
        const w = H2 * wd * (0.7 + 0.8 * rnd(i + z * 31)), peak = z === 2 ? 0.55 + 0.75 * Math.exp(-Math.pow((x / W - 0.62) * 4, 2)) : 0.55 + 0.6 * rnd(i + z * 17), h = H2 * tall * peak * (0.62 + 0.4 * rnd(i + z * 7)), y = base - h;
        g.fillStyle = Stage.mixHex(col, ['#c9604a', '#e0b56a', '#3f8f8c', '#d98f7a', '#5b7fa8', '#efe0c0'][Math.floor(rnd(i * 3 + z * 11) * 6)], 0.42 * (1 - C.night * 0.85)); g.fillRect(x, y, w, h);
        if (rnd(i + z) > 0.6) g.fillRect(x + w * 0.42, y - h * 0.13, 2.5, h * 0.13); else if (rnd(i + z) > 0.35) g.fillRect(x + w * 0.2, y - 9, w * 0.5, 9);
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, y, w * 0.22, h);
        const sx = z === 3 ? 9 : 7, sy = z === 3 ? 12 : 9;
        for (let wy = y + 9, r = 0; wy < base - 8; wy += sy, r++) for (let wx = x + 5, q = 0; wx < x + w - 6; wx += sx, q++) { const v = rnd(i * 91 + r * 13 + q * 7 + z * 501); if (v < 0.12 + 0.36 * C.night) { g.fillStyle = v < 0.05 ? '#8fd6d0' : v < 0.08 ? '#ff8f6b' : C.lit; g.globalAlpha = (0.3 + 0.7 * C.night) * (0.5 + rnd(v * 999) * 0.5); g.fillRect(wx, wy, sx * 0.5, sy * 0.45); } }
        g.globalAlpha = 1;
        x += w * (0.86 + 0.3 * rnd(i + z * 3));
      }
    });
    // the river: the same picture upside down, darker and broken by the current
    g.save(); g.translate(0, base * 2); g.scale(1, -1); g.globalAlpha = 0.62; g.drawImage(c, 0, base - (H2 - base) * 1.0, W, H2 - base, 0, base - (H2 - base), W, H2 - base); g.restore();
    const wt = g.createLinearGradient(0, base, 0, H2); wt.addColorStop(0, C.water); wt.addColorStop(1, C.b3); g.globalAlpha = 0.5; g.fillStyle = wt; g.fillRect(0, base, W, H2 - base); g.globalAlpha = 1;
    for (let i = 0; i < 150; i++) { const f = rnd(i + 2), y = base + 3 + (H2 - base) * f; g.fillStyle = rnd(i + 9) > 0.5 ? C.low : C.b3; g.globalAlpha = 0.1 + 0.16 * rnd(i + 5); g.fillRect(rnd(i + 60) * W, y, (20 + 90 * rnd(i + 7)) * (0.3 + f), 1 + f * 2); }
    if (C.night > 0.3) for (let i = 0; i < 26; i++) { const x = rnd(i + 200) * W, col = ['#ffb860', '#ffb860', '#ff7a5c', '#7fd3cd'][i % 4]; g.globalAlpha = 0.5 * C.night; const l = g.createLinearGradient(0, base, 0, base + (H2 - base) * 0.85); l.addColorStop(0, col); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x, base, 2 + 3 * rnd(i), H2 - base); g.globalAlpha = C.night; g.fillStyle = col; g.beginPath(); g.arc(x, base - 4, 2.8, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = C.leaf;
    for (let i = 0; i < 60; i++) { const l = i < 34, x = l ? W * 0.17 * Math.pow(rnd(i), 1.2) : W - W * 0.14 * Math.pow(rnd(i), 1.2), y = H2 - H2 * (l ? 0.2 : 0.15) * rnd(i + 30); g.beginPath(); g.ellipse(x, y, 20 + 24 * rnd(i + 11), 14 + 18 * rnd(i + 21), rnd(i) * 3, 0, 7); g.fill(); }
    return c;
  }
  function blurred(src, px) { const c = document.createElement('canvas'), k = 0.5; c.width = src.width * k; c.height = src.height * k; const g = c.getContext('2d'); g.filter = `blur(${px * k}px)`; g.drawImage(src, -px, -px, c.width + px * 2, c.height + px * 2); g.filter = 'none'; return c; }

  // ---- what is cleared on the glass ----
  const FIG = ['M32 6C12 7 6 34 8 56 10 80 20 94 32 94 48 94 54 70 53 48 52 24 46 7 28 9', 'M17 27C26 21 32 15 37 6L36 94', 'M10 27C12 11 26 4 36 8 50 14 50 32 40 48 30 64 18 78 8 92 22 88 40 90 54 92', 'M10 14C24 2 46 6 46 24 46 38 32 46 22 47 40 46 54 56 52 72 50 92 24 100 8 84', 'M35 6C28 28 18 46 6 64 22 64 40 62 57 62M42 38L40 96', 'M50 8C38 8 28 8 18 9 16 22 14 34 13 45 28 36 50 42 51 64 52 88 26 100 8 86', 'M46 8C26 18 10 42 9 66 8 86 22 96 34 94 50 90 54 70 44 58 32 46 14 56 10 70', 'M8 10C24 10 40 10 54 8 44 34 32 64 24 96', 'M46 20C40 4 16 4 14 22 12 42 50 48 50 72 50 96 10 98 10 74 10 52 46 44 46 20', 'M48 28C44 8 14 4 12 28 10 50 40 54 48 30 50 52 44 78 34 96'];
  const LEN = FIG.map((d) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return p.getTotalLength(); }), PATH = FIG.map((d) => new Path2D(d));
  const mask = document.createElement('canvas'), mg = mask.getContext('2d');
  const part = (x, a, b) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
  let shown = '', old = '';

  function clearing(v, text) {
    const a = v.w / v.h, H2 = 512, W = Math.round(H2 * a), g = mg;
    if (mask.width !== W || mask.height !== H2) { mask.width = W; mask.height = H2; }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H2);
    g.lineCap = g.lineJoin = 'round';
    const write = (s, prog, fade) => { // four figures and a colon, one after the other
      const size = Math.min(H2 * 0.5, (W * 0.86) / 3.05), k = size / 100, x0 = W / 2 - (62 * 4 + 34) * k * 0.5, y0 = H2 * 0.45 - size / 2;
      [...s].forEach((ch, i) => { const at = prog * 4.6 - i - (i > 1 ? 0.3 : 0), f = part(at, 0, 1); if (f <= 0) return; g.save(); g.translate(x0 + (i * 62 + (i > 1 ? 34 : 0)) * k, y0 + (i % 2 ? 5 : -3) * k); g.rotate([-0.03, 0.02, -0.015, 0.035][i]); g.scale(k, k); g.globalAlpha = fade; g.setLineDash([LEN[ch] * f, 999]); g.strokeStyle = '#0f0'; g.lineWidth = 17; g.globalCompositeOperation = 'lighter'; g.stroke(PATH[ch]); g.strokeStyle = '#f00'; g.lineWidth = 12.5; g.filter = 'blur(1.2px)'; g.stroke(PATH[ch]); g.filter = 'none'; g.setLineDash([]);
        if (f > 0.95) for (let n = 0; n < 2; n++) { const l = (13 + 26 * rnd(i * 3 + n + +ch)) * part(prog, 0.55, 1), x = 14 + 30 * rnd(i * 7 + n + 2); g.lineWidth = 2.6; g.strokeStyle = '#e00'; g.beginPath(); g.moveTo(x, 88); g.lineTo(x + 0.6, 96 + l); g.stroke(); } g.restore(); });
      const f = part(prog * 4.6, 2, 2.3) * fade; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = f; g.fillStyle = '#f00'; for (const y of [34, 66]) { g.beginPath(); g.arc(x0 + 141 * k, y0 + y * k, 7.4 * k, 0, 7); g.fill(); } g.restore();
    };
    const first = Stage.EASE.line(v.intro);
    if (v.open < 1) { if (old && v.pulse < 1) { write(old, 1, 1 - part(v.pulse, 0, 0.22)); write(text, part(v.pulse, 0.25, 1) * 0.999, 1); } else write(text, first, 1); }
    if (v.open > 0) { // the hand: three broad strokes without lifting it
      const path = [[-0.12, 0.2], [0.5, 0.13], [1.03, 0.25], [0.98, 0.47], [0.5, 0.42], [0.02, 0.52], [0.0, 0.74], [0.5, 0.72], [1.1, 0.8]], pts = [];
      for (let i = 0; i < path.length - 1; i++) { const p = path[Math.max(0, i - 1)], q = path[i], r = path[i + 1], s = path[Math.min(path.length - 1, i + 2)]; for (let t = 0; t < 1; t += 0.05) { const c = (n) => 0.5 * (2 * q[n] + (r[n] - p[n]) * t + (2 * p[n] - 5 * q[n] + 4 * r[n] - s[n]) * t * t + (3 * q[n] - p[n] - 3 * r[n] + s[n]) * t * t * t); pts.push([c(0) * W, c(1) * H2]); } }
      const n = Math.floor(pts.length * Stage.EASE.io(Math.min(1, v.open / 0.86))), band = v.mode === 'band' ? 1.25 : 1;
      if (n > 1) { g.save(); g.globalCompositeOperation = 'lighter'; const trace = (off) => { g.beginPath(); pts.slice(0, n).forEach(([x, y], i) => (i ? g.lineTo(x, y + off) : g.moveTo(x, y + off))); g.stroke(); }; g.strokeStyle = '#c40000'; g.lineWidth = H2 * 0.29 * band; g.filter = 'blur(9px)'; trace(0); g.filter = 'blur(2px)'; g.strokeStyle = '#500'; for (let k = -3; k <= 3; k++) { g.lineWidth = H2 * (0.018 + 0.022 * rnd(k + 9)); trace(k * H2 * 0.041); } g.filter = 'none'; g.restore(); }
      const all = part(v.open, 0.55, 1); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = all; const r = g.createRadialGradient(W * 0.5, H2 * 0.47, H2 * 0.25, W * 0.5, H2 * 0.47, Math.hypot(W, H2) * 0.56); r.addColorStop(0, '#f00'); r.addColorStop(0.62, '#e00000'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H2); g.restore();
    }
    return mask;
  }

  let key = '';
  window.Glass = Stage.make({
    frag: FRAG,
    ms: { intro: 3000, open: 2600, pulse: 3400 },
    uniforms(v, prog) {
      const C = Stage.at(v.dark ? NIGHT : DAY, v.hour), a = v.w / v.h, id = [Math.round(a * 50), v.dark, Math.round(v.hour * 6)].join(), text = Time.facts().digits.slice(0, 4);
      if (id !== key) { const c = city(C, a); prog.texture(0, 'uSharp', c); prog.texture(1, 'uSoft', blurred(c, 26)); key = id; }
      if (shown !== text) { old = shown; shown = text; }
      prog.texture(2, 'uMask', clearing(v, text));
      return { uAspect: a, uFog: Glass.hex(C.fog), uSlide: v.open >= 1 && v.pulse < 1 ? v.pulse : 0, uSlideX: 0.18 + 0.64 * rnd(Math.floor(v.hour * 60)), uWet: 1 };
    },
  });
  Glass.hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
})();
