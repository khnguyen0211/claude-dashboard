// The lens of v3: a Fresnel lens the height of a person, brass and glass, with one lamp inside. Six panels stand round the lamp; each has
// a bull's eye that gathers its light into one beam. The glass follows the rule of a real one: whoever looks at a panel against
// its beam sees the lamp fill the whole panel, seen from the side the same panel is dark.
(() => {
  window.LENS_SHADER = `precision highp float;
uniform vec2 uRes,uPlace; uniform float uYaw,uLamp,uDark,uZoom,uPitch,uDist,uDuty,uTime,uFog,uAcross,uDuty2; uniform vec3 uWallTop,uWallLow,uFloor;
const float A=1.62,H=2.75,CUT=2.18; const float SEG=1.0471976;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float rad(float y){return A*sqrt(max(1.-y*y/(H*H),0.));}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c)*p;}
float torus(vec3 p,float y,float r,float w){return length(vec2(length(p.xz)-r,p.y-y))-w;}
float cyl(vec3 p,float y,float r,float h){return max(length(p.xz)-r,abs(p.y-y)-h);}
// the brass: ribs between the panels, rings, cap, turntable with its teeth
float brass(vec3 p){
  float a=atan(p.x,p.z)+uYaw; float k=(fract(a/SEG)-.5)*SEG; float R=length(p.xz); float edge=(SEG*.5-abs(k))*R; float y=clamp(p.y,-CUT,CUT);
  float rib=length(vec2(max(edge-.012,0.),max(abs(R-rad(y)-.02)-.05,0.)))-.022; rib=max(rib,abs(p.y)-CUT);
  float d=rib; d=min(d,torus(p,.98,rad(.98)+.02,.05)); d=min(d,torus(p,-.98,rad(.98)+.02,.05)); d=min(d,torus(p,CUT,rad(CUT)+.02,.075)); d=min(d,torus(p,-CUT,rad(CUT)+.02,.075));
  // the ring round every bull's eye
  vec3 q=vec3(sin(k)*R,p.y,cos(k)*R); if(q.z>0.){ float rr=length(vec2(k*A,p.y)); d=min(d,length(vec2(rr-.2,R-rad(p.y)-.02))-.014); }
  float cap=length((p-vec3(0.,CUT,0.))/vec3(1.,.42,1.))-1.02; cap=max(cap*.42,CUT-p.y); d=min(d,cap); d=min(d,cyl(p,CUT+.5,.2,.14)); d=min(d,length(p-vec3(0.,CUT+.78,0.))-.17);
  float teeth=1.5+.045*smoothstep(-.3,.3,sin(a*72.)); d=min(d,cyl(p,-2.52,teeth,.075)*.7); d=min(d,cyl(p,-2.36,1.22,.12)); d=min(d,cyl(p,-2.95,.95,.38)); d=min(d,torus(p,-2.62,1.36,.05));
  return d;
}
// the room: a tall window on the left, a warm wall, a dark side; what brass and glass mirror
vec3 room(vec3 d){
  vec3 c=mix(uWallLow,uWallTop,smoothstep(-.5,.9,d.y)); float win=smoothstep(.2,.12,abs(d.x+.62))*smoothstep(-.35,-.1,d.y)*smoothstep(.95,.7,d.y)*step(0.,d.z+.35); float bars=smoothstep(.0,.03,abs(fract(d.y*3.2)-.5)-.03);
  c+=mix(vec3(.95,1.,1.)*1.25,vec3(.3,.62,.78)*.6,uDark)*win*bars; c+=mix(vec3(1.),vec3(.3,.42,.55),uDark)*.35*smoothstep(.12,.0,abs(d.x-.78))*step(-.2,d.y); c=mix(c,uFloor,smoothstep(-.1,-.6,d.y)); return c;
}
float onDuty(float id){float a=1.-smoothstep(.0,.6,abs(mod(id-uDuty+3.,6.)-3.)),b=uDuty2<-.5?0.:1.-smoothstep(.0,.6,abs(mod(id-uDuty2+3.,6.)-3.));return max(a,b);}
vec3 beamDir(float k){float a=k*SEG-uYaw+SEG*.5;return vec3(sin(a),0.,cos(a));}
float shaft(vec3 ro,vec3 rd,float tm,vec3 b){float bb=dot(rd,b),d=dot(rd,ro),e=dot(b,ro),dn=max(1.-bb*bb,.004);float t=clamp((bb*e-d)/dn,0.,tm);float s=dot(ro+rd*t,b);vec3 q=ro+rd*t-b*s;float w=.56+.05*s;float r=dot(q,q)/(w*w);float ray=.8+.2*sin(q.y*16.+1.)*sin(q.y*37.);return (exp(-r*r*1.4)*.55+exp(-r*7.)*1.1)*ray*smoothstep(1.35,1.75,s)/(1.+max(s-2.,0.)*.09)*min(1./sqrt(dn),1.5)*(.35+.65*smoothstep(.95,.6,abs(bb)));}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y; uv=(uv-uPlace)*uZoom; vec3 ro=vec3(uAcross,0.,uDist),rd=normalize(vec3(uv,-2.4)); rd.yz=rot(rd.yz,-uPitch); ro.yz=rot(ro.yz,-uPitch);
  vec3 warm=vec3(1.,.63,.25),hot=vec3(1.,.86,.6);
  // behind everything: the wall of the lantern room
  vec2 q=uv; vec3 wall=mix(uWallLow,uWallTop,smoothstep(-1.2,1.4,q.y)); wall*=1.-.16*dot(q,q)*.3; wall+=warm*uLamp*mix(.05,.022,uDark)*exp(-dot(q,q)*1.1); vec3 col=wall; float tm=30.;
  // brass
  float t=max(uDist-3.4,.1),hit=-1.; float bb=dot(ro,rd),cc=dot(ro,ro)-14.; if(bb*bb-cc>0.){ for(int i=0;i<92;i++){ float d=brass(ro+rd*t); if(d<.0016){hit=t;break;} t+=d*.82; if(t>uDist+3.4)break; } }
  // glass: the front of the ellipsoid
  vec3 S=vec3(1./A,1./H,1./A),o=ro*S,e=rd*S; float a=dot(e,e),b=dot(o,e),c=dot(o,o)-1.,D=b*b-a*c; float tg=D>0.?(-b-sqrt(D))/a:-1.; vec3 P=ro+rd*tg; bool glass=tg>0.&&abs(P.y)<CUT&&(hit<0.||tg<hit);
  if(!glass&&hit>0.){
    vec3 p=ro+rd*hit,n=vec3(0.);for(int i=0;i<4;i++){vec3 z=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.);n+=z*brass(p+z*.002);}n=normalize(n); tm=hit;
    vec3 r=reflect(rd,n); float inside=smoothstep(.06,-.05,length(p.xz)-rad(clamp(p.y,-CUT,CUT))); float brush=ns(vec2(p.y*90.,atan(p.x,p.z)*8.));
    vec3 metal=mix(vec3(.62,.35,.11),vec3(.8,.52,.21),brush*.6)*mix(.86,1.,uDark); col=metal*(room(r)*(1.05+.5*brush)+.05); float f=pow(1.-max(dot(n,-rd),0.),4.); col+=room(r)*f*.35;
    vec3 L=-p; float l=dot(L,L); col+=metal*hot*uLamp*(max(dot(n,normalize(L)),0.)*2.6+.12)/(.6+l*.7); col+=metal*vec3(1.)*pow(max(dot(r,normalize(vec3(-.6,.55,.6))),0.),40.)*mix(1.1,.45,uDark); col*=1.-.4*inside;
    col*=smoothstep(-3.5,-2.2,p.y)*.75+.25;
  }
  if(glass){
    float an=atan(P.x,P.z)+uYaw,id=floor(an/SEG),k=(fract(an/SEG)-.5)*SEG; tm=tg; vec3 N=normalize(P*S*S); vec3 T=normalize(vec3(N.z,0.,-N.x)),V=cross(N,T); float mid=step(abs(P.y),.96); vec2 u=vec2(k*A,P.y);
    // rings round the bull's eye in the middle belt, level prisms above and below
    float r=length(u),w,fr,sl; vec2 out2; if(mid>.5){ out2=r>.001?u/r:vec2(0.); w=mix(.115,.07,smoothstep(.2,1.,r)); if(r<.2){fr=r/.2*.5+.5;sl=r*1.1;w=.4;}else{fr=fract((r-.2)/w);sl=.2+.52*r;} }
    else { float y=abs(P.y)-.98; w=.098; fr=fract(y/w); out2=vec2(0.,sign(P.y)); sl=.5+.3*y; r=abs(P.y); }
    float cell=floor(r/w); float curve=(fr-.5)*.55; float tilt=sl+curve; vec3 n=normalize(N+(T*out2.x+V*out2.y)*tilt*.75);
    // what the glass shows: the lamp, as far beside the middle as the eye is beside the beam
    vec3 B=beamDir(mod(id,6.)); float duty=onDuty(id); vec3 G=vec3(0.); vec3 off=rd-B*dot(rd,B); float across=dot(off,vec3(B.z,0.,-B.x)),up=off.y+(mid>.5?0.:-sign(P.y)*(.16+.1*(abs(P.y)-1.)));
    float jit=(h2(vec2(cell,id))-.5)*.1; float face=step(0.,dot(-rd,B));
    for(int i=0;i<3;i++){ float f=float(i)-1.,m=1.+f*.075; vec2 z=vec2(across*m*2.1+out2.x*(curve*.42+jit),(up*m+(mid>.5?0.:0.))*2.1+out2.y*(curve*.42+jit));
      float core=exp(-dot(z,z)*26.),halo=exp(-dot(z*vec2(1.,.7),z*vec2(1.,.7))*3.6); float v=(core*3.4+halo*.62)*face*(.4+.6*duty)+exp(-abs(z.x)*2.2)*mix(.08,.018,uDark); if(i==0)G.r=v*1.;else if(i==1)G.g=v*.74;else G.b=v*.42; }
    G=G*uLamp; G=mix(G,vec3(dot(G,vec3(.45,.4,.15)))*hot,.25*smoothstep(1.,4.,G.r));
    // the far side of the drum, dim, through green glass
    float t2=(-b+sqrt(max(D,0.)))/a; vec3 Q=ro+refract(rd,n,.82)*(t2-tg)*1.02+rd*tg; float a2=atan(Q.x,Q.z)+uYaw; float k2=(fract(a2/SEG)-.5)*SEG; float ribs=smoothstep(.09,.05,SEG*.5-abs(k2))+smoothstep(.07,.03,abs(abs(Q.y)-.98)); float rg=length(vec2(k2*A,Q.y)); float lines=.5+.5*sin((abs(Q.y)<.98?rg:Q.y)*60.);
    vec3 deep=mix(vec3(.55,.74,.7),vec3(.012,.062,.075),uDark); vec3 back=mix(wall,deep,.62)*(.72+.35*lines); back=mix(back,vec3(.42,.27,.1)*(mix(.7,.1,uDark)+uLamp*.34/(1.+dot(Q.xz,Q.xz)*.2)),clamp(ribs,0.,1.)*.8);
    // lamp and its stand, straight through
    vec3 dq=refract(rd,n,.9); float cl=length(cross(P,dq)); back+=warm*uLamp*(exp(-cl*cl*9.)*2.2+exp(-cl*3.4)*.22);
    vec3 g=back*mix(vec3(.9,1.,.97),vec3(.7,1.,.94),.5)+G;
    float riser=smoothstep(.86,.93,fr)*step(.2,r); g*=1.-.55*riser; g+=(room(reflect(rd,n))*.5+G*.25)*smoothstep(.0,.06,fr)*smoothstep(.16,.07,fr)*.55;
    float f=.04+.96*pow(1.-max(dot(n,-rd),0.),4.5); g=mix(g,room(reflect(rd,n)),clamp(f,0.,.85)); g+=vec3(1.)*pow(max(dot(reflect(rd,n),normalize(vec3(-.55,.5,.66))),0.),70.)*mix(.9,.35,uDark);
    g*=mix(1.,.72,smoothstep(.62,1.,1.-max(dot(N,-rd),0.))); col=g;
  }
  // the beam of the panel on duty, and a breath of the others
  float fog=uFog*(.75+.5*ns(uv*2.3+vec2(uTime*.05,0.))*ns(uv*5.-vec2(uTime*.07,uTime*.02))*2.);
  for(int i=0;i<6;i++){ float id=float(i); vec3 B=beamDir(id); float duty=onDuty(id); col+=mix(warm,hot,.25)*uLamp*shaft(ro,rd,tm,B)*duty*fog; }
  float hl=length(uv); col+=warm*uLamp*exp(-hl*hl*5.)*mix(.05,.035,uDark);
  col=col/(1.+max(max(col.r,col.g),col.b)*.2); gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2))+(h2(gl_FragCoord.xy*.017)-.5)/200.,1.);
}`;
})();
