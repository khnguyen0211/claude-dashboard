// A lighthouse on a rock. Materials: 1 rock, 2 tower, 3 dark metal, 4 lamp glass, 5 roof, 6 house.
export const lighthouse = {
  beam: true,
  glsl: `
const vec3 BOX_MIN = vec3(-5., -1.6, -2.8), BOX_MAX = vec3(5.4, 6.2, 2.8), LAMP = vec3(0., 5.18, 0.);
vec2 map(vec3 p) {
  float rough = fbm(p.xz * 1.3 + p.y * .7) * .75;
  float rock = (length((p - vec3(.3, -.55, 0.)) / vec3(3.5, 1.5, 2.1)) - 1.) * 1.35;
  rock = melt(rock, (length((p - vec3(-2.6, -.5, .7)) / vec3(1.3, .9, .9)) - 1.) * .85, .5);
  vec2 d = vec2((rock - rough * .55 + .16) * .7, 1.);
  vec3 t = p - vec3(0., .8, 0.);
  d = nearer(d, vec2(cone(t, 3.7, .62, .4), 2.));
  d = nearer(d, vec2(cone(t - vec3(0, 3.68, 0), .12, .62, .66), 3.));                              // the gallery
  d = nearer(d, vec2(max(abs(length(t.xz) - .62) - .012, abs(t.y - 4.08) - .015), 3.));            // its rail
  d = nearer(d, vec2(cone(t - vec3(0, 3.8, 0), .92, .3, .3), 4.));
  d = nearer(d, vec2(cone(t - vec3(0, 4.72, 0), .5, .42, .03), 5.));
  vec3 g = p - vec3(1.75, 1.02, -.05);
  d = nearer(d, vec2(box(g, vec3(.62, .3, .42)), 6.));
  vec3 k = g - vec3(0, .3, 0);
  d = nearer(d, vec2(max(box(k - vec3(0, .17, 0), vec3(.68, .2, .5)), dot(vec2(abs(k.z), k.y), vec2(.62, .78)) - .29) * .9, 5.));
  return d;
}
vec3 paint(float m, vec3 p, vec3 n, inout vec3 shines) {
  if (m > 5.5) {
    vec3 g = p - vec3(1.75, 1.02, -.05);
    bool window = g.z > .4 && abs(abs(g.x) - .23) < .11 && abs(g.y + .02) < .11;
    if (window) shines = uWarm * (.25 + .75 * uLamp) * max(uNight, uLamp * .45);
    return window ? vec3(.08) : vec3(.8, .78, .72);
  }
  if (m > 4.5) return vec3(.52, .055, .025);
  if (m > 3.5) { shines = uWarm * uLamp * 2.2; return vec3(.25); }
  if (m > 2.5) return vec3(.09, .1, .12);
  if (m > 1.5) return mix(vec3(.86, .85, .81), vec3(.58, .06, .028), step(.5, fract((p.y - .8) / 1.48 + .02)));   // painted bands
  return mix(vec3(.26, .23, .19), vec3(.12, .2, .08), smoothstep(.55, .85, n.y) * step(.75, p.y)) * (.55 + .6 * fbm(p.xy * 3. + p.z));
}`,
};
