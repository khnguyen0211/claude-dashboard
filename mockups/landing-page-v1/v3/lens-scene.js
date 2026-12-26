// The lens of v3 as a scene: which panel is on duty, how far the drum has turned, how bright the lamp burns.
(() => {
  const { linear } = AppParts;
  const PANEL = Math.PI / 3;
  /** turn: in panels; px py: where the lamp stands in the picture (0 0 = the middle); dist: the eye's distance. */
  const START = { turn: 0, lamp: 1, px: 0, py: 0, zoom: 1, pitch: 0.06, dist: 9.4, fog: 1, across: 0, duty: 0 };
  const ROOM = {
    light: { top: '#bcd4d3', low: '#e9f1ee', floor: '#8fa9a7' },
    dark: { top: '#061620', low: '#0c2632', floor: '#03090d' },
  };
  function paint(frame, stage, mode) {
    const v = frame.values;
    const dark = frame.dark ?? Landing.theme === 'dark';
    const room = ROOM[dark ? 'dark' : 'light'];
    const size = stage.size(frame, mode === 'alive' ? 'alive' : mode);
    const narrow = frame.aspect < 0.9;
    stage.show(frame, size, () =>
      stage.programs.lens.draw({
        uRes: size,
        uPlace: narrow ? (frame.narrowAt ?? [0, -0.16]) : [v.px, v.py],
        uYaw: (v.turn + 0.5) * PANEL,
        uLamp: v.lamp * (dark ? 1 : 0.92),
        uDark: dark ? 1 : 0,
        uZoom: v.zoom * (narrow ? (frame.narrowZoom ?? 1.5) : 1),
        uPitch: v.pitch,
        uDist: v.dist,
        uDuty: ((v.duty % 6) + 6) % 6,
        uDuty2: frame.second === undefined ? -1 : (((v.duty + frame.second) % 6) + 6) % 6,
        uTime: frame.lived,
        uFog: v.fog * (dark ? 0.62 : 0.34),
        uAcross: v.across,
        uWallTop: linear(room.top),
        uWallLow: linear(room.low),
        uFloor: linear(room.floor),
      }),
    );
  }
  const createStage = (onReady) => {
    const stage = new GlStage.Stage({ programs: { lens: LENS_SHADER }, paint, onReady });
    return stage;
  };
  window.LensScene = { createStage, START, PANEL };
})();
