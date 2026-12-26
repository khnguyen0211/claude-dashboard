// The archipelago of v2, seen from above: every island is an account, one of them has the light.
//   LAND  the islands alone, ray-marched: drawn once for a view, kept (alpha = where they are)
//   SHORE what the water needs to know about them, kept too (red: their shadow on it, green: how far the shore is)
//   LIVE  everything that moves, 30 times a second: the water, foam, boats, wakes and the beam. No marching but for the boats.
(() => {
  const COMMON = `precision highp float;
uniform vec2 uRes,uPlace; uniform vec3 uEye,uAt; uniform float uFov,uTide,uNight,uZoomIn;
uniform vec3 uSunDir,uSun,uSky,uLow; uniform vec4 uLit;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
// where each island lies, how big it is, how tall its tower
vec4 isle(float i){return i<.5?vec4(0.,0.,3.1,2.9):i<1.5?vec4(8.7,-5.2,2.5,2.1):i<2.5?vec4(-8.6,3.2,2.6,2.3):vec4(2.6,-11.6,2.3,2.);}
vec3 ray(vec2 frag){
  vec2 uv=(frag-.5*uRes)/uRes.y-uPlace; vec3 f=normalize(uAt-uEye),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
  return normalize(f*uFov+uv.x*r+uv.y*u);
}
// how far inland a point is: above 0 = land, below = under water, about -1 = the deep
float inland(vec2 p,float i,float R){
  vec2 q=p+vec2(i*17.3,i*5.1); float a=atan(p.y,p.x);
  float w=length(p*vec2(1.,1.28))*(1.+.16*sin(a*2.+i*2.1)+.1*sin(a*3.-i));
  return 1.-w/R+(fb(q*.75)-.47)*.62+(ns(q*3.1)-.5)*.07;
}
`;

  const LAND = `${COMMON}
uniform float uSnow,uFlowers,uFest; uniform vec3 uLeaf,uLeaf2,uGrass; uniform vec3 uBulb1,uBulb2;
float gi,gR,gT; // the island being looked at
float cone(vec3 p,float h,float r1,float r2){float t=clamp(p.y/h,0.,1.);return max(length(p.xz)-mix(r1,r2,t),max(-p.y,p.y-h))*.94;}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float ground(vec2 p){float e=inland(p,gi,gR);float h=e<0.?e*.9:e*.42+smoothstep(.1,.3,e)*.42+smoothstep(.38,.7,e)*.22;return h+(ns(p*4.)-.5)*.07*smoothstep(.05,.3,e);}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c)*p;}
float house(vec3 p,float s,out float roof){vec3 b=vec3(.36,.2,.25)*s;float w=bx(p-vec3(0.,b.y,0.),b);vec3 k=p-vec3(0.,b.y*2.+.09*s,0.);
  roof=max(bx(k,vec3(.42,.15,.32)*s),dot(vec2(abs(k.z),k.y),vec2(.55,.83))-.115*s)*.9;return w;}
// materials: 1 ground 2 tower 3 metal 4 lamp 5 roof 6 wall 7 leaves 8 wood
vec2 map(vec3 p){
  float g=ground(p.xz); vec2 d=vec2((p.y-g)*.62,1.);
  vec3 t=p-vec3(-.1,.82,-.25); float H=gT;
  if(length(t.xz)<1.1){
    d=U(d,vec2(cone(t,H,.36,.23),2.)); d=U(d,vec2(cone(t-vec3(0.,H,0.),.07,.37,.39),3.));
    d=U(d,vec2(max(abs(length(t.xz)-.36)-.01,abs(t.y-H-.2)-.012),3.));
    d=U(d,vec2(cone(t-vec3(0.,H+.07,0.),.42,.17,.17),4.)); d=U(d,vec2(cone(t-vec3(0.,H+.48,0.),.3,.26,.02),5.));
  } else d.x=min(d.x,length(t.xz)-.75);
  float ro; vec3 a=p-vec3(1.02,.74,.32); a.xz=turn(a.xz,.35+gi); float w=house(a,1.,ro); d=U(d,vec2(w,6.)); d=U(d,vec2(ro,5.));
  if(gi<2.5){ vec3 b=p-vec3(-1.12,.66,.62); b.xz=turn(b.xz,-.6+gi*1.3); w=house(b,.78,ro); d=U(d,vec2(w,6.)); d=U(d,vec2(ro,5.)); }
  // the pier
  vec3 q=p-vec3(.5,.1,gR*.98); d=U(d,vec2(bx(q,vec3(.085,.022,.85)),8.)); q.z=mod(q.z+.85,.34)-.17; if(abs(p.z-gR*.98)<.85) d=U(d,vec2(max(length(vec2(abs(q.x)-.085,q.z))-.02,abs(p.y)-.16),8.));
  // a wood: one tree to a cell, none near the houses
  vec2 c=floor(p.xz/.46); vec2 j=vec2(h2(c+gi*3.),h2(c+7.7+gi)); vec2 at=(c+.5+(j-.5)*.42)*.46; float e=inland(at,gi,gR);
  float free=min(length(at-vec2(-.1,-.25))-.75,min(length(at-vec2(1.02,.32))-.62,length(at-vec2(-1.12,.62))-.56));
  float tall=.17+.17*j.y; float gy=e*.42+smoothstep(.1,.3,e)*.42+smoothstep(.38,.7,e)*.22;
  if(e>.24&&free>0.&&h2(c+1.3)>.3){ vec3 k=p-vec3(at.x,gy+tall*.95,at.y); float b=length(k*vec3(1.,.82,1.))-tall*.86; b-=sin(k.x*31.)*sin(k.y*27.+gi)*sin(k.z*29.)*.018; d=U(d,vec2(b*.72,7.)); }
  else d.x=min(d.x,max(.13,(p.y-gy-.75)*.9));
  return d;
}
bool boxed(vec3 ro,vec3 rd,out float a,out float b){vec3 e=vec3(gR*1.35,4.4,gR*1.35),iv=1./rd,l=(vec3(-e.x,-.5,-e.z)-ro)*iv,h=(vec3(e.x,e.y,e.z+.6)-ro)*iv,lo=min(l,h),hi=max(l,h);a=max(max(lo.x,lo.y),max(lo.z,0.));b=min(hi.x,min(hi.y,hi.z));return b>a;}
float shade(vec3 o){float a,b;if(!boxed(o,uSunDir,a,b))return 1.;float r=1.,t=.03;for(int i=0;i<30;i++){float h=map(o+uSunDir*t).x;r=min(r,11.*h/t);t+=clamp(h,.03,.35);if(r<.01||t>b)break;}return clamp(r,0.,1.);}
vec3 paint(vec3 p,float m,vec3 rd){
  vec3 n=vec3(0.);float near=0.;for(int i=0;i<5;i++){vec3 e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.);if(i==4)n=normalize(n);float v=map(i<4?p+e*.004:p+n*.16).x;if(i<4)n+=e*v;else near=v;}
  float lit=gi<.5?uLit.x:gi<1.5?uLit.y:gi<2.5?uLit.z:uLit.w; vec3 warm=vec3(1.,.62,.22),em=vec3(0.),c;
  vec3 band=gi<.5?vec3(.56,.07,.035):gi<1.5?vec3(.02,.19,.24):gi<2.5?vec3(.62,.3,.05):vec3(.12,.16,.33);
  if(m<1.5){ float h=p.y-uTide,f=fb(p.xz*2.3+gi); vec3 sand=vec3(.72,.56,.36),rock=vec3(.27,.25,.23),grass=mix(uGrass,uGrass*.6,f);
    c=mix(sand,grass,smoothstep(.1,.24,p.y+(f-.5)*.14)); c=mix(rock*(.7+.6*f),c,smoothstep(.45,.75,n.y)); c=mix(c*.62,c,smoothstep(-.02,.07,h));
    float fl=step(.8,ns(p.xz*13.))*step(.3,p.y); c=mix(c,mix(vec3(.95,.45,.6),vec3(1.,.92,.7),step(.5,ns(p.xz*4.))),fl*uFlowers); }
  else if(m<2.5){ float y=(p.y-.82)/gT; c=mix(vec3(.84,.83,.79),band,step(.5,fract(y*2.+.02))); float a=atan(p.x+.1,p.z+.25);
    if(uFest>.01){float w=y*7.+a/6.2832,q=fract(a*2.2+floor(w)*.4)-.5,rr=fract(w)-.5;float dd=q*q*.5+rr*rr*2.;em+=uFest*mix(uBulb1,uBulb2,step(.5,fract(floor(a*2.2)*.5)))*smoothstep(.06,.0,dd)*1.6;} }
  else if(m<3.5) c=vec3(.07,.08,.1);
  else if(m<4.5){c=vec3(.3,.29,.26);em=warm*lit*2.6;}
  else if(m<5.5) c=p.y>1.6?band*.85:(gi<.5?vec3(.42,.12,.06):gi<1.5?vec3(.2,.21,.24):vec3(.4,.2,.08));
  else if(m<6.5){ c=vec3(.8,.76,.68); vec3 a=p-vec3(1.02,.74,.32); float s=1.; if(a.x<-1.){a=p-vec3(-1.12,.66,.62);a.xz=turn(a.xz,-.6+gi*1.3);s=.78;}else a.xz=turn(a.xz,.35+gi);
    float wn=step(abs(abs(a.x)-.17*s),.055*s)*step(abs(a.y-.21*s),.07*s)+step(abs(a.z),.055*s)*step(abs(a.y-.21*s),.07*s)*step(.33*s,abs(a.x)); if(wn>.5){c=vec3(.05,.07,.09);em=warm*uNight*1.15;} }
  else if(m<7.5){ float f=h2(floor(p.xz/.46)+gi); c=mix(uLeaf2,uLeaf,clamp(f*.7+n.y*.45,0.,1.)); }
  else c=vec3(.33,.22,.13);
  float white=(m>3.5&&m<4.5)?0.:uSnow*smoothstep(.45,.75,n.y+(ns(p.xz*5.)-.5)*.3)*smoothstep(.05,.2,p.y); c=mix(c,vec3(.92,.94,.97),white);
  float s=max(dot(n,uSunDir),0.); if(s>0.) s*=shade(p+n*.02);
  float ao=clamp(.35+near*4.2,0.,1.);
  vec3 col=c*(mix(uLow,uSky,.5+.5*n.y)*(.5+.45*n.y)*ao+uSun*s);
  vec3 L=vec3(-.1,.82+gT+.28,-.25)-p;float l=dot(L,L); col+=c*warm*lit*(.3+.7*uNight)*max(dot(n,normalize(L)),0.)*1.3/(.6+l*.5);
  col+=c*pow(1.-max(dot(n,-rd),0.),3.)*uSky*.35;
  return col+em;
}
#ifdef SHORE
void main(){
  vec3 rd=ray(gl_FragCoord.xy); float tw=(uTide-uEye.y)/rd.y; if(rd.y>=0.)tw=1e4;

    vec3 w=uEye+rd*tw; float sh=1.,co=-1.;
    for(int i=0;i<4;i++){ vec4 s=isle(float(i)); gi=float(i);gR=s.z;gT=s.w; vec3 q=w-vec3(s.x,0.,s.y); if(length(q.xz)<gR*3.4){ co=max(co,inland(q.xz,gi,gR)-uTide*1.1); sh=min(sh,shade(q+vec3(0.,.02,0.))); } }
    gl_FragColor=vec4(sh,clamp(co*.5+.5,0.,1.),0.,1.);
}
#else
void main(){
  vec3 rd=ray(gl_FragCoord.xy); float tw=(uTide-uEye.y)/rd.y; if(rd.y>=0.)tw=1e4;
  float best=1e4,m=0.; vec4 S=vec4(0.); float I=0.;
  for(int i=0;i<4;i++){ vec4 s=isle(float(i)); gi=float(i);gR=s.z;gT=s.w; vec3 o=uEye-vec3(s.x,0.,s.y); float a,b; if(!boxed(o,rd,a,b))continue; b=min(b,min(tw,best));
    float t=a; for(int k=0;k<96;k++){ vec2 d=map(o+rd*t); if(d.x<.0012*(1.+t*.12)){ if(t<best){best=t;m=d.y;S=s;I=gi;} break; } t+=d.x; if(t>b)break; } }
  if(m<.5||best>=tw){gl_FragColor=vec4(0.);return;}
  gi=I;gR=S.z;gT=S.w; vec3 c=paint(uEye-vec3(S.x,0.,S.y)+rd*best,m,rd);
  gl_FragColor=vec4(sqrt(clamp(c/(1.+max(max(c.r,c.g),c.b)*.22),0.,1.)),1.);
}
#endif`;
  const SHORE = `#define SHORE\n${LAND}`;

  const LIVE = `${COMMON}
uniform sampler2D uLand,uData; uniform float uTime,uYaw,uYaw2,uSnow; uniform vec3 uSea,uShoal,uGlow,uHaze; uniform vec2 uWindA,uWindB,uHazeAt; uniform vec4 uBoat1,uBoat2,uBoat3; uniform float uFrom,uTo,uPass;
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float wave(vec2 w){return fb(w*1.7+uWindA)+.5*fb(w*4.3+9.+uWindB);}
// a small sailing boat, bow towards +z. materials: 1 hull 2 deck 3 sail 4 mast
vec2 boat(vec3 p){
  float taper=1.-smoothstep(-.1,.62,p.z)*.95; vec3 q=vec3(p.x/max(taper,.08),p.y-.05,p.z);
  float hull=max(max(abs(q.x)-.15-.05*p.y,abs(p.z)-.5),max(q.y-.08,-q.y-.09))*.5; vec2 d=vec2(hull,p.y>.115?2.:1.);
  float mast=max(length(p.xz-vec2(0.,.08))-.012,abs(p.y-.55)-.5); if(mast<d.x)d=vec2(mast,4.);
  vec3 s=p-vec3(0.,.22,.05); s.x-=.09*sin(clamp((.05-s.z)/.45,0.,1.)*3.)*(1.-s.y); float sail=max(abs(s.x)-.008,max(-s.y,max(s.z,-s.z-.46*(1.-s.y/.78)))); if(sail*.7<d.x)d=vec2(sail*.7,3.);
  vec3 j=p-vec3(0.,.2,.12); j.x-=.06*sin(clamp(j.z/.36,0.,1.)*3.); float jib=max(abs(j.x)-.007,max(-j.y,max(-j.z,j.z-.36*(1.-j.y/.62)))); if(jib*.7<d.x)d=vec2(jib*.7,3.);
  return d;
}
vec3 local(vec3 p,vec4 b){vec2 q=p.xz-b.xy;float c=cos(b.z),s=sin(b.z);return vec3(c*q.x-s*q.y,p.y,s*q.x+c*q.y);}
float beamAt(vec3 ro,vec3 rd,float tm,vec3 L,vec3 b){vec3 w=ro-L;float bb=dot(rd,b),d=dot(rd,w),e=dot(b,w),dn=max(1.-bb*bb,.003);float t=clamp((bb*e-d)/dn,0.,tm);float s=max(dot(w+rd*t,b),0.);vec3 q=w+rd*t-b*s;float wd=.05+.075*s;return exp(-dot(q,q)/(wd*wd))*smoothstep(0.,.3,s)/(1.+s*.2)*min(1./sqrt(dn),3.);}
vec3 lampOf(float i){vec4 s=isle(i);return vec3(s.x-.1,.82+s.w+.28,s.y-.25);}
void main(){
  vec2 st=gl_FragCoord.xy/uRes; vec3 rd=ray(gl_FragCoord.xy); vec4 land=texture2D(uLand,st); vec4 dat=texture2D(uData,st);
  float tw=rd.y<0.?(uTide-uEye.y)/rd.y:1e3; vec3 p=uEye+rd*tw; vec3 warm=vec3(1.,.66,.28);
  float sh=dat.r,e=dat.g*2.-1.,far=1./(1.+tw*.02);
  // the water: sand shining through near the shore, the deep further out
  vec2 w=p.xz; float x=.05,a=wave(w),ax=wave(w+vec2(x,0.)),az=wave(w+vec2(0.,x)); vec3 n=normalize(vec3(-(ax-a)/x*.085*far,1.,-(az-a)/x*.085*far));
  float d=-e+(a-.7)*.05; vec3 light=mix(uSky,vec3(1.),.35)*.55+uSun*.62*mix(.55,1.,sh);
  vec3 c=mix(vec3(.62,.6,.42),uShoal,smoothstep(.0,.2,d)); c=mix(c,mix(uShoal,uSea,.62),smoothstep(.16,.55,d)); c=mix(c,uSea,smoothstep(.45,.97,d)); c*=light;
  float net=1.-abs(fb(w*2.6+uWindA*.8)-fb(w*2.6+5.-uWindB*.6))*9.; c+=uShoal*uSun*.2*max(net,0.)*smoothstep(.8,.1,d)*sh;
  float cloud=smoothstep(.45,.7,fb(w*.11+vec2(uTime*.006,3.))); c*=1.-.16*cloud*(1.-uNight*.6);
  vec3 r=reflect(rd,n); float fr=.02+.98*pow(1.-max(dot(n,-rd),0.),5.); c=mix(c,mix(uLow,uSky,clamp(r.y*1.3,0.,1.)),clamp(fr,0.,.8));
  float g=max(dot(r,uSunDir),0.); c+=uGlow*(pow(g,mix(260.,60.,uNight))*mix(2.6,.07,uNight)+pow(g,24.)*mix(.14,.12,uNight))*sh;
  // foam that comes in and goes out
  float run=sin(d*30.-uTime*.85+fb(w*1.4)*7.); float foam=smoothstep(.34,.0,d)*smoothstep(.55,.95,run)*.55+smoothstep(.07,.0,d+.02*sin(uTime*.7))*.75; foam*=.45+.75*ns(w*9.+uWindB); c=mix(c,vec3(.95)*(light*.75+.12),clamp(foam,0.,1.)*.8);
  // boats: shadow, wake, the boat itself
  vec4 hit=vec4(0.); float tb=1e3;
  for(int i=0;i<3;i++){ vec4 b=i==0?uBoat1:i==1?uBoat2:uBoat3; if(b.w<-.5)continue; vec3 q=local(p,b); if(length(q)<7.){
      float s=-q.z-.35,v=abs(q.x); if(s>0.){ float arm=exp(-pow((v-s*.24)/(.035+s*.03),2.))*exp(-s*.55),mid=exp(-pow(v/(.09+s*.05),2.))*exp(-s*.8); c+=light*(arm*.4+mid*.5)*b.w*(.5+.7*ns(w*7.)); }
      vec3 k=local(p+uSunDir*.35,b); c*=1.-.5*smoothstep(.36,.05,length(k.xz*vec2(1.7,.8)))*(1.-uNight*.4); }
    vec3 o=local(uEye,b); vec3 dr=local(rd,vec4(0.,0.,b.z,0.)); float tc=-dot(o-vec3(0.,.45,0.),dr); vec3 cl=o+dr*tc-vec3(0.,.45,0.); if(dot(cl,cl)<.75){ float t=tc-.9; for(int k=0;k<40;k++){ vec3 z=o+dr*t; vec2 m=boat(z); if(m.x<.0025){ if(t<tb&&z.y>.0){tb=t; hit=vec4(z,m.y);} break; } t+=m.x; if(t>tc+.9)break; } } }
  if(tb<900.){ float m=hit.w; vec3 k=m<1.5?(hit.y>.07?vec3(.8,.78,.72):vec3(.5,.08,.05)):m<2.5?vec3(.42,.27,.15):m<3.5?vec3(.93,.9,.82):vec3(.2,.13,.08); float up=m<1.5?.55:m<2.5?.9:.85; c=k*(uSky*.55+uSun*up+warm*uNight*.18); }
  // land over water, with its soft edge kept
  c=mix(c,land.rgb*land.rgb/max(land.a,.001)/max(land.a,.001),land.a); float tm=land.a>.5?tw*.93:min(tw,tb);
  // the beam: only one island has it; while it is handed over both glow a little
  vec3 lf=lampOf(uFrom),lt=lampOf(uTo); float ia=1.-smoothstep(0.,.45,uPass),ib=smoothstep(.55,1.,uPass); float str=.42+.58*uNight;
  vec3 ba=normalize(vec3(cos(uYaw),-.13,sin(uYaw))),bb=normalize(vec3(cos(uYaw2),-.13,sin(uYaw2)));
  vec3 L=ib>0.?lt:lf,B=ib>0.?bb:ba; float I=max(ia,ib); float v=beamAt(uEye,rd,tm,L,B); vec3 q=p-L; float al=dot(q.xz,normalize(B.xz)),off=length(q.xz-normalize(B.xz)*al);
  c+=warm*I*str*v*.62; c+=warm*I*str*(al>0.?exp(-off*off/(.05+al*al*.014))*.3/(1.+al*.09):0.)*(1.-land.a*.6)*(.55+.6*a);
  // the light itself on its way from one tower to the next
  float fly=smoothstep(.3,.42,uPass)*(1.-smoothstep(.6,.72,uPass)); if(fly>0.){ float s=smoothstep(.3,.72,uPass); vec3 z=mix(lf,lt,s)+vec3(0.,sin(s*3.1416)*2.2,0.); vec3 v2=normalize(z-uEye); float h=max(dot(rd,v2),0.); c+=warm*fly*(pow(h,9000.)*2.2+pow(h,700.)*.4); }
  vec3 v3=normalize(L-uEye); float hl=max(dot(rd,v3),0.); c+=warm*I*str*(pow(hl,5000.)*1.1+pow(hl,420.)*.3);
  // far away the sea turns into the air: that is where the words stand
  float hz=smoothstep(uHazeAt.x,uHazeAt.y,tw); c=mix(c,uHaze,hz);
  c=c/(1.+max(max(c.r,c.g),c.b)*.22); gl_FragColor=vec4(sqrt(clamp(c,0.,1.))+(h2(gl_FragCoord.xy*.013)-.5)/220.,1.);
}`;
  window.MapShaders = { LAND, SHORE, LIVE };
})();
