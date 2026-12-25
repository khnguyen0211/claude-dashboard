// The world round the subject, in one fragment shader: sky of the hour, sun or moon, stars, moving water that mirrors everything, a beam
// of light. The subject (subjects/*.js) is a piece of GLSL put in the middle: change it and the world stays.
// Each heavy function (map, shade, sky) keeps as few call sites as possible: the Windows (D3D) compiler inlines every call, and two
// more of them can turn a 1 s compile into 4 s.
const TOOLS = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {                                    // noise on noise: clouds, rock, ripples
  float a = .5, s = 0.;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return s;
}
// ---- shapes: how far p is from them (negative = inside) ----
float ball(vec3 p, float r) { return length(p) - r; }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float cone(vec3 p, float h, float r1, float r2) {      // stands on y = 0, from radius r1 to r2
  return max(length(p.xz) - mix(r1, r2, clamp(p.y / h, 0., 1.)), max(-p.y, p.y - h)) * .93;
}
float melt(float a, float b, float k) {                // two shapes grow into one
  float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
  return mix(b, a, h) - k * h * (1. - h);
}
vec2 nearer(vec2 a, vec2 b) { return a.x < b.x ? a : b; } // (distance, material)
`;

const WORLD = `
vec3 sky(vec3 rd, float sharp) {                       // sharp 0 = as the water mirrors it: no disc, no stars
  float up = max(rd.y, 0.);
  vec3 c = mix(uLow, uTop, pow(clamp(up * 2.1, 0., 1.), .62));
  float s = max(dot(rd, uSunDir), 0.);
  c += uGlow * (pow(s, 6.) * .32 + pow(s, 40.) * .6);
  c = mix(c, uGlow * 1.5 + .12, smoothstep(1. - .00065, 1. - .0005, s) * sharp);
  float cloud = smoothstep(.5, .78, fbm(vec2(rd.x * 2.2 + 3., rd.y * 13.))) * smoothstep(.02, .12, up) * smoothstep(.62, .2, up);
  c = mix(c, mix(uLow, uGlow + uLow * .4, .45) * 1.12, cloud * .55 * sharp);
  if (uNight > .01) {
    vec2 g = rd.xy / (1.2 + abs(rd.z)) * 330., i = floor(g);
    float star = step(.993, hash(i)) * smoothstep(.42, 0., length(fract(g) - .5));
    c += star * uNight * (.35 + .65 * hash(i + 7.)) * smoothstep(.04, .25, up) * sharp * (1. - cloud);
  }
  return c;
}
// Only inside the subject's box: every other ray is done at once, and that is most of the picture.
vec2 march(vec3 ro, vec3 rd, float most) {
  vec3 inv = 1. / rd, a = (BOX_MIN - ro) * inv, b = (BOX_MAX - ro) * inv, lo = min(a, b), hi = max(a, b);
  float t = max(max(lo.x, lo.y), max(lo.z, 0.)), end = min(hi.x, min(hi.y, hi.z));
  if (end < t) return vec2(-1.);
  most = min(most, end);
  for (int i = 0; i < 90; i++) {
    vec2 d = map(ro + rd * t);
    if (d.x < .0015 * (1. + t * .15)) return vec2(t, d.y);
    t += d.x;
    if (t > most) break;
  }
  return vec2(-1.);
}
float shadow(vec3 o, vec3 d) {
  float r = 1., t = .05;
  for (int i = 0; i < 22; i++) {
    float h = map(o + d * t).x;
    r = min(r, 9. * h / t);
    t += clamp(h, .05, .5);
    if (r < .01 || t > 7.) break;
  }
  return clamp(r, 0., 1.);
}
vec3 shade(vec3 p, float material, vec3 rd) {
  vec3 n = vec3(0.);
  for (int i = 0; i < 4; i++) {                        // the normal, with ONE call of map
    vec3 e = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : vec3(1);
    n += e * map(p + e * .003).x;
  }
  n = normalize(n);
  vec3 shines = vec3(0.), c = paint(material, p, n, shines);
  float sun = max(dot(n, uSunDir), 0.);
  if (sun > 0.) sun *= shadow(p + n * .02, uSunDir);
  float corner = clamp(.35 + map(p + n * .25).x * 3., 0., 1.);   // darker where two things meet
  vec3 col = c * (mix(uLow, uTop, .5 + .5 * n.y) * (.62 + .25 * n.y) * corner + uGlow * sun * 1.75);
  vec3 l = LAMP - p;
  col += c * uWarm * uLamp * max(dot(n, normalize(l)), 0.) * (.9 / (1. + dot(l, l) * .55));
  col += c * pow(1. - max(dot(n, -rd), 0.), 3.) * uGlow * .22;    // a rim of the sky's light
  return col + shines;
}
// The light of a beam through the air between the eye and what it sees.
float beam(vec3 ro, vec3 rd, float most, vec3 b) {
  vec3 w = ro - LAMP;
  float bb = dot(rd, b), d = dot(rd, w), e = dot(b, w), dn = max(1. - bb * bb, .0025);
  float t = clamp((bb * e - d) / dn, 0., most), s = max(dot(w + rd * t, b), 0.);
  vec3 q = w + rd * t - b * s;
  float wide = .07 + .062 * s;
  return exp(-dot(q, q) / (wide * wide)) * smoothstep(0., .35, s) / (1. + s * .16) * min(1. / sqrt(dn), 3.);
}
// Two layers of ripples that drift across each other (engine/sea-drift.js): they rise and fade instead of a texture sliding by.
float wave(vec2 w) { return fbm(w * 1.1 + uWindA) + .5 * fbm(w * 2.7 + 9. + uWindB); }

