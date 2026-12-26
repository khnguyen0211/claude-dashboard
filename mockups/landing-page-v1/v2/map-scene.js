// The archipelago of v2 as a scene: which island has the light, how the boats go, the sea of the morning or of the night.
(() => {
  const { linear, mix, seaDrift } = AppParts;
  const packs = Object.fromEntries([...AppParts.SEASONS, ...AppParts.FESTIVALS].map((p) => [p.id, p]));
  const TAU = Math.PI * 2;
  /** x y z: the eye; ax az: the point it looks at; px py: where that point stands in the picture. */
  const START = { x: 1, y: 17, z: 19, ax: 1, az: -3.6, px: 0, py: 0, fov: 1.9, tide: 0, pass: 1, turn: 0, sail: 0 };
  const AIR = {
    light: { sun: '#ffe9c4', power: 1.5, sky: '#9fcbe0', low: '#d9ecec', sea: '#0c6a80', shoal: '#3fc4b8', glow: '#fff1d0', haze: '#d5e9ea', dir: [-0.66, 0.6, -0.3], night: 0 },
    dark: { sun: '#8fb4e6', power: 0.62, sky: '#2c5583', low: '#1d3f5c', sea: '#04293d', shoal: '#0f6d78', glow: '#b9d3f5', haze: '#071a26', dir: [0.5, 0.62, -0.42], night: 1 },
  };
  const unit = (v) => v.map((n) => n / Math.hypot(...v));

  function uniforms(frame) {
    const v = frame.values;
    const theme = frame.air ? frame.air() : Landing.theme;
    const air = AIR[theme];
    const pack = packs[frame.look ?? 'summer'];
    const { leaf, leaf2, grass, snow, flowers, lights } = pack.scene;
    const tint = pack.scene[theme === 'dark' ? 'evening' : 'air'];
    const worn = frame.look ? 0.32 : 0;
    const narrow = frame.aspect < 0.9;
    const back = narrow ? (frame.narrowBack ?? 1.5) : 1;
    const eye = [v.ax + (v.x - v.ax) * back, v.y * back, v.az + (v.z - v.az) * back];
    const near = Math.hypot(eye[0] - v.ax, eye[1], eye[2] - v.az);
    // Where words stand on the picture the beam only sways, on the side without them (frame.sway)
    const yaw = v.turn * TAU + (frame.sway ? 0.42 + 0.5 * Math.sin(frame.lived * 0.13) : 2.5 + frame.lived * 0.16);
    const lit = [0, 0, 0, 0];
    lit[frame.from ?? 0] = Math.max(0, 1 - v.pass * 2.2);
    lit[frame.to ?? 0] = Math.max(lit[frame.to ?? 0], Math.min(1, Math.max(0, v.pass * 2.2 - 1.2)));
    const boats = (frame.boats ?? [null, null, null]).map((b) => (b ? b(v.sail, frame.lived) : [0, 0, 0, -1]));
    return {
      uEye: eye,
      uAt: [v.ax, 0, v.az],
      uPlace: narrow ? [0, frame.narrowUp ?? -0.12] : [v.px, v.py],
      uFov: v.fov,
      uTide: v.tide,
      uNight: air.night,
      uSunDir: unit(air.dir),
      uSun: linear(air.sun).map((n) => n * air.power),
      uSky: linear(mix(air.sky, tint.top, worn)),
      uLow: linear(mix(air.low, tint.low, worn)),
      uSea: linear(mix(air.sea, tint.sea, worn)),
      uShoal: linear(mix(air.shoal, tint.sea, worn * 0.4)),
      uGlow: linear(air.glow),
      uHaze: linear(frame.haze?.[theme] ?? air.haze),
      uHazeAt: [near * (frame.hazeFrom ?? 1.12), near * (frame.hazeTo ?? 1.75)],
      uLit: lit,
      uLeaf: linear(leaf),
      uLeaf2: linear(leaf2),
      uGrass: linear(grass),
      uSnow: snow,
      uFlowers: flowers,
      uFest: lights ? 1 : 0,
      uBulb1: linear(lights?.[0] ?? '#000000'),
      uBulb2: linear(lights?.[1] ?? '#000000'),
      uTime: frame.lived,
      uYaw: yaw,
      uYaw2: yaw,
      uFrom: frame.from ?? 0,
      uTo: frame.to ?? 0,
      uPass: v.pass,
      uBoat1: boats[0],
      uBoat2: boats[1],
      uBoat3: boats[2],
      ...seaDrift(frame.lived * 0.8),
    };
  }

  function paint(frame, stage, mode) {
    const u = uniforms(frame);
    const { land, shore, live } = stage.programs;
    frame.layers ??= { land: stage.layer(), data: stage.layer() };
    // Only the light, the boats and the water move: the islands stay as they were drawn
    const view = JSON.stringify([frame.box, u.uEye, u.uAt, u.uPlace, u.uTide, frame.look, u.uNight, u.uLit.map((n) => Math.round(n * 12))]);
    if (view !== frame.view || (mode === 'rest' && frame.coarse)) {
      frame.coarse = mode === 'moving';
      const size = stage.size(frame, frame.coarse ? 'moving' : 'rest');
      frame.layers.land.into(size, () => land.draw({ ...u, uRes: size }));
      const small = size.map((n) => Math.round(n * (frame.coarse ? 0.7 : 0.6)));
      frame.layers.data.into(small, () => shore.draw({ ...u, uRes: small }));
      frame.view = view;
    }
    const size = stage.size(frame, stage.alive ? 'alive' : 'rest');
    stage.show(frame, size, () => live.draw({ ...u, uRes: size, uLand: frame.layers.land, uData: frame.layers.data }));
  }

  function createStage(onReady) {
    const stage = new GlStage.Stage({ programs: { land: MapShaders.LAND, shore: MapShaders.SHORE, live: MapShaders.LIVE }, paint, onReady });
    if (!stage.software) stage.pixels.alive = 2.1e6;
    return stage;
  }
  /** Where a point of the world is in the frame, 0..1 from its top left corner. */
  function project(frame, [x, y, z]) {
    const u = uniforms(frame);
    const sub = (a, b) => a.map((n, i) => n - b[i]);
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a.reduce((s, n, i) => s + n * b[i], 0);
    const f = unit(sub(u.uAt, u.uEye));
    const r = unit(cross(f, [0, 1, 0]));
    const up = cross(r, f);
    const d = sub([x, y, z], u.uEye);
    const depth = dot(d, f);
    const [px, py] = [(dot(d, r) / depth) * u.uFov + u.uPlace[0], (dot(d, up) / depth) * u.uFov + u.uPlace[1]];
    return [0.5 + px / frame.aspect, 0.5 - py];
  }
  const ISLES = [[0, 0, 3.1, 2.9], [8.7, -5.2, 2.5, 2.1], [-8.6, 3.2, 2.6, 2.3], [2.6, -11.6, 2.3, 2]];
  /** A boat that goes round a place at its own quiet pace. */
  const round = (cx, cz, rx, rz, phase, speed) => (sail, lived) => {
    const a = phase + lived * speed;
    const way = Math.sign(speed);
    return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz, Math.atan2(-Math.sin(a) * rx * way, Math.cos(a) * rz * way), 0.8];
  };
  /** A boat that leaves its pier once: from, over, to. */
  const leave = (a, b, c) => (sail) => {
    const at = (t) => [0, 1].map((i) => (1 - t) * (1 - t) * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]);
    const [p, q] = [at(sail), at(Math.min(1, sail + 0.01))];
    const [dx, dz] = sail > 0.985 ? [c[0] - b[0], c[1] - b[1]] : [q[0] - p[0], q[1] - p[1]];
    return [p[0], p[1], Math.atan2(dx, dz), Math.min(1, Math.sin(Math.min(1, sail) * Math.PI) * 1.6)];
  };
  window.MapScene = { round, leave, createStage, START, project, ISLES, AIR };
})();
