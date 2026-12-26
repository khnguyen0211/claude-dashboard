// The sea and the lighthouse of the real app (shared/kit/app-parts.js), with a camera that can go somewhere: every frame of v1 is one
// place to stand and one hour. At rest only the water is drawn again.
(() => {
  const { LIGHTHOUSE_SHADER, skyAt, linear, mix, fullLook, mixLooks, scenerySky, lookUniforms, seaDrift } = AppParts;
  const swap = (source, from, to) => {
    if (!source.includes(from)) throw new Error(`the app's shader has changed: ${from.slice(0, 60)}`);
    return source.replace(from, to);
  };
  let scene = LIGHTHOUSE_SHADER;
  scene = swap(scene, 'uniform vec2 uRes;', 'uniform vec2 uRes; uniform vec3 uEye; uniform float uPan;');
  scene = swap(scene, 'vec3 ro=vec3(-2.2,1.75,12.5);', 'vec3 ro=uEye;');
  scene = swap(scene, 'ro.x=0.; ro.x+=0.;', '{float c=cos(uPan),s=sin(uPan);rd.xz=mat2(c,-s,s,c)*rd.xz;}');
  scene = swap(scene, 't<11.5?.4:1.', 't<length(LP-ro)+1.6?.4:1.');
  // The lamp shines over the gallery, not down its own tower
  scene = swap(scene, 'col+=c*uWarm*uLamp*max(dot(n,normalize(L)),0.)*(.9/(1.+l*.55));', 'col+=c*uWarm*uLamp*max(dot(n,normalize(L)),0.)*(.9/(1.+l*.55))*(length(p.xz)<.7&&p.y<4.45?.0:1.); if(length(p.xz)<.7&&p.y<4.45) col+=c*uWarm*uLamp*.1*smoothstep(2.6,4.4,p.y);');
  scene = swap(scene, 'smoothstep(.42,.0,length(fract(g)-.5))', 'smoothstep(.3,.0,length(fract(g)-.5))');
  // Seen from near, the lantern has bars, and a lens that is brightest in the middle
  scene = swap(scene, 'c=vec3(.25);em=uWarm*uLamp*2.2;', 'float la=atan(p.x,p.z)/6.2832*8.,ly=(p.y-4.8)/.72; float bar=smoothstep(.09,.05,abs(fract(la)-.5))+smoothstep(.035,.02,abs(ly-.5)); c=mix(vec3(.16,.22,.24),vec3(.05),min(bar,1.)); float core=pow(max(dot(n,-rd),0.),2.5)*(1.-.55*abs(ly*2.-1.)); em=uWarm*uLamp*(1.-min(bar,1.)*.85)*(.75+2.6*core)*(.86+.14*sin(ly*70.));');
  // A moon with its own face instead of a flat disc
  scene = swap(
    scene,
    'c=mix(c,uGlow*1.5+.12,smoothstep(1.-.00065*uDisc*uDisc,1.-.0005*uDisc*uDisc,s)*sharp);',
    'float dk=smoothstep(1.-.00065*uDisc*uDisc,1.-.0005*uDisc*uDisc,s)*sharp; if(dk>0.){ vec3 mu=normalize(cross(uSunDir,vec3(0.,1.,0.))),mv=cross(mu,uSunDir); vec2 mp=vec2(dot(rd,mu),dot(rd,mv))*62./uDisc; float sea=smoothstep(.42,.66,fb(mp*1.25+4.)); c=mix(c,mix(uGlow*1.5+.12,mix(vec3(.88,.86,.78),vec3(.5,.54,.58),sea*.75)*(1.-.22*dot(mp,mp)*.25),uNight),dk); } c+=uGlow*uNight*pow(s,420./uDisc)*.5*sharp;',
  );
  const LAY = `precision highp float;uniform sampler2D uStill,uWater;uniform vec2 uRes;
void main(){vec2 p=gl_FragCoord.xy/uRes;vec4 s=texture2D(uStill,p);gl_FragColor=vec4(s.rgb+texture2D(uWater,p).rgb*s.a,1.);}`;

  const packs = Object.fromEntries([...AppParts.SEASONS, ...AppParts.FESTIVALS].map((p) => [p.id, p]));
  const lookOf = (id) => fullLook(packs[id]?.scene ?? null);
  const TAU = Math.PI * 2;

  /** Values of a frame: where the eye is, which way it looks, the hour, how lit the lamp is, how far the beam has turned. */
  const START = { x: 0, y: 1.75, z: 12.5, pan: 0, shift: 0.3, zoom: 1.36, tilt: 0.06, hour: 20, open: 0, turn: 0, wear: 1, tall: 0 };

  function uniforms(frame) {
    const v = frame.values;
    const dark = Landing.theme === 'dark';
    const theme = dark ? 'dark' : 'light';
    const look = mixLooks(frame.before ?? lookOf(frame.look), lookOf(frame.look), GlStage.glide(v.wear));
    const hour = ((v.hour % 24) + 24) % 24;
    const sky = scenerySky(skyAt(frame.sky ?? theme, hour), look, frame.sky ?? theme);
    const night = sky.night;
    const worn = lookUniforms(look, dark ? 1 : night);
    const narrow = frame.aspect < 0.95;
    const zoom = v.zoom * (narrow ? 1.18 : 1);
    const shift = narrow ? (frame.narrowShift ?? 0.02) : v.shift * Math.min(1.35, frame.aspect / 1.6);
    const tilt = v.tilt + (narrow ? (frame.narrowTilt ?? 0) : 0);
    // The disc is never cut by the top edge
    const highest = (((0.44 - (0.07 * worn.uDisc) / zoom) * zoom + tilt) / 1.72) * 0.86;
    const up = night > 0.3 || dark ? Math.min(sky.sun, highest) : sky.sun;
    const at = frame.sunAt ?? -0.15;
    const sun = [at, up, -0.86];
    const far = Math.hypot(...sun);
    return {
      uTop: linear(sky.top),
      uLow: linear(sky.low),
      uGlow: linear(sky.glow),
      uSea: linear(sky.sea),
      uNight: night,
      uRock: linear(dark ? '#5a5f66' : '#8b8478'),
      uBand: linear('#c8452f'),
      uWarm: linear('#ffc877'),
      uSunDir: sun.map((n) => n / far),
      uLamp: Math.min(1, v.open * 4) * (dark ? 1 : 0.55 + 0.45 * night),
      uYaw: Math.PI + 0.78 + v.turn * TAU,
      uHour: hour,
      uIntro: 1,
      uShift: shift,
      uZoom: zoom,
      uTilt: tilt,
      uEye: [v.x, v.y, v.z],
      uPan: v.pan,
      ...worn,
      ...seaDrift(frame.lived),
      horizon: 0.5 - tilt / zoom,
    };
  }

  function paint(frame, stage, mode) {
    const { horizon, ...u } = uniforms(frame);
    const { scene: draw, lay } = stage.programs;
    if (mode === 'moving' || !stage.alive) {
      const size = stage.size(frame, mode === 'moving' ? 'moving' : 'rest');
      return stage.show(frame, size, () => draw.draw({ ...u, uRes: size, uPart: 0 }));
    }
    frame.still ??= undefined;
    frame.layers ??= { still: stage.layer(), water: stage.water };
    if (mode === 'rest') {
      const size = stage.size(frame, 'rest');
      frame.layers.still.into(size, () => draw.draw({ ...u, uRes: size, uPart: 1 }));
    }
    const { gl } = stage;
    const wet = stage.size(frame, 'alive');
    frame.layers.water.into(wet, () => {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, wet[0], Math.max(1, Math.ceil(wet[1] * Math.min(1, horizon)) + 3));
      draw.draw({ ...u, uRes: wet, uPart: 2 });
      gl.disable(gl.SCISSOR_TEST);
    });
    const box = frame.box;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (box[0] * box[1])));
    const size = box.map((n) => Math.round(n * scale));
    stage.show(frame, size, () => lay.draw({ uRes: size, uStill: frame.layers.still, uWater: frame.layers.water }));
  }

  function createStage(onReady) {
    const stage = new GlStage.Stage({ programs: { scene, lay: LAY }, paint, onReady });
    if (stage.gl) stage.water = stage.layer();
    return stage;
  }

  /** Another season comes over the island. */
  function wear(frame, id, ms = 1800) {
    if (frame.look === id) return;
    frame.before = mixLooks(frame.before ?? lookOf(frame.look), lookOf(frame.look), GlStage.glide(frame.values.wear));
    frame.look = id;
    frame.values.wear = 0;
    return frame.go({ wear: 1 }, ms);
  }

  window.WatchScene = { createStage, wear, START, packs, mix };
})();
