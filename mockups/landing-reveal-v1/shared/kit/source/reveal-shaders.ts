// Round landing-reveal-v1: the sea alone (compiles at once) and five ways for the island to appear in it. Used by build.mjs only.
import { WATCH_SHADER, withChanges } from '../../../../../web/landing/scene/watch-shader.ts';

const from = WATCH_SHADER.indexOf('vec2 march(');
const to = WATCH_SHADER.indexOf('\nfloat shadow(');
if (from < 0 || to < from) throw new Error('march() has moved');

/** The same sky, hills, moon and water, without the island. */
export const SEA_SHADER = withChanges(WATCH_SHADER, [
  [WATCH_SHADER.slice(from, to), 'vec2 march(vec3 ro,vec3 rd,float mx){return vec2(-1.);}'],
  ['solid?shadeObj(q,hit.y,r):vec3(0.)', 'vec3(0.)'],
  ['tw<40.?map(vec3(p.x,.02,p.z)).x:9.', '9.'],
]);

/** One shader for each way, so that a page compiles only its own. mode: 1 mist, 2 the lamp calls the tower, 3 focus, 4 the light comes up, 5 sailing in, 6 sailing in by night (4 + 5). uShown 0..1. */
export const revealShader = (mode: number): string => `#define uMode ${mode}.
precision highp float;uniform sampler2D uSeaOnly,uWhole;uniform vec2 uRes,uLampAt;uniform vec3 uMist;
uniform float uShown,uTime,uShore,uRoof,uMid,uHalf,uHasWhole,uBright;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 both(vec2 p,float m){vec3 c=texture2D(uSeaOnly,p).rgb;return m>0.?mix(c,texture2D(uWhole,p).rgb,m):c;}
void main(){vec2 p=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y,s=uShown;vec3 c;
if(uMode<1.5){
  float up=(p.y-uShore)/(uRoof-uShore),side=(p.x-uMid)/uHalf,n=fb(vec2(p.x*asp*2.6-uTime*.045,p.y*7.+uTime*.012));
  float f=clamp(up,0.,1.)*.62+n*.38; c=both(p,uHasWhole*smoothstep(f*.7,f*.7+.3,s));
  float body=exp(-side*side*.9)*smoothstep(-.32,.04,up)*smoothstep(1.12,.1,up);
  c=mix(c,uMist,clamp(body*smoothstep(.16,.66,n+.24*(1.-clamp(up,0.,1.)))*.8*(1.-smoothstep(.12,1.,s-up*.12)),0.,1.));
}else if(uMode<2.5){
  // before the tower there is its light: a point that breathes, then its glow widens and the tower takes shape in it
  vec2 q=(p-uLampAt)*vec2(asp,1.)/(uRoof-uShore); float d=length(q*vec2(1.,.82)),front=s*s*3.1;
  c=both(p,uHasWhole*smoothstep(front,front-.75-s*.5,d)*smoothstep(0.,.12,s));
  float breath=.8+.2*sin(uTime*1.7),point=exp(-d*d*2600.)*1.1+exp(-d*24.)*.42*breath,halo=exp(-d*(3.6-1.6*s))*.5*sin(3.1416*min(1.,s*1.15));
  vec3 warm=vec3(1.,.78,.47); c+=(1.-c)*warm*clamp(point*(1.-smoothstep(.25,.6,s))+max(halo,0.),0.,1.);
}else if(uMode<3.5){
  // a lens that finds its distance: sea and sky are soft, the island arrives in the blur, then everything is sharp
  float m=uHasWhole*smoothstep(0.,.5,s),r=.017*pow(1.-smoothstep(.12,1.,s),1.4),spin=h2(gl_FragCoord.xy)*6.2832; c=vec3(0.); float w=0.;
  if(r<.0004) c=both(p,m); else { for(int i=0;i<30;i++){float k=float(i)+.5,t=k*2.39996+spin*.12,a=sqrt(k/30.);vec3 v=both(clamp(p+vec2(cos(t)/asp,sin(t))*a*r,.001,.999),m);float g=1.+1.6*dot(v,v);c+=v*g;w+=g;} c/=w; }
}else if(uMode<4.5){
  // the island is there before the eye can tell: the light comes up over all of it
  float e=smoothstep(.12,1.,s); c=both(p,uHasWhole*smoothstep(0.,.22,s));
  vec3 night=c*c*vec3(.5,.55,.8)+c*vec3(.1,.12,.2),day=mix(c,vec3(.95,.95,.93),.72); c=mix(uBright>.5?day:night,c,e);
}else if(uMode<5.5){ c=both(p,uHasWhole*s);
}else{
  // 4 + 5: the island joins far away in the dark, the light comes up all along the way, the lamp is lit while it is still rather dark
  float e=s; c=both(p,uHasWhole*smoothstep(0.,.07,s));
  vec3 night=c*c*vec3(.5,.55,.8)+c*vec3(.1,.12,.2),day=mix(c,vec3(.95,.95,.93),.72);
  float lit=length((p-uLampAt)*vec2(asp,1.))/(uRoof-uShore); // the lamp keeps its own colour, also its white middle
  night=mix(night,c,max(smoothstep(.22,.48,c.r-c.b)*smoothstep(.5,.78,c.r),smoothstep(.16,.05,lit)*smoothstep(.76,.94,c.r))); c=mix(uBright>.5?day:night,c,e);
}
gl_FragColor=vec4(c+(h2(gl_FragCoord.xy)-.5)/200.,1.);}`;
