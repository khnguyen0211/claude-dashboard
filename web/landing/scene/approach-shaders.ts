// The two small shaders of the opening (plan 20). The island is what takes the graphics card seconds to prepare; the same picture without it is
// ready almost at once. Both are drawn by the same camera, so laying one over the other changes nothing but the island.
import { HAZE, NIGHT } from './approach.ts';
import { WATCH_SHADER, withChanges } from './watch-shader.ts';

const between = (source: string, from: string, to: string): string => {
  const [start, end] = [source.indexOf(from), source.indexOf(to)];
  if (start < 0 || end < start) throw new Error(`the app's shader has changed, look again at: ${from}`);
  return source.slice(start, end);
};

/** Sky, moon, hills and moving water, without the island and its reflection. */
export const SEA_SHADER = withChanges(WATCH_SHADER, [
  [between(WATCH_SHADER, 'vec2 march(', '\nfloat shadow('), 'vec2 march(vec3 ro,vec3 rd,float mx){return vec2(-1.);}'],
  ['solid?shadeObj(q,hit.y,r):vec3(0.)', 'vec3(0.)'],
  ['tw<40.?map(vec3(p.x,.02,p.z)).x:9.', '9.'],
]);

/** Decimals as GLSL writes them. */
const vec3 = (colour: readonly number[]): string => `vec3(${colour.map((v) => v.toFixed(3)).join(',')})`;

/**
 * From the sea alone (uCome 0) to the whole picture in full light (1). The island joins while it is far away and dark, so nobody sees it
 * appear. uDim: how dark it is before (0 = this picture has no night of its own). The lamp keeps its own colour in the dark.
 */
export const APPROACH_SHADER = `precision highp float;uniform sampler2D uSeaOnly,uWhole;uniform vec2 uRes,uLampAt;uniform float uCome,uDim,uDay,uTall;
void main(){vec2 p=gl_FragCoord.xy/uRes; vec3 c=texture2D(uSeaOnly,p).rgb; float joined=smoothstep(0.,mix(1.,.07,uDim),uCome);
  if(joined>0.) c=mix(c,texture2D(uWhole,p).rgb,joined);
  vec3 night=c*c*${vec3(NIGHT.deep)}+c*${vec3(NIGHT.plain)}; float off=length((p-uLampAt)*vec2(uRes.x/uRes.y,1.))/uTall;
  night=mix(night,c,max(smoothstep(.22,.48,c.r-c.b)*smoothstep(.5,.78,c.r),smoothstep(.16,.05,off)*smoothstep(.76,.94,c.r)));
  vec3 early=mix(night,mix(c,${vec3(HAZE.colour)},${HAZE.share.toFixed(2)}),uDay); gl_FragColor=vec4(mix(c,early,uDim*(1.-uCome)),1.);}`;
