// The house of v5: one machine, five rooms, one for each account. Locked: the front is closed. Unlocked: it swings open like
// a doll's house, and exactly one room is fully lit: the account in use. Changing account moves the light to another room.
// Ray-marched with a parallel (architect's) camera, so the labels of the page can stand exactly beside their rooms.
// Exposes window.House ({ …Stage, rooms }) and House.place(el): puts [data-room] labels on their rooms.
(function () {
  const FRAG = `
uniform float uOpen,uDark,uNight,uZoom,uL[5]; uniform vec2 uPan; uniform vec3 uBg,uAmb,uSun,uSunDir,uWarm,uWall,uRoof,uTrim,uGround,uLeaf,uR0,uR1,uR2,uR3,uR4;
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float rb(vec3 p,vec3 b,float r){return bx(p,b-r)-r;}
float cy(vec3 p,float h,float r){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;} float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
const float W=2.05,F=1.32,D=.86,T=.055;
// inside of the pitched roof: distance to the attic volume
float gable(vec3 p,float w,float h){vec2 q=vec2(abs(p.x),p.y);return max(dot(q,normalize(vec2(h,w)))-w*h/length(vec2(h,w)),-p.y);}
// room of a point: 0 1 ground, 2 3 first floor, 4 attic, -1 outside
float room(vec3 p){if(abs(p.z)>D+.02||abs(p.x)>W)return -1.;if(p.y<F)return p.x<0.?0.:1.;if(p.y<2.*F)return p.x<0.?2.:3.;return gable(p-vec3(0.,2.*F,0.),W,1.5)<.0?4.:-1.;}
// materials: 1 outer wall 2 inner wall/floor 3 roof 4 trim 5 wood 6 white 7 dark 8 leaf 9 cloth 10 lamp 11 ground 12 glass 13 screen 14 stone
vec2 furn(vec3 p){
  vec2 d=vec2(9.,0.);vec3 q;
  // 0: living room: sofa, rug, floor lamp, picture
  if(p.y<F&&p.x<0.){q=p-vec3(-1.25,.0,-.45);d=U(d,vec2(rb(q-vec3(0.,.17,0.),vec3(.44,.13,.2),.05),9.));d=U(d,vec2(rb(q-vec3(0.,.36,-.16),vec3(.44,.2,.07),.05),9.));d=U(d,vec2(rb(vec3(abs(q.x)-.42,q.y-.26,q.z),vec3(.06,.18,.2),.04),9.));
    d=U(d,vec2(cy(p-vec3(-1.05,.015,.2),.012,.42),6.));d=U(d,vec2(cy(p-vec3(-1.05,.16,.2),.012,.17),5.));d=U(d,vec2(cy(p-vec3(-1.05,.08,.2),.08,.02),7.));d=U(d,vec2(cy(p-vec3(-.36,.45,-.5),.45,.012),7.));d=U(d,vec2(cy(p-vec3(-.36,.93,-.5),.09,.12),10.));d=U(d,vec2(bx(p-vec3(-1.25,.92,-D+.02),vec3(.24,.16,.012)),5.));}
  // 1: study: desk, laptop, chair, shelf
  if(p.y<F&&p.x>0.){q=p-vec3(1.05,.0,-.42);d=U(d,vec2(bx(q-vec3(0.,.46,0.),vec3(.5,.018,.22)),5.));d=U(d,vec2(bx(vec3(abs(q.x)-.46,q.y-.23,abs(q.z)-.18),vec3(.016,.23,.016)),5.));
    d=U(d,vec2(bx(q-vec3(-.05,.487,.03),vec3(.13,.007,.09)),6.));vec3 s=q-vec3(-.05,.57,-.07);s.yz=R(-.25)*s.yz;d=U(d,vec2(bx(s,vec3(.13,.085,.005)),13.));d=U(d,vec2(rb(p-vec3(1.,.3,.12),vec3(.13,.02,.13),.02),9.));d=U(d,vec2(rb(p-vec3(1.,.46,.24),vec3(.13,.13,.018),.015),9.));d=U(d,vec2(cy(p-vec3(1.,.14,.12),.14,.018),7.));
    q=p-vec3(1.,1.0,-.76);d=U(d,vec2(bx(q,vec3(.42,.012,.09)),5.));float k=q.x*11.;float id=floor(k);d=U(d,vec2(max(bx(vec3((fract(k)-.5)/11.,q.y-.09-.02*hh(vec2(id,1.)),q.z),vec3(.036,.075+.02*hh(vec2(id,2.)),.06)),abs(q.x+.05)-.32),9.));d=U(d,vec2(cy(p-vec3(1.4,.55,-.45),.07,.05),10.));}
  // 2: bedroom: bed, pillow, bedside lamp
  if(p.y>F&&p.y<2.*F&&p.x<0.){q=p-vec3(-1.25,F,-.3);d=U(d,vec2(rb(q-vec3(0.,.15,0.),vec3(.58,.1,.36),.03),5.));d=U(d,vec2(rb(q-vec3(.06,.27,0.),vec3(.5,.07,.34),.05),9.));d=U(d,vec2(rb(q-vec3(-.42,.36,0.),vec3(.12,.05,.24),.045),6.));d=U(d,vec2(bx(q-vec3(-.6,.3,0.),vec3(.025,.3,.37)),5.));d=U(d,vec2(bx(p-vec3(-.38,F+.17,-.55),vec3(.13,.17,.13)),5.));d=U(d,vec2(cy(p-vec3(-.38,F+.45,-.55),.08,.08),10.));d=U(d,vec2(cy(p-vec3(-1.1,F+.9,-D+.02),.0001,.0001),6.));}
  // 3: music room: piano, plant
  if(p.y>F&&p.y<2.*F&&p.x>0.){q=p-vec3(1.3,F,-.55);d=U(d,vec2(bx(q-vec3(0.,.38,0.),vec3(.44,.38,.13)),7.));d=U(d,vec2(bx(q-vec3(0.,.4,.19),vec3(.42,.02,.09)),6.));d=U(d,vec2(bx(q-vec3(0.,.2,.24),vec3(.44,.012,.02)),7.));d=U(d,vec2(rb(p-vec3(1.3,F+.24,.08),vec3(.22,.03,.09),.02),9.));d=U(d,vec2(cy(p-vec3(1.3,F+.12,.08),.12,.02),7.));
    q=p-vec3(.38,F,-.45);d=U(d,vec2(cy(q-vec3(0.,.12,0.),.12,.11),6.));for(int i=0;i<4;i++){float a=float(i)*1.57;vec3 l=q-vec3(sin(a)*.1,.45+.07*sin(a*3.),cos(a)*.1);l.xy=R(-sin(a)*.6)*l.xy;float k=length(l/vec3(.05,.2,.04));d=U(d,vec2((k-1.)*.035,8.));}d=U(d,vec2(cy(p-vec3(1.6,F+.86,-.55),.07,.07),10.));}
  // 4: attic: trunk, telescope, hanging lamp
  if(p.y>2.*F){q=p-vec3(-.62,2.*F,-.3);d=U(d,vec2(rb(q-vec3(0.,.15,0.),vec3(.28,.15,.18),.03),5.));d=U(d,vec2(bx(q-vec3(0.,.17,.18),vec3(.04,.04,.012)),6.));q=p-vec3(.55,2.*F+.42,-.2);q.xy=R(.6)*q.xy;d=U(d,vec2(cy(q.yxz,.26,.05),6.));d=U(d,vec2(cy(q.yxz-vec3(0.,.25,0.),.03,.062),7.));d=U(d,vec2(bx(p-vec3(.55,2.*F+.2,-.2),vec3(.012,.2,.012)),7.));d=U(d,vec2(cy(p-vec3(0.,2.*F+.92,-.1),.07,.1),10.));d=U(d,vec2(cy(p-vec3(0.,2.*F+1.2,-.1),.2,.006),7.));}
  return d;
}
float win(vec3 p){ // openings of the front: two windows a floor, a door, one round window
  float d=9.;for(int i=0;i<2;i++){float y=(float(i)+.56)*F;d=min(d,bx(vec3(abs(abs(p.x)-1.05)-.0,p.y-y,0.),vec3(.34,.33,1.)));}
  d=max(d,-bx(vec3(p.x-1.05,p.y-.5,0.),vec3(.5,.6,2.)));d=min(d,bx(p-vec3(1.05,.42,0.),vec3(.26,.46,1.)));d=min(d,length(p.xy-vec2(0.,2.*F+.55))-.27);return d;}
vec2 front(vec3 p){ // the front, hinged at its left edge
  vec3 q=p-vec3(-W,0.,D+.05);float a=uOpen*2.18;q.xz=R(-a)*q.xz;q.x-=W;float s=max(min(bx(q-vec3(0.,F,0.),vec3(W,F,.035)),max(gable(q-vec3(0.,2.*F,0.),W,1.5),abs(q.z)-.035)),-win(q));
  vec2 d=vec2(s,1.);float fr=max(abs(win(q)+.0)-.035,abs(q.z)-.055);d=U(d,vec2(fr,4.));
  vec3 w=vec3(abs(q.x)-1.05,q.y,q.z);float mu=min(bx(vec3(w.x,w.y-1.56*F,w.z),vec3(.012,.33,.015)),bx(vec3(w.x,w.y-1.56*F,w.z),vec3(.34,.012,.015)));mu=min(mu,q.x<0.?min(bx(vec3(w.x,w.y-.56*F,w.z),vec3(.012,.33,.015)),bx(vec3(w.x,w.y-.56*F,w.z),vec3(.34,.012,.015))):9.);d=U(d,vec2(mu,4.));
  float gl=max(win(q)+.0,abs(q.z)-.006);d=U(d,vec2(q.x>.7&&q.y<.95?max(max(win(q),abs(q.z)-.02),-0.):gl,q.x>.7&&q.y<.95?3.:12.));return d;}
vec2 map(vec3 p){
  vec2 d=vec2(p.y+.12,11.);d=U(d,vec2(rb(p-vec3(0.,-.09,.35),vec3(2.75,.07,1.9),.04),14.));
  float shell=min(bx(p-vec3(0.,F,0.),vec3(W+T,F+T,D+T)),max(gable(p-vec3(0.,2.*F,0.),W+T,1.5+T),abs(p.z)-D-T));
  float in0=bx(vec3(abs(p.x)-W*.5-.0,p.y-F*.5,p.z-.5),vec3(W*.5-T*.5,F*.5-T*.5,D+.5));float in1=bx(vec3(abs(p.x)-W*.5,p.y-F*1.5,p.z-.5),vec3(W*.5-T*.5,F*.5-T*.5,D+.5));float in2=max(gable(p-vec3(0.,2.*F+T*.5,0.),W-T*1.5,1.5-T*1.5),abs(p.z-.5)-D-.5);
  float hol=min(in0,min(in1,in2));float s=max(shell,-hol);d=U(d,vec2(s,hol<.03?2.:1.));
  vec2 g=vec2(abs(p.x),p.y-2.*F);float sl=dot(g,normalize(vec2(1.5,W)))-W*1.5/length(vec2(1.5,W));float ro=max(max(abs(sl-.1)-.05,abs(p.z)-D-.2),-(p.y-2.*F+.22));d=U(d,vec2(ro*.95,3.));
  d=U(d,vec2(bx(p-vec3(1.15,3.75,-.35),vec3(.17,.5,.17)),1.));d=U(d,vec2(bx(p-vec3(1.15,4.27,-.35),vec3(.21,.04,.21)),4.));
  if(hol<.06)d=U(d,furn(p));
  if(shell<4.)d=U(d,front(p));
  vec3 t=p-vec3(2.95,0.,.55);d=U(d,vec2(cy(t-vec3(0.,.4,0.),.45,.05),5.));float b=min(length(t-vec3(0.,1.35,0.))-.58,min(length(t-vec3(.3,1.05,.2))-.36,length(t-vec3(-.28,1.75,-.1))-.36));b+=.035*sin(t.x*17.)*sin(t.y*15.)*sin(t.z*16.);d=U(d,vec2(b*.8,8.));
  vec3 u=vec3(p.x+.9,p.y-.12,p.z-1.55);d=U(d,vec2((length(u/vec3(.55,.24,.22))-1.)*.2,8.));return d;
}
float sh(vec3 o,vec3 d,float mx,float k){float r=1.,t=.03;for(int i=0;i<30;i++){float h=map(o+d*t).x;if(h<.001)return 0.;r=min(r,k*h/t);t+=clamp(h,.02,.3);if(t>mx)break;}return clamp(r,0.,1.);}
vec3 lampAt(float r){return r<.5?vec3(-1.,1.02,-.05):r<1.5?vec3(1.,1.05,-.05):r<2.5?vec3(-1.,2.36,-.05):r<3.5?vec3(1.,2.36,-.05):vec3(0.,3.5,-.05);}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y*uZoom+uPan;vec3 f=-normalize(vec3(.36,.3,1.)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);vec3 ro=vec3(0.,1.9,0.)+r*uv.x+u*uv.y-f*9.;
  float t=0.,m=0.;for(int i=0;i<110;i++){vec2 h=map(ro+f*t);if(h.x<.0014){m=h.y;break;}if(m>0.)break;t+=h.x*.96;if(t>22.)break;}
  vec3 p=ro+f*t,col=uBg;
  if(m>0.){
    vec3 n=vec3(0.);for(int i=0;i<4;i++){vec3 e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.);n+=e*map(p+e*.001).x;}n=normalize(n);
    float id=room(p-n*.0+vec3(0.,.0,0.)+n*.03);vec3 rc=id<.5?uR0:id<1.5?uR1:id<2.5?uR2:id<3.5?uR3:uR4;float L=id<-.5?0.:id<.5?uL[0]:id<1.5?uL[1]:id<2.5?uL[2]:id<3.5?uL[3]:uL[4];
    vec3 c=uWall;vec3 em=vec3(0.);float sp=0.;
    if(m<1.5){c=uWall*(.97+.03*step(.12,fract(p.y*7.)));} else if(m<2.5){c=n.y>.6?mix(vec3(.42,.25,.13),vec3(.5,.31,.17),step(.5,fract(p.x*4.)))*1.05:rc;if(id<-.5)c=uTrim;}
    else if(m<3.5)c=uRoof*(.9+.1*step(.14,fract((p.y+p.x*.0)*8.)));else if(m<4.5)c=uTrim;else if(m<5.5)c=vec3(.45,.26,.13);else if(m<6.5)c=vec3(.82,.8,.75);else if(m<7.5)c=vec3(.06,.065,.08);else if(m<8.5)c=uLeaf*(.92+.16*sin(p.x*23.+sin(p.y*19.))*sin(p.y*21.+p.z*17.));
    else if(m<9.5)c=mix(rc.zxy,vec3(.75),.12)*1.1;else if(m<10.5){c=vec3(.7,.6,.45);em=uWarm*L*1.5;}else if(m<11.5)c=uGround;else if(m<12.5){c=vec3(.12,.17,.2)*(1.-.3*uNight);sp=.6;}else if(m<13.5){c=vec3(.03);em=vec3(.25,.6,.8)*L*.7;}else c=uGround*.86;
    float dl=max(dot(n,uSunDir),0.),ls=1.;bool ins=id>-.5;vec3 lv=lampAt(id)-p;float lq=length(lv);
    for(int i=0;i<2;i++){if(i==0&&dl<=0.)continue;if(i==1&&!ins)continue;float s=sh(p+n*.011,i==0?uSunDir:lv/lq,i==0?7.:lq-.12,i==0?14.:7.);if(i==0)dl*=s;else ls=s;}
    float ao=1.;for(int i=1;i<3;i++){float s=float(i)*.12;ao-=(s-map(p+n*s).x)*1.6/float(i);}ao=clamp(ao,.0,1.);
    float inside=id>-.5?1.:0.;vec3 li=uAmb*(.62+.38*n.y)*ao*mix(1.,.36,inside)+uSun*dl*mix(1.,.55,inside);
    if(inside>.5){vec3 v=lampAt(id)-p;float q=dot(v,v);vec3 vn=v/sqrt(q);float s=ls;li+=uWarm*L*(max(dot(n,vn),0.)*.85+.15)*mix(.35,1.,s)*1.65/(.35+q*1.15)*mix(.6,1.,ao);}
    else {for(int k=0;k<5;k++){float w=k==0?uL[0]:k==1?uL[1]:k==2?uL[2]:k==3?uL[3]:uL[4];if(w<.02)continue;vec3 v=lampAt(float(k))+vec3(0.,-.3,1.1)-p;float q=dot(v,v);li+=uWarm*w*max(dot(n,v/sqrt(q)),0.)*.5*uOpen/(1.+q*1.3);}}
    if(m>11.5&&m<12.5&&uOpen<.5)em+=uWarm*.10*uNight;
    col=c*li+em+sp*uSun*pow(max(dot(reflect(f,n),uSunDir),0.),30.);
    if(m>10.5&&m<11.5){float k=(li.x+li.y+li.z)/max(.001,(uAmb.x+uAmb.y+uAmb.z)*(1.)+(uSun.x+uSun.y+uSun.z)*uSunDir.y);float far=max(smoothstep(2.6,6.2,length((p.xz-vec2(0.,.4))*vec2(.8,1.))),1.-smoothstep(.0,.15,min(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.x/uRes.x)));col=uBg*mix(clamp(k,.45,1.),1.,far)+uWarm*0.;}
  }
  col=col/(1.+max(max(col.r,col.g),col.b)*(m>10.5&&m<11.5||m<.5?0.:.14));gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2))+(hh(gl_FragCoord.xy)-.5)/255.,1.);
}`;
  // where each account lives, in the order of the list; the middle of its room in the house's own measures
  const ROOM = [[-1.42, 1.06, 0.86], [0.62, 1.06, 0.86], [-1.42, 2.38, 0.86], [0.62, 2.38, 0.86], [0, 3.42, 0.86]];
  const camera = (v) => { const a = v.w / v.h, band = v.mode === 'band'; return { zoom: band ? 4.9 : a > 1.25 ? 6.3 : Math.max(6.1, 7.4 / a), pan: [band ? -0.35 : -0.42 * Stage.EASE.io(v.open), band ? 0.05 : 0.1] }; };
  const norm = (x) => { const n = Math.hypot(...x); return x.map((y) => y / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = norm([-0.36, -0.3, -1]), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  /** House measures → pixels in the frame. */
  function project(p, v) { const c = camera(v), q = [p[0], p[1] - 1.9, p[2]]; return [v.w / 2 + ((dot(q, r) - c.pan[0]) / c.zoom) * v.h, v.h / 2 - ((dot(q, u) - c.pan[1]) / c.zoom) * v.h]; }

  let from = null, seen = null;
  /** How lit each room is: in use = full; the others only glimmer; signed out = dark. On a change the light walks over. */
  function lights(v) {
    const now = CAD.accounts.map((a) => (a.state === 'active' ? 1 : a.state === 'ready' ? 0.17 : 0)), id = H.active().id;
    if (seen !== id) { from = seen ? CAD.accounts.map((a) => (a.id === seen ? 1 : a.state === 'disconnected' ? 0 : 0.17)) : null; seen = id; }
    const step = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
    return now.map((x, i) => { const y = from && v.pulse < 1 ? (from[i] > x ? from[i] + (x - from[i]) * step(v.pulse, 0.05, 0.3) : from[i] + (x - from[i]) * step(v.pulse, 0.42, 0.7)) : x; return y * step(v.open, 0.42 + i * 0.07, 0.56 + i * 0.07); });
  }
  const HOURS = [[0, { sun: '#5673a6', amb: '#5a6b93', k: 0.5, up: 0.7, night: 1 }], [5.5, { sun: '#ff9d7d', amb: '#8e93b8', k: 0.8, up: 0.2, night: 0.5 }], [8, { sun: '#ffd9a3', amb: '#b9cfe0', k: 1.1, up: 0.5, night: 0 }], [12, { sun: '#fff2d8', amb: '#c5d8e4', k: 1.25, up: 1, night: 0 }], [16, { sun: '#ffdca0', amb: '#bccfdd', k: 1.15, up: 0.55, night: 0 }], [18, { sun: '#ff8f5e', amb: '#8f8db3', k: 0.9, up: 0.18, night: 0.4 }], [20, { sun: '#5673a6', amb: '#5a6b93', k: 0.5, up: 0.7, night: 1 }]];
  const scale = (hex, k) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2) * k);
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  window.House = Stage.make({
    frag: FRAG,
    ms: { intro: 0, open: 3400, pulse: 2600 },
    uniforms(v) {
      const h = Stage.at(HOURS, v.hour), c = camera(v), d = v.dark, open = Stage.EASE.io(Math.min(1, v.open / 0.72));
      return { uOpen: open, uNight: h.night, uZoom: c.zoom, uPan: c.pan, uL: lights(v), uBg: css(v.mode === 'band' ? '--scene-bg' : '--bg'), uAmb: scale(h.amb, d ? 0.4 : 1.05 - 0.45 * h.night), uSun: scale(h.sun, h.k * (d ? 0.5 : 1.2)), uSunDir: norm([v.hour < 12 || v.hour > 20 ? -0.75 : 0.75, 0.5 + h.up * 0.5, 0.85]), uWarm: scale('#ffb765', d ? 2.2 : 2.3), uWall: css('--h-wall'), uRoof: css('--h-roof'), uTrim: css('--h-trim'), uGround: css('--h-ground'), uLeaf: css('--h-leaf'), uR0: '#1f7f86', uR1: '#d9a032', uR2: '#c4574a', uR3: '#46689f', uR4: '#6f8f5a' };
    },
    after(v, host) {
      for (const e of host.parentElement.querySelectorAll('[data-room]')) { const i = CAD.accounts.findIndex((a) => a.id === e.dataset.room), [x, y] = project(ROOM[i], v); e.style.left = `${x}px`; e.style.top = `${y}px`; e.style.opacity = Math.min(1, Math.max(0, (v.open - 0.62) / 0.25)); }
    },
  });
  House.tint = ['#1f7f86', '#d9a032', '#c4574a', '#46689f', '#6f8f5a'];
})();
