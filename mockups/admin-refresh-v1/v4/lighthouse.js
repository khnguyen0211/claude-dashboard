// The sea of v4. Locked: the lighthouse stands dark in the light of the real hour. Unlocked: the lamp is lit, the beam goes
// once around over the water and comes to rest across the bay: the machine is on and one account lights it. A new minute
// or another account = one more slow turn. Ray-marched in one fragment shader. Exposes window.Lighthouse.
(function () {
  const FRAG = `
uniform float uDark,uHour,uOpen,uIntro,uPulse,uLamp,uYaw,uNight,uShift,uZoom,uTilt; uniform vec3 uTop,uLow,uGlow,uSea,uRock,uBand,uWarm,uSunDir;
float h1(float n){return fract(sin(n)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float cone(vec3 p,float h,float r1,float r2){float t=clamp(p.y/h,0.,1.);return max(length(p.xz)-mix(r1,r2,t),max(-p.y,p.y-h))*.93;}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
const vec3 LP=vec3(0.,5.18,0.);
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
// materials: 1 rock 2 tower 3 dark metal 4 lamp glass 5 roof 6 house 7 grass
vec2 map(vec3 p){
  float n=fb(p.xz*1.3+p.y*.7)*.75; vec3 q=p-vec3(.3,-.55,0.);
  float r=(length(q/vec3(3.5,1.5,2.1))-1.)*1.35; r=sm(r,(length((p-vec3(-2.6,-.5,.7))/vec3(1.3,.9,.9))-1.)*.85,.5); r=sm(r,(length((p-vec3(3.4,-.35,.4))/vec3(1.,.75,.8))-1.)*.7,.4); r=(r-n*.55+.16)*.7;
  vec2 d=vec2(r,p.y>.83+n*.25?7.:1.);
  vec3 t=p-vec3(0.,.8,0.); d=U(d,vec2(cone(t,3.7,.62,.4),2.)); d=U(d,vec2(cone(t-vec3(0.,3.68,0.),.12,.62,.66),3.));
  float rail=max(abs(length(t.xz)-.62)-.012,abs(t.y-4.08)-.015); d=U(d,vec2(rail,3.));
  d=U(d,vec2(cone(t-vec3(0.,3.8,0.),.2,.36,.36),2.)); d=U(d,vec2(cone(t-vec3(0.,4.,0.),.72,.3,.3),4.)); d=U(d,vec2(cone(t-vec3(0.,4.72,0.),.5,.42,.03),5.)); d=U(d,vec2(length(t-vec3(0.,5.26,0.))-.055,3.));
  vec3 g=p-vec3(1.75,1.02,-.05); d=U(d,vec2(bx(g,vec3(.62,.3,.42)),6.)); vec3 k=g-vec3(0.,.3,0.); d=U(d,vec2(max(bx(k-vec3(0.,.17,0.),vec3(.68,.2,.5)),dot(vec2(abs(k.z),k.y),vec2(.62,.78))-.29)*.9,5.)); d=U(d,vec2(bx(g-vec3(.36,.62,-.1),vec3(.07,.2,.07)),6.));
  return d;
}
vec3 sky(vec3 rd,float sharp){
  float e=max(rd.y,0.); vec3 c=mix(uLow,uTop,pow(clamp(e*2.1,0.,1.),.62)); float s=max(dot(rd,uSunDir),0.);
  c+=uGlow*(pow(s,6.)*.32+pow(s,40.)*.6); c+=uGlow*exp(-e*9.)*.24*pow(max(dot(normalize(rd.xz),normalize(uSunDir.xz)),0.),3.);
  c=mix(c,uGlow*1.5+.12,smoothstep(.99935,.9995,s)*sharp);
  float cl=fb(vec2(rd.x*2.2+3.,rd.y*13.)+vec2(uHour*.05,0.)); float m=smoothstep(.5,.78,cl)*smoothstep(.02,.12,e)*smoothstep(.62,.2,e); c=mix(c,mix(uLow,uGlow+uLow*.4,.45)*1.12,m*.55*sharp);
  if(uNight>.01){ vec2 g=rd.xy/(1.2+abs(rd.z))*330.; vec2 i=floor(g); float st=step(.993,h2(i))*smoothstep(.42,.0,length(fract(g)-.5)); c+=st*uNight*(.35+.65*h2(i+7.))*smoothstep(.04,.25,e)*sharp*(1.-m); }
  return c;
}
vec2 march(vec3 ro,vec3 rd,float mx){float t=0.;for(int i=0;i<90;i++){vec2 d=map(ro+rd*t);if(d.x<.0015*(1.+t*.15))return vec2(t,d.y);t+=d.x;if(t>mx)break;}return vec2(-1.);}
float shadow(vec3 o,vec3 d){float r=1.,t=.05;for(int i=0;i<22;i++){float h=map(o+d*t).x;r=min(r,9.*h/t);t+=clamp(h,.05,.5);if(r<.01||t>7.)break;}return clamp(r,0.,1.);}
vec3 beamDir(float y){return normalize(vec3(cos(y),-.035,sin(y)));}
float beam(vec3 ro,vec3 rd,float tm,vec3 b){vec3 w=ro-LP;float bb=dot(rd,b),d=dot(rd,w),e=dot(b,w),dn=max(1.-bb*bb,.0025);float t=(bb*e-d)/dn;t=clamp(t,0.,tm);float s=max(dot(w+rd*t,b),0.);vec3 q=w+rd*t-b*s;float wd=.07+.062*s;return exp(-dot(q,q)/(wd*wd))*smoothstep(0.,.35,s)/(1.+s*.16)*min(1./sqrt(dn),3.);}
vec3 shadeObj(vec3 p,float m,vec3 rd){
  vec3 n=vec3(0.);for(int i=0;i<4;i++){vec3 e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.);n+=e*map(p+e*.003).x;}n=normalize(n);
  vec3 c=uRock*(.55+.6*fb(p.xy*3.+p.z)); vec3 em=vec3(0.);
  if(m>6.5) c=mix(uRock,uSea*1.1+vec3(.02,.05,0.),.55); else if(m>5.5){c=vec3(.8,.78,.72);vec3 g=p-vec3(1.75,1.02,-.05);float win=step(abs(g.x+.22),.11)*step(abs(g.y+.02),.11)+step(abs(g.x-.24),.11)*step(abs(g.y+.02),.11);if(g.z>.4&&win>.5){c=vec3(.08);em=uWarm*(.25+.75*uLamp)*max(uNight,uLamp*.45);}}
  else if(m>4.5) c=uBand*.9; else if(m>3.5){c=vec3(.25);em=uWarm*uLamp*2.2;} else if(m>2.5) c=vec3(.09,.1,.12);
  else if(m>1.5){float y=p.y-.8; c=mix(vec3(.86,.85,.81),uBand,step(.5,fract(y/1.48+.02))); float a=atan(p.x,p.z); if(abs(a-.25)<.1&&abs(y-1.9)<.11||abs(a+.12)<.11&&abs(y-.9)<.12){c=vec3(.07);em=uWarm*uLamp*.8;} if(abs(a-.12)<.24&&y<.42)c=uBand*.35;}
  float sh=max(dot(n,uSunDir),0.); if(sh>0.) sh*=shadow(p+n*.02,uSunDir);
  float ao=clamp(.35+map(p+n*.25).x*3.,0.,1.); vec3 amb=mix(uLow,uTop,.5+.5*n.y); vec3 col=c*(amb*(.62+.25*n.y)*ao+uGlow*sh*1.75);
  vec3 L=LP-p;float l=dot(L,L);col+=c*uWarm*uLamp*max(dot(n,normalize(L)),0.)*(.9/(1.+l*.55)); col+=c*pow(1.-max(dot(n,-rd),0.),3.)*uGlow*.22; return col+em;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y; vec3 ro=vec3(-2.2,1.75,12.5); vec3 rd=normalize(vec3((uv.x-uShift)*uZoom,uv.y*uZoom+uTilt,-1.72)); ro.x=0.; ro.x+=0.;
  float tw=rd.y<0.?-ro.y/rd.y:1e4; vec3 col=vec3(0.); float tm=60.; vec3 b=beamDir(uYaw);
  // first the ray itself, then (on water) its mirror image: the same few lines for both
  vec3 wp=ro+rd*min(tw,900.),n=vec3(0.,1.,0.),r=rd,q=ro; float far=1./(1.+tw*.05),a=0.,fr=0.; vec2 hit=march(ro,rd,min(tw,40.)); bool solid=hit.x>0.&&hit.x<tw, water=!solid&&rd.y<0.; float t=solid?hit.x:-1.;
  if(solid){q=ro+rd*hit.x;tm=hit.x;}
  if(water){ tm=tw; vec2 w=wp.xz*vec2(.55,1.25);float e=.06; a=fb(w*1.1)+.5*fb(w*2.7+9.); float ax=fb((w+vec2(e,0.))*1.1)+.5*fb((w+vec2(e,0.))*2.7+9.),az=fb((w+vec2(0.,e))*1.1)+.5*fb((w+vec2(0.,e))*2.7+9.);
    n=normalize(vec3(-(ax-a)/e*.17*far,1.,-(az-a)/e*.2*far)); r=reflect(rd,n);r.y=abs(r.y); fr=.03+.97*pow(1.-max(dot(n,-rd),0.),4.2); if(tw<40.){hit=march(wp+vec3(0.,.03,0.),r,14.); solid=hit.x>0.; q=wp+r*hit.x;} }
  vec3 seen=solid?shadeObj(q,hit.y,r):vec3(0.);
  if(t>0.) col=seen;
  else if(water){
    vec3 p=wp; vec3 rc=solid?seen:sky(r,.0);
    float s=max(dot(r,uSunDir),0.); vec3 deep=uSea*(.55+.45*uLow); col=mix(deep,rc,clamp(fr,0.,.92)); col+=uGlow*(pow(s,220.)*2.4+pow(s,28.)*.16);
    vec2 bp=p.xz-LP.xz;float along=dot(bp,normalize(b.xz)),off=length(bp-normalize(b.xz)*along);col+=uWarm*uLamp*(along>0.?exp(-off*off/(.5+along*along*.012))*.34/(1.+along*.07):0.)*(.5+.9*a);
    vec3 lr=normalize(LP-p);col+=uWarm*uLamp*pow(max(dot(r,lr),0.),60.)*1.1;
    float foam=tw<40.?map(vec3(p.x,.02,p.z)).x:9.;col=mix(col,vec3(.9)*(uLow*.8+.1),smoothstep(.3+.22*a,.02,foam)*.6);
    col=mix(col,sky(normalize(vec3(rd.x,.004,rd.z)),0.),smoothstep(30.,150.,tw)*.85);
  } else {
    col=sky(rd,1.); float hill=.035+.05*fb(vec2(rd.x/abs(rd.z)*3.1+5.,1.))-.028; hill*=smoothstep(.9,.0,abs(rd.x/abs(rd.z)+.9)-.35); if(rd.y/abs(rd.z)<hill) col=mix(uLow,uTop,.75)*.72;
  }
  float bi=beam(ro,rd,tm,b)+.55*beam(ro,rd,tm,-b); col+=uWarm*uLamp*bi*.62;
  vec3 v=normalize(LP-ro);float hl=max(dot(rd,v),0.);float blk=t>0.&&t<11.5?.4:1.;col+=uWarm*uLamp*(pow(hl,900.)*.9+pow(hl,90.)*.16)*blk;
  col*=.82+.18*uIntro; col=col/(1.+max(max(col.r,col.g),col.b)*.16); gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2))+(h2(gl_FragCoord.xy)-.5)/200.,1.);
}`;
  // colour of the hour: light theme = clear air, dark theme = the same hour in deep, saturated evening tones
  const DAY = [[0, { top: '#12264f', low: '#3a5f86', glow: '#7f9fc4', sea: '#0d3550', sun: 0.3, night: 1 }], [5, { top: '#33508a', low: '#e39a86', glow: '#ff9f7a', sea: '#1c4a62', sun: 0.1, night: 0.5 }], [7, { top: '#6fb0cf', low: '#ffdcb6', glow: '#ffc58a', sea: '#1c6c7c', sun: 0.18, night: 0 }],
    [10, { top: '#4fadd0', low: '#cfeef0', glow: '#fff2d2', sea: '#107c86', sun: 0.55, night: 0 }], [15, { top: '#4fa9c9', low: '#d3eeee', glow: '#ffeac0', sea: '#0f7a80', sun: 0.42, night: 0 }], [17, { top: '#4c86b0', low: '#ffc79a', glow: '#ff9a5c', sea: '#1d5f74', sun: 0.16, night: 0 }], [18.6, { top: '#2f4a86', low: '#f08a72', glow: '#ff7a55', sea: '#1e4460', sun: 0.07, night: 0.35 }], [20.5, { top: '#14285a', low: '#48618f', glow: '#7f93c4', sea: '#0f3350', sun: 0.3, night: 1 }]];
  const NIGHT = [[0, { top: '#050b1f', low: '#12304a', glow: '#4d79a8', sea: '#04202e', sun: 0.32, night: 1 }], [5, { top: '#101c46', low: '#a5524f', glow: '#e0674c', sea: '#0a2a3b', sun: 0.08, night: 0.7 }], [7, { top: '#133456', low: '#8f6660', glow: '#d07c50', sea: '#0c3c4b', sun: 0.13, night: 0.15 }],
    [11, { top: '#08304c', low: '#2f7181', glow: '#7f8a72', sea: '#05323d', sun: 0.36, night: 0 }], [15, { top: '#0a2746', low: '#5c5a70', glow: '#c06a48', sea: '#052d3b', sun: 0.13, night: 0 }], [17, { top: '#0f1c48', low: '#8c4552', glow: '#e0603a', sea: '#0a2538', sun: 0.07, night: 0.2 }], [18.6, { top: '#0c1a40', low: '#9a4353', glow: '#e4573f', sea: '#08243a', sun: 0.05, night: 0.6 }], [20.5, { top: '#060d26', low: '#1a3457', glow: '#5a7fb5', sea: '#041d2c', sun: 0.3, night: 1 }]];

  window.Lighthouse = Stage.make({
    frag: FRAG,
    ms: { intro: 1800, open: 3600, pulse: 5200 },
    uniforms(v) {
      const c = Stage.at(v.dark ? NIGHT : DAY, v.hour), aspect = v.w / v.h, band = v.mode === 'band', slow = Stage.EASE.io;
      // the tower keeps its place on the right; on a tall screen the camera steps back and looks at it
      const right = band ? 0.2 : aspect > 1.15 ? aspect * 0.225 : 0.02, zoom = band ? 0.94 : aspect > 1.15 ? 1.36 : 1.62;
      const lamp = Math.min(1, v.open * 6), turn = slow(v.open) - 1 + (v.pulse < 1 ? slow(v.pulse) - 1 : 0);
      const az = -0.15 + 0.04 * Math.sin(v.hour), e = c.sun, dir = [az, e, -0.86], n = Math.hypot(...dir);
      return { uTop: c.top, uLow: c.low, uGlow: c.glow, uSea: c.sea, uNight: c.night, uRock: v.dark ? '#5a5f66' : '#8b8478', uBand: '#c8452f', uWarm: '#ffc877', uSunDir: dir.map((x) => x / n), uLamp: lamp * (v.dark ? 1 : 0.55 + 0.45 * c.night), uYaw: Math.PI + 0.78 + turn * Math.PI * 2, uShift: right, uZoom: zoom, uTilt: band ? 0.09 : 0.12 - 0.1 * slow(v.open) * (aspect > 1.15 ? 1 : 0.2) };
    },
  });
})();
