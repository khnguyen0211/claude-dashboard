// The app's own sea and lighthouse (web/admin/scene/lighthouse-shader.ts) for the landing page (plan 17): the same shader with a camera
// that can stand anywhere, a moon with a face and a lantern that holds from near. Nothing is copied: each change replaces one
// known piece, and a piece that is no longer there throws (test/unit/web/landing-scene.test.ts), never a wrong picture.
import { LIGHTHOUSE_SHADER } from '../../admin/scene/lighthouse-shader.ts';

type Change = readonly [from: string, to: string];

const CAMERA: readonly Change[] = [
  ['uniform vec2 uRes;', 'uniform vec2 uRes; uniform vec3 uEye; uniform float uPan;'],
  ['vec3 ro=vec3(-2.2,1.75,12.5);', 'vec3 ro=uEye;'],
  ['ro.x=0.; ro.x+=0.;', '{float c=cos(uPan),s=sin(uPan);rd.xz=mat2(c,-s,s,c)*rd.xz;}'],
  ['t<11.5?.4:1.', 't<length(LP-ro)+1.6?.4:1.'],
];

/** The lamp shines over the gallery, not down its own tower; the lantern has bars and is brightest in the middle. */
const LANTERN: readonly Change[] = [
  [
    'col+=c*uWarm*uLamp*max(dot(n,normalize(L)),0.)*(.9/(1.+l*.55));',
    'bool own=length(p.xz)<.7&&p.y<4.45; col+=c*uWarm*uLamp*(own?.1*smoothstep(2.6,4.4,p.y):max(dot(n,normalize(L)),0.)*(.9/(1.+l*.55)));',
  ],
  [
    'c=vec3(.25);em=uWarm*uLamp*2.2;',
    'float la=atan(p.x,p.z)/6.2832*8.,ly=(p.y-4.8)/.72; float bar=smoothstep(.09,.05,abs(fract(la)-.5))+smoothstep(.035,.02,abs(ly-.5)); c=mix(vec3(.16,.22,.24),vec3(.05),min(bar,1.)); float core=pow(max(dot(n,-rd),0.),2.5)*(1.-.55*abs(ly*2.-1.)); em=uWarm*uLamp*(1.-min(bar,1.)*.85)*(.75+2.6*core)*(.86+.14*sin(ly*70.));',
  ],
];

const SKY: readonly Change[] = [
  ['smoothstep(.42,.0,length(fract(g)-.5))', 'smoothstep(.3,.0,length(fract(g)-.5))'],
  [
    'c=mix(c,uGlow*1.5+.12,smoothstep(1.-.00065*uDisc*uDisc,1.-.0005*uDisc*uDisc,s)*sharp);',
    'float dk=smoothstep(1.-.00065*uDisc*uDisc,1.-.0005*uDisc*uDisc,s)*sharp; if(dk>0.){ vec3 mu=normalize(cross(uSunDir,vec3(0.,1.,0.))),mv=cross(mu,uSunDir); vec2 mp=vec2(dot(rd,mu),dot(rd,mv))*62./uDisc; float sea=smoothstep(.42,.66,fb(mp*1.25+4.)); c=mix(c,mix(uGlow*1.5+.12,mix(vec3(.88,.86,.78),vec3(.5,.54,.58),sea*.75)*(1.-.22*dot(mp,mp)*.25),uNight),dk); } c+=uGlow*uNight*pow(s,420./uDisc)*.5*sharp;',
  ],
];

export function withChanges(source: string, changes: readonly Change[]): string {
  return changes.reduce((shader, [from, to]) => {
    if (shader.split(from).length !== 2) throw new Error(`the app's shader has changed, look again at: ${from}`);
    return shader.replace(from, () => to);
  }, source);
}

export const WATCH_SHADER = withChanges(LIGHTHOUSE_SHADER, [...CAMERA, ...LANTERN, ...SKY]);

/** The picture at rest with the water of this moment laid into it. */
export const LAY_SHADER = `precision highp float;uniform sampler2D uStill,uWater;uniform vec2 uRes;
void main(){vec2 p=gl_FragCoord.xy/uRes;vec4 s=texture2D(uStill,p);gl_FragColor=vec4(s.rgb+texture2D(uWater,p).rgb*s.a,1.);}`;
