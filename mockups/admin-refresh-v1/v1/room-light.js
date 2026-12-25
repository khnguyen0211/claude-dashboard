// The room of v1: a wall, a bench, the machine. Sunlight comes through a window at the side, so the lit panes lie where the
// real hour puts them: low and long in the morning (left window), steep at noon, from the right in the afternoon, a faint
// moon at night while the lamp is on. The laptop is closed while the workspace is locked and opens on unlock.
// Ray-marched in one fragment shader, drawn only while something changes (entry 1.8 s, unlock 1.2 s, once a minute): at rest
// it costs nothing. No WebGL → the plain wall colour of the frame stays. Exposes window.Room.
(function () {
  const FRAG = `precision highp float;
uniform vec2 uRes; uniform vec3 uWall, uFloor, uWood, uBeam, uAmb, uMetal, uGlow, uLeaf, uWarm; uniform vec4 uSun; uniform float uLid, uLamp, uGain;
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p, float h, float r){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float ell(vec3 p, vec3 r){ float k=length(p/r); return k*(k-1.)/length(p/(r*r)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec2 U(vec2 a, vec2 b){ return a.x<b.x?a:b; }
// x = distance, y = material: 1 wood 2 metal 3 screen 4 book a 5 book b 6 vase 7 leaf 8 shade
vec2 map(vec3 p){
  vec2 d=vec2(box(p-vec3(0.,.56,.34),vec3(1.95,.028,.25),.008),1.);
  vec3 l=vec3(abs(p.x)-1.72,p.y-.27,abs(p.z-.34)-.18); d=U(d,vec2(box(l,vec3(.022,.27,.022),.006),1.));
  vec3 q=p-vec3(-.12,.602,.36); d=U(d,vec2(box(q,vec3(.27,.009,.18),.008),2.));
  vec3 h=q-vec3(0.,.012,-.175); h.yz=rot(-uLid)*h.yz; vec3 s=h-vec3(0.,.006,.175);
  d=U(d,vec2(box(s,vec3(.27,.007,.175),.006),2.)); d=U(d,vec2(box(s+vec3(0.,.0072,0.),vec3(.252,.0016,.158),.001),3.));
  d=U(d,vec2(box(p-vec3(-1.12,.612,.34),vec3(.2,.022,.14),.004),4.)); vec3 b2=p-vec3(-1.09,.652,.34); b2.xz=rot(.16)*b2.xz; d=U(d,vec2(box(b2,vec3(.175,.017,.125),.004),5.));
  vec3 v=p-vec3(.78,.7,.32); float vr=.062+.03*sin(clamp((v.y+.11)*11.,0.,3.14)); d=U(d,vec2(max(length(v.xz)-vr,abs(v.y)-.112)*.75,6.));
  if(length(v-vec3(0.,.3,0.))<.95){ for(int i=0;i<7;i++){ float f=float(i),a=f*2.4+.4; vec3 c=v-vec3(sin(a)*(.075+.018*f)*1.5,.17+f*.055,cos(a)*.06); c.xy=rot(-sin(a)*.95)*c.xy; d=U(d,vec2(ell(c,vec3(.036,.105,.013))*.7,7.)); } d=U(d,vec2(cyl(v-vec3(0.,.27,0.),.2,.005),7.)); }
  vec3 m=p-vec3(1.42,.59,.32); d=U(d,vec2(cyl(m-vec3(0.,.006,0.),.008,.085),2.)); d=U(d,vec2(cyl(m-vec3(0.,.22,0.),.22,.007),2.));
  float t=clamp((m.y-.4)/.2,0.,1.); d=U(d,vec2(max(abs(length(m.xz)-mix(.15,.085,t))-.004,abs(m.y-.5)-.1)*.8,8.));
  return d;
}
float shade(vec3 o, vec3 d, float k, float mx){ float r=1.,t=.02; for(int i=0;i<34;i++){ float h=map(o+d*t).x; if(h<.0008) return 0.; r=min(r,k*h/t); t+=clamp(h,.012,.14); if(t>mx) break; } return clamp(r,0.,1.); }
float slab(float x, float a, float b, float w){ return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }
// The lit window: follow the ray back to the side wall at x = -3.1 and see which pane it came through
float panes(vec3 p, vec3 s){ float t=(p.x*sign(s.x)*-1.+3.1)/abs(s.x); vec3 h=p+s*t; float w=.006+t*.011;
  float a=slab(h.z,.42,.86,w)+slab(h.z,.93,1.37,w)+slab(h.z,1.44,1.88,w); float b=slab(h.y,.95,1.55,w)+slab(h.y,1.62,2.22,w)+slab(h.y,2.29,2.89,w); return a*b; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y; float zoom=max(1.,2.3*uRes.y/uRes.x);
  vec3 ro=vec3(0.,1.12,4.5), rd=normalize(vec3(uv.x*zoom,uv.y*zoom-.055,-2.35));
  float t=.0,m=0.; vec3 p; float tw=-ro.z/rd.z, tf=rd.y<0.?-ro.y/rd.y:1e3; float tb=min(tw,tf); vec3 n=tf<tw?vec3(0.,1.,0.):vec3(0.,0.,1.);
  t=3.4; for(int i=0;i<72;i++){ vec2 h=map(ro+rd*t); if(h.x<.0012){ m=h.y; break; } t+=h.x; if(t>tb) break; }
  if(m>0.){ p=ro+rd*t; vec2 e=vec2(.0012,0.); n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)); }
  else p=ro+rd*tb;
  vec3 c=m<.5?(n.y>.5?uFloor:uWall):m<1.5?uWood:m<2.5?uMetal:m<3.5?uMetal*.12:m<4.5?uLeaf*.8:m<5.5?uBeam*.62:m<6.5?mix(uWall,vec3(1.),.35):m<7.5?uLeaf:mix(uWarm,uWall,.2);
  if(m<.5&&n.y<.5){ c*=.985+.03*hash(floor(p.xy*170.)); if(p.y<.085) c=mix(c,uWall*1.12,.55); }
  vec3 o=p+n*.004, s=normalize(uSun.xyz);
  float sun=0.; float nl=max(dot(n,s),0.); if(uSun.w>.001&&nl>0.){ float w=panes(p,s); if(w>.002) sun=w*shade(o,s,26.,2.6)*pow(nl,.55); }
  float ao=m<.5||n.y>.5?clamp(.45+map(p+n*.13).x*4.2,0.,1.):clamp(.5+map(p+n*.05).x*10.,0.,1.); if(m<.5) ao*=mix(.72,1.,smoothstep(0.,.32,n.y>.5?p.z:p.y));
  float side=.86+.14*smoothstep(3.,-1.,p.x*sign(uSun.x)*-1.*-1.);
  vec3 col=c*uAmb*ao*side*(.8+.2*n.y+.12*n.z);
  col+=c*uBeam*sun*uSun.w;
  vec3 L=vec3(1.42,1.08,.36)-p; float ld=dot(L,L); float ly=normalize(L).y; float cone=m>7.5?1.:.2+1.25*smoothstep(.3,.8,ly)+1.05*smoothstep(-.42,-.85,ly); col+=c*uWarm*uLamp*cone*(m>7.5?.75:max(dot(n,normalize(L)),.2))/(.55+ld*2.6);
  float on=smoothstep(.7,1.7,uLid); if(m>2.5&&m<3.5){ vec3 k=p-vec3(-.12,.614,.185); k.yz=rot(-uLid)*k.yz; vec2 g=vec2(k.x/.252,(k.z-.175)/.158); float ui=slab(g.x,-.9,-.52,.01)*.35+slab(g.x,-.38,.86,.01)*(slab(g.y,-.72,-.52,.02)*.9+slab(g.y,-.28,.0,.02)*.5+slab(g.y,.12,.4,.02)*.5+slab(g.y,.52,.8,.02)*.5); col+=uGlow*on*(.3+ui*.75); } vec3 G=vec3(-.12,.72,.34)-p; col+=c*uGlow*on*.16*max(dot(n,normalize(G)),0.)/(.25+dot(G,G)*5.);
  col*=uGain; col=col/(1.+max(max(col.r,col.g),col.b)*.12); gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2))+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`;
  const canvas = document.createElement('canvas');
  canvas.className = 'room';
  canvas.setAttribute('aria-hidden', 'true');
  let gl, U, ok = false, hour = 14, lid = 0, raf = 0, from, host, minute = -1;

  function init() {
    gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    if (!gl) return false;
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('room shader', gl.getShaderInfoLog(s)); return false; }
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(pr, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    U = (n) => gl.getUniformLocation(pr, n);
    return true;
  }
  const lin = (name) => { const h = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace('#', ''); return [0, 2, 4].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)); };
  const mix = (a, b, f) => a + (b - a) * f, step = (a, b, x) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };

  /** Where the light stands at an hour: direction, strength, how much the lamp gives. */
  function light(h) {
    const day = h >= 5.5 && h <= 18.5, a = day ? (h - 5.5) / 13 : ((h + 24 - 18.5) % 24) / 11, up = Math.sin(Math.PI * a), side = a < 0.5 ? -1 : 1;
    // weaker around noon while the light changes from the left window to the right one, and at both ends of the day
    const near = Math.abs(a - 0.5) * 2, power = day ? step(0, 0.1, up) * (0.45 + 0.55 * step(0.02, 0.16, near)) : 0.16 * step(0, 0.2, up);
    return { dir: [side, mix(0.16, 0.66, up), mix(0.24, 0.42, up)], power, night: 1 - step(0.02, 0.34, day ? up : 0) };
  }
  function draw() {
    if (!ok || !host?.isConnected) return;
    const w = host.clientWidth, h = host.clientHeight, scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.3e6 / Math.max(1, w * h)));
    if (!w || !h) return;
    const W = Math.round(w * scale), HH = Math.round(h * scale);
    if (canvas.width !== W || canvas.height !== HH) { canvas.width = W; canvas.height = HH; gl.viewport(0, 0, W, HH); }
    const l = light(((hour % 24) + 24) % 24), dark = document.documentElement.dataset.theme === 'dark', amb = lin(l.night > 0.5 ? '--room-amb-night' : '--room-amb'), beam = lin(l.night > 0.5 ? '--room-moon' : '--room-beam');
    gl.uniform2f(U('uRes'), W, HH);
    for (const [u, v] of [['uWall', lin('--room-wall')], ['uFloor', lin('--room-floor')], ['uWood', lin('--room-wood')], ['uMetal', lin('--room-metal')], ['uGlow', lin('--room-glow')], ['uLeaf', lin('--room-leaf')], ['uWarm', lin('--room-lamp')], ['uAmb', amb.map((x) => x * (dark ? 1.5 : 1.12) * (1 - 0.3 * l.night))], ['uBeam', beam]]) gl.uniform3fv(U(u), v);
    gl.uniform4f(U('uSun'), ...l.dir, l.power * (dark ? 2.6 : 1.15));
    gl.uniform1f(U('uLid'), lid * 1.92);
    gl.uniform1f(U('uLamp'), l.night * (dark ? 2.3 : 1.3));
    gl.uniform1f(U('uGain'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Moves the hour and the lid to their place once, then stops. */
  function go(h1, lid1, ms) {
    cancelAnimationFrame(raf);
    if (!ms || !Mock.motion()) { hour = h1; lid = lid1; return draw(); }
    from = { h: hour, l: lid, t: performance.now() };
    (function run(t) {
      const f = Math.min(1, Math.max(0, (t - from.t) / ms)), e = 1 - Math.pow(1 - f, 3.2);
      hour = mix(from.h, h1, e);
      lid = mix(from.l, lid1, e);
      draw();
      if (f < 1) raf = requestAnimationFrame(run);
    })(from.t);
  }
  window.Room = {
    mount(el, s, enter) {
      host = el;
      if (!gl) ok = init();
      if (!ok) return;
      const fresh = !canvas.isConnected && !Room.seen, h = Time.facts().hour, open = s.page === 'start' ? 1 : 0;
      el.append(canvas);
      minute = Math.floor(h * 60);
      if (enter && !Room.live) hour = h - 2.4; // the light travels its last two hours while the page arrives
      const jump = Math.abs(h - hour) > 0.02 || lid !== open;
      Room.seen = Room.live = true;
      if (jump) { draw(); go(h, open, enter && !fresh ? 1400 : 1900); } else draw();
    },
    update() { const h = Time.facts().hour, m = Math.floor(h * 60); if (m !== minute) { minute = m; go(h, lid, 600); } },
    leave() { Room.live = false; cancelAnimationFrame(raf); },
  };
})();
