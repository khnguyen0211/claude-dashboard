// A small sailing boat at anchor: the same world, another subject. Materials: 1 hull, 2 deck, 3 mast, 4 sail, 5 lamp.
export const sailBoat = {
  beam: false,
  glsl: `
const vec3 BOX_MIN = vec3(-3., -.8, -1.2), BOX_MAX = vec3(3.2, 5.4, 1.2), LAMP = vec3(-.1, 5.02, 0.);
float hullOf(vec3 p) {                                  // a long ball, cut flat on top, sharper towards the bow (x > 0)
  float bow = smoothstep(-1.4, 2.6, p.x);
  float body = (length((p - vec3(0, .62, 0)) / vec3(2.5, .95, .82 - .3 * bow)) - 1.) * .62;
  return max(body, p.y - .55 - .22 * bow * bow);
}
vec2 map(vec3 p) {
  vec2 d = vec2(hullOf(p), p.y > .5 + .2 * smoothstep(-1.4, 2.6, p.x) ? 2. : 1.);
  d = nearer(d, vec2(box(p - vec3(-.75, .72, 0), vec3(.62, .2, .36)) - .05, 6.));
  d = nearer(d, vec2(cone(p - vec3(-.1, .4, 0), 4.5, .055, .03), 3.));
  d = nearer(d, vec2(max(length(p.yz - vec2(1.15, .0)) - .035, abs(p.x + 1.05) - .98), 3.));      // the boom
  float full = .28 * sin(clamp((p.y - 1.2) / 3.4, 0., 1.) * 3.1416);                              // wind in the sail
  float main = max(max(1.25 - p.y, p.x + .2), dot(p.xy - vec2(-.2, 4.7), normalize(vec2(-3.4, 1.8))));
  float jib = max(max(.95 - p.y + .1 * p.x, -p.x), dot(p.xy - vec2(0., 4.3), normalize(vec2(3.4, 2.25))));
  d = nearer(d, vec2(max(abs(p.z - full * smoothstep(0., -1.4, p.x)) - .015, main) * .7, 4.));
  d = nearer(d, vec2(max(abs(p.z - full * .8 * smoothstep(0., 1.2, p.x)) - .015, jib) * .7, 4.));
  return nearer(d, vec2(ball(p - LAMP, .07), 5.));
}
vec3 paint(float m, vec3 p, vec3 n, inout vec3 shines) {
  if (m > 5.5) return vec3(.72, .68, .58);
  if (m > 4.5) { shines = uWarm * (.3 + uLamp * 2.); return vec3(.3); }
  if (m > 3.5) { shines = uGlow * .07; return vec3(.86, .81, .7) * (.94 + .06 * step(.06, fract(p.y * 1.6))); }
  if (m > 2.5) return vec3(.32, .19, .09);
  if (m > 1.5) return vec3(.42, .27, .13) * (.8 + .2 * step(.12, fract(p.z * 6.)));
  return p.y > .42 ? vec3(.8, .78, .72) : p.y > .14 ? vec3(.03, .1, .16) : vec3(.45, .05, .03);
}`,
};