// uPart: 0 the whole picture; 1 without the water (alpha 1 where it goes); 2 the water alone. That split is what makes it cheap:
// the subject is drawn once, then only the water again and again (engine/shader-canvas.js).
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 ro = vec3(0., 1.75, 12.5), rd = normalize(vec3((uv.x - uShift) * uZoom, uv.y * uZoom + uTilt, -1.72));
  float far = rd.y < 0. ? -ro.y / rd.y : 1e4;          // where this ray meets the water
  vec3 wp = ro + rd * min(far, 900.), n = vec3(0, 1, 0), r = rd, q = ro, col;
  vec2 hit = vec2(-1.);
  if (uPart < 1.5) hit = march(ro, rd, min(far, 40.));
  bool solid = hit.x > 0. && hit.x < far, water = !solid && rd.y < 0.;
  if (water && uPart > .5 && uPart < 1.5) { gl_FragColor = vec4(0, 0, 0, 1); return; }
  float seenAt = solid ? hit.x : water ? far : 60., height = 0., mirror = 0.;
  if (solid) q = ro + rd * hit.x;
  if (water) {                                         // turn the ray into its mirror image, then use the same lines below
    vec2 w = wp.xz * vec2(.55, 1.25);
    float e = .06, calm = 1. / (1. + far * .05);
    height = wave(w);
    n = normalize(vec3(-(wave(w + vec2(e, 0)) - height) / e * .17 * calm, 1., -(wave(w + vec2(0, e)) - height) / e * .2 * calm));
    r = reflect(rd, n); r.y = abs(r.y);
    mirror = .03 + .97 * pow(1. - max(dot(n, -rd), 0.), 4.2);     // Fresnel: flat water mirrors, water at your feet is deep
    if (far < 40.) { hit = march(wp + vec3(0, .03, 0), r, 14.); solid = hit.x > 0.; q = wp + r * hit.x; }
  }
  vec3 seen = solid ? shade(q, hit.y, r) : sky(r, water ? 0. : 1.);
  col = seen;
  if (water) {
    float s = max(dot(r, uSunDir), 0.);
    col = mix(uSea * (.55 + .45 * uLow), seen, clamp(mirror, 0., .92)) + uGlow * (pow(s, 220.) * 2.4 + pow(s, 28.) * .16);
    col += uWarm * uLamp * pow(max(dot(r, normalize(LAMP - wp)), 0.), 60.) * 1.1;
    float foam = far < 40. ? map(vec3(wp.x, .02, wp.z)).x : 9.;
    col = mix(col, vec3(.9) * (uLow * .8 + .1), smoothstep(.3 + .22 * height, .02, foam) * .6);
    col = mix(col, uLow, smoothstep(30., 150., far) * .8);        // the air between: no hard line at the horizon
  }
  vec3 b = normalize(vec3(cos(uYaw), -.035, sin(uYaw)));
  col += uWarm * uLamp * uBeam * (beam(ro, rd, seenAt, b) + .55 * beam(ro, rd, seenAt, -b)) * .62;
  float near = max(dot(rd, normalize(LAMP - ro)), 0.);
  col += uWarm * uLamp * (pow(near, 900.) * .9 + pow(near, 90.) * .16);
  col /= 1. + max(max(col.r, col.g), col.b) * .16;     // bright parts bend instead of burning out
  // the grain hides the steps of an 8-bit gradient
  gl_FragColor = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 200., uPart > .5 ? 0. : 1.);
}`;

/** `subject` = GLSL with BOX_MIN, BOX_MAX, LAMP, `vec2 map(vec3 p)` and `vec3 paint(float material, vec3 p, vec3 n, inout vec3 shines)`. */
export const worldShader = (subject) => `precision highp float;
uniform vec2 uRes, uWindA, uWindB;
uniform float uPart, uNight, uLamp, uBeam, uYaw, uShift, uZoom, uTilt;
uniform vec3 uTop, uLow, uGlow, uSea, uWarm, uSunDir;
${TOOLS}${subject}${WORLD}`;
