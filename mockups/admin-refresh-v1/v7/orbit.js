// The planet of v7. Locked: the night side, only the cities glow and a thin blue rim shows where the day is. Unlocked: the sun
// breaks over the edge, flares once, and daylight runs over the seas until it stands where the real hour puts it. At night
// the same sunrise ends in a crescent. One fragment shader (noise continents, clouds, city lights, air). Exposes window.Orbit.
(function () {
  const FRAG = `
uniform float uBeta,uSpin,uR,uAir,uDark,uFlare; uniform vec2 uC,uEdge; uniform vec3 uBg,uBg2;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 M=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=M*p*2.03;a*=.5;}return s;}
float fb4(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=M*p*2.03;a*=.5;}return s;}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y; vec2 q=(uv-uC)/uR; float d=length(q);
  vec2 e=normalize(uEdge); vec3 s=normalize(vec3(e*sin(uBeta),-cos(uBeta))); // the sun, from behind the planet (0) round over the edge to the front (pi)
  vec3 col=uBg; float px=1.5/(uRes.y*uR);
  if(uDark>.5){ vec2 g=uv*300.,i=floor(g);float st=step(.996,h2(i))*smoothstep(.4,.0,length(fract(g)-.5));col+=st*vec3(.75,.85,1.)*(.25+.75*h2(i+3.))*mix(.28,1.,smoothstep(-.02,.2,uv.x-uC.x+uR)); }
  vec2 sp=uC+e*uR*tan(min(uBeta,1.45))/.714; // where the sun stands on the picture while it is behind
  float hid=smoothstep(uR*1.01,uR*.965,length(sp-uC)), off=smoothstep(1.25,.75,length(sp));
  if(d<1.){
    float z=sqrt(1.-d*d); vec3 n=vec3(q,z); vec3 w=n; w.yz=R(.2)*w.yz; w.xz=R(uSpin)*w.xz;
    vec3 wp=w*1.55+vec3(3.1,1.7,.4); float warp=fb4(wp*1.3); float c=fbm(wp+warp*.55); float land=smoothstep(.505,.52,c), shallow=smoothstep(.43,.51,c);
    float hgt=smoothstep(.52,.68,c), lat=abs(w.y), dry=fb4(w*3.1+7.);
    vec3 sea=mix(vec3(.004,.028,.085),vec3(.012,.17,.23),shallow*shallow);
    vec3 grd=mix(vec3(.05,.115,.035),vec3(.33,.235,.115),smoothstep(.4,.62,dry)*smoothstep(.75,.2,lat)); grd=mix(grd,vec3(.24,.2,.16),hgt*.6); grd=mix(grd,vec3(.1,.13,.07),smoothstep(.45,.75,lat)*.7);
    vec3 alb=mix(sea,grd,land); float ice=smoothstep(.88,.95,lat+.12*(dry-.5)); alb=mix(alb,vec3(.72,.78,.82),ice);
    float rel=(n3(wp*9.+vec3(.12))-n3(wp*9.))*.055*land; vec3 nn=normalize(n-rel*5.*vec3(.6,.6,.0));
    float dl=dot(nn,s), dg=dot(n,s), day=smoothstep(-.09,.2,dg);
    vec3 cp=w*2.3+vec3(uSpin*.12,2.,1.); float cw=fb4(cp*.9); float cl=fbm(cp*vec3(1.,1.75,1.)+cw*1.35); cl=smoothstep(.525,.76,cl);
    vec3 cs=cp-s*.05; float sh=smoothstep(.525,.76,fb4(cs*vec3(1.,1.75,1.)+cw*1.35));
    vec3 sun=mix(vec3(1.9,.62,.2),vec3(1.75,1.62,1.45),smoothstep(-.02,.42,dg));
    col=alb*(max(dl,0.)*sun*(1.-.55*sh)+vec3(.018,.03,.05)); vec3 hv=normalize(s+vec3(0,0,1.)); col+=(1.-land)*(1.-ice)*(1.-cl)*pow(max(dot(n,hv),0.),70.)*sun*.55*day;
    col=mix(col,vec3(.86,.89,.93)*(max(dg*.92+.08,0.)*sun+vec3(.02,.03,.05)),cl*.9);
    float pop=smoothstep(.44,.66,fb4(w*6.5+2.)), grid=n3(w*95.)*n3(w*210.+4.); float city=land*pop*(smoothstep(.30,.62,grid)*1.5+pop*.10)*(1.-ice); float coast=smoothstep(.505,.52,c)*smoothstep(.56,.52,c); city+=coast*smoothstep(.28,.55,grid)*.8;
    col+=city*vec3(1.,.55,.2)*2.1*(1.-day)*(1.-cl*.75);
    float rim=pow(1.-z,2.6); vec3 air=mix(vec3(.95,.33,.1),vec3(.16,.46,1.),smoothstep(-.12,.3,dg)); col=mix(col,air*1.15,rim*smoothstep(-.22,.35,dg)*.85); col+=vec3(.05,.13,.3)*rim*.5;
    vec3 out1=uBg; col=mix(col,out1,smoothstep(1.-px,1.+px,d));
  } else {
    vec3 n=vec3(q/d,0.); float dg=dot(n,s); float a=exp(-(d-1.)/uAir); vec3 air=mix(vec3(1.,.38,.12),vec3(.2,.52,1.),smoothstep(-.3,.35,dg)); float lit=smoothstep(-.75,.35,dg)*mix(.3,1.,smoothstep(.45,1.2,uBeta));
    if(uDark>.5) col+=air*a*(lit*1.05+.05)+vec3(.05,.13,.32)*a*.35; else col=mix(col,mix(vec3(.38,.66,.92),vec3(1.,.72,.46),smoothstep(.3,-.4,dg)),a*(lit*.75+.12));
  }
  float ds=length(uv-sp), vis=(1.-hid)*off*uFlare; vec2 along=normalize(sp-uC+1e-4); float arc=exp(-abs(length(uv-uC)-uR)*22./uR)*exp(-pow(dot(uv-sp,vec2(-along.y,along.x))*2.2/uR,2.));
  vec3 fl=vec3(1.,.86,.62)*(.0030/(ds*ds+.0011)*exp(-ds*2.6))+vec3(1.,.45,.16)*arc*1.5; float block=d<1.?exp(-(1.-d)*22.):1.; col+=fl*vis*block*(uDark>.5?1.:.55);
  float glow0=hid*smoothstep(uR*.62,uR,length(sp-uC)); col+=vec3(1.,.42,.14)*arc*glow0*.9*uFlare;
  if(uDark<.5&&d>=1.) col=min(col,vec3(1.)); col=col/(1.+max(max(col.r,col.g),col.b)*(d<1.||uDark>.5?.18:0.)); gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2))+(h2(gl_FragCoord.xy)-.5)/200.,1.);
}`;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  window.Orbit = Stage.make({
    frag: FRAG,
    ms: { intro: 2200, open: 4200, pulse: 3000 },
    uniforms(v) {
      const band = v.mode === 'band', wide = innerWidth > 1180, e = Stage.EASE.io(v.open), up = Math.sin((Math.PI * (v.hour - 6)) / 12); // 1 at noon, -1 at midnight
      const rest = up > 0 ? 1.32 + 1.2 * Math.pow(up, 0.8) : 1.3 + 0.62 * up, beta = 0.47 + (rest - 0.47) * e - 0.2 * (1 - Stage.EASE.out(v.intro)), beat = 0.05 * Math.sin(Math.PI * v.pulse);
      const lone = !wide && v.open < 0.5, r = band ? 1.12 : wide ? 0.86 : lone ? 0.2 : 0.6, text = wide ? (Orbit.text?.() ?? 0) : 0, c = band ? [0.32, -0.62] : wide ? [(text - v.w / 2) / v.h + 0.1 + r, -0.43] : lone ? [0.06, 0.02] : [0.22, -0.8]; // the planet starts where the text ends
      return { uBeta: beta + beat, uSpin: v.hour * 0.24 + 1.1 + 0.28 * (1 - e) + beat, uC: c, uR: r, uAir: v.dark ? 0.04 : 0.04, uEdge: [-0.66, 0.75], uFlare: 1, uBg: css(band ? '--space-band' : '--bg'), uBg2: css('--bg') };
    },
  });
})();
