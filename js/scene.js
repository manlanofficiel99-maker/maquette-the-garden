/* Moteur de scènes : chaque photo est relue avec sa carte de profondeur,
   ce qui permet à la caméra d'avancer et de bouger dans l'image. */
(function () {
  'use strict';

  const VS = `#version 300 es
in vec2 p; out vec2 v;
void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

  const FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D iA, dA, mA;
uniform vec2 uRes, uCam;
uniform vec3 uFA;            // ratio de l'image, point de cadrage
uniform float uT, uPA, uLit, uTW, uOuv, uPush, uTd;
uniform int uSteps;
uniform vec4 uRip[8];             // ondes : x, y, âge, force

float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*ns(p); p=p*2.03+17.; a*=.5; } return s; }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }

vec2 proj(vec2 b, vec2 c, float t, float push, vec2 m){
  return c+(b-c)/(1.+push*(.15+1.2*t)) - m*(t-.3);
}

float lucioles(vec2 s, float d, float n, float taille){
  float g=0., ar=uRes.x/uRes.y;
  for(float i=0.;i<14.;i++){
    if(i>=n) break;
    float a=h1(vec2(i,3.1)), b=h1(vec2(i,7.7)), c=h1(vec2(i,9.3));
    float pf=.15+c*.75;
    vec2 q=vec2(a+.07*sin(uT*(.13+b*.2)+i*2.)+.03*sin(uT*.6+i), .38+b*.5+.06*sin(uT*(.17+a*.2)+i*4.));
    q+=uCam*vec2(.03,.02)*(pf-.3)*2.;
    vec2 e=(s-q)*vec2(ar,1.);
    float r=taille*(.4+pf);
    float on=smoothstep(.1,.9,.5+.5*sin(uT*(.7+a)+i*5.));
    float cache=smoothstep(pf+.1,pf-.05,d);
    g+=on*cache*(exp(-dot(e,e)/(r*r))+.28*exp(-dot(e,e)/(r*r*22.)));
  }
  return g;
}

vec3 scene(sampler2D I, sampler2D D, sampler2D M, vec3 F, vec2 s, float pr, float push, out float dep){
  float ar=uRes.x/uRes.y;
  vec2 sc=(ar>F.x?vec2(1.,F.x/ar):vec2(ar/F.x,1.))*.93;
  vec2 b=F.yz*(1.-sc)+s*sc, c=F.yz*(1.-sc)+.5*sc;
  vec2 m=uCam*vec2(.034,.02)*min(1.,sc.x*1.4)*(ID==2?.6:1.);

  // Lancer de rayon dans la carte de profondeur, du plus proche au plus loin
  float st=1./float(uSteps), t=1., pt=1.; vec2 q=b; float d=0.;
  for(int i=0;i<=uSteps;i++){
    q=proj(b,c,t,push,m); d=textureLod(D,q,0.).r;
    if(d>=t) break; pt=t; t-=st;
  }
  float lo=t, hi=pt;
  for(int i=0;i<4;i++){ float k=(lo+hi)*.5; q=proj(b,c,k,push,m); d=textureLod(D,q,0.).r; if(d>=k) lo=k; else hi=k; }
  q=proj(b,c,lo,push,m); d=textureLod(D,q,0.).r; dep=d;
  q=clamp(q,vec2(.002),vec2(.998));

  // Vent dans les feuillages
  float f=0.;
  if(ID==0) f=smoothstep(.36,.5,d)*smoothstep(.74,.6,q.y);
  if(ID==4) f=smoothstep(.3,.2,q.x)*smoothstep(.95,.8,q.y);
  if(ID==5) f=smoothstep(.5,.6,d)*smoothstep(.55,.42,q.x)*smoothstep(.75,.6,q.y);
  if(ID==2) f=smoothstep(.3,.24,q.y)*.6;
  if(f>0.){
    float g=.35+1.1*ns(vec2(uT*.35-q.x*2.5,q.y*1.5));
    q+=f*g*.0030*vec2(sin(q.y*17.+q.x*9.+uT*1.6+ns(q*11.)*2.6), .75*cos(q.x*21.-q.y*6.+uT*1.25+ns(q*9.+9.)*2.6));
  }

  float lod=max(0.,log2(float(textureSize(I,0).x)*sc.x/uRes.x));
  float spec=0.;

  if(ID==2){ // la piscine
    float yl=q.x<.508? .688-.283*q.x : .545;
    float w=smoothstep(yl,yl+.012,q.y)*smoothstep(.0,-.008,q.x-(.779+(q.y-.544)*.112))*smoothstep(.44,.36,d);
    if(w>0.){
      float z=.09/(q.y-.455);
      vec2 p=vec2((q.x-.6)*z*9.,z*7.);
      vec2 g=vec2(ns(p*2.2+vec2(uT*.55,uT*.2))-.5+.6*(ns(p*5.1-vec2(uT*.8,-uT*.35))-.5),
                  ns(p*2.4+vec2(-uT*.35,uT*.6)+30.)-.5+.6*(ns(p*4.7+uT*.75+70.)-.5));
      float amp=clamp((q.y-.5)*2.6,.1,1.);
      vec2 dsp=g*vec2(.017,.021)*amp;
      for(int i=0;i<8;i++){
        vec4 R=uRip[i]; if(R.w<=0.) continue;
        vec2 e=(s-R.xy)*vec2(ar,2.3); float r=length(e)+1e-4, fr=R.z*.34;
        float wv=sin((r-fr)*85.)*exp(-pow((r-fr)*11.,2.))*exp(-R.z*1.25)*R.w;
        dsp+=e/r*wv*.011*amp; spec+=max(wv,0.)*.3;
      }
      q+=dsp*w;
      vec2 pg=p*vec2(1.7,.62); float gl=ns(pg*15.+g*2.+vec2(uT*1.5,-uT*.5))*ns(pg*12.3+g*2.-vec2(uT*1.1,uT*.6)+50.);
      spec+=pow(gl,6.)*3.2*smoothstep(.5,.6,q.y);
      float ca=1.-abs(2.*ns(p*3.1+g*1.6+uT*.25)-1.);
      spec+=pow(ca,9.)*.11*amp; spec*=w;
    }
  }
  float aq=0.;
  if(ID==1){ // l'aquarium de la salle
    aq=smoothstep(.757,.764,q.x)*smoothstep(.335,.32,q.y)*smoothstep(.045,.075,q.y+(q.x-.757)*.13);
    q+=aq*vec2(sin(q.y*70.+uT*1.4),cos(q.x*60.+uT*1.1))*.0021;
  }

  vec3 col=textureLod(I,q,lod).rgb+spec;
  float L=lum(col);

  if(ID==0||ID==5||ID==7){ // guirlandes et lampes
    vec3 bl=textureLod(I,q,lod+4.2).rgb, bl2=textureLod(I,q,lod+5.6).rgb;
    float hl=smoothstep(.6,.92,L);
    float tw=.55+.95*ns(q*vec2(190.,120.)+vec2(0.,uT*1.1));
    col*=mix(1.,tw,hl*(ID==0?.75:.3));
    col+=(max(bl-.3,0.)*.55+max(bl2-.22,0.)*.5)*(.85+.15*sin(uT*.9+q.x*7.));
  }

  if(ID==0){
    float seuil=.06+.42*abs(q.x-.12)+.10*h1(floor(vec2(q.x*26.,q.y*7.)));
    float lampe=smoothstep(seuil,seuil+.015,uOuv), halo=smoothstep(.02+.42*abs(q.x-.12),.34+.42*abs(q.x-.12),uOuv);
    float vif=smoothstep(.5,.85,L);
    col*=mix(.035+.05*uOuv,1.,mix(halo,lampe,vif));
    col+=vif*lampe*exp(-max(uOuv-seuil,0.)*26.)*vec3(1.,.8,.5)*1.6*step(uOuv,.999);
    // projecteurs qui balaient la piste
    float yf=q.y*.8353, fl=smoothstep(0.,.012,yf-max(.872-.3083*q.x,.69+.55*(q.x-.6)));
    vec2 a1=vec2(.42+.2*sin(uT*.31),.86+.09*cos(uT*.43)), a2=vec2(.62+.2*cos(uT*.27),.9+.08*sin(uT*.37)), a3=vec2(.55+.25*sin(uT*.19+2.),.95+.05*sin(uT*.5));
    vec2 k=vec2(1.,2.1);
    vec3 sp=vec3(.05,.85,.75)*exp(-dot((q-a1)*k,(q-a1)*k)*42.)+vec3(.75,.2,1.)*exp(-dot((q-a2)*k,(q-a2)*k)*42.)+vec3(1.,.66,.16)*exp(-dot((q-a3)*k,(q-a3)*k)*55.);
    col+=fl*sp*(col*1.3+.04)*smoothstep(.6,.9,uOuv);

    // le nom, posé dans le jardin derrière les arbres
    vec2 bt=(proj(b,c,.4,push,m)-b)/sc; vec2 ts=s+bt;
    float tl=.34+.055*floor(ts.x*9.), li=smoothstep(tl,tl+.02,uOuv);
    li*=uOuv>.999?1.:step(.38,h1(vec2(floor(ts.x*9.),floor(uOuv*70.))))+smoothstep(tl+.09,tl+.13,uOuv)*(1.-step(.38,h1(vec2(floor(ts.x*9.),floor(uOuv*70.)))));
    float a=texture(M,ts).r*li, g=textureLod(M,ts,4.).r*li, g2=textureLod(M,ts,6.).r*li;
    float arbre=smoothstep(.4,.47,d), cache=arbre*smoothstep(.06,.24,lum(textureLod(I,q,lod).rgb));
    vec3 tc=vec3(1.,.95,.80);
    col+=arbre*col*(g*.9+g2*1.3)*tc*uLit;
    col=mix(col,tc*(.96+.04*sin(uT*2.)),a*(1.-cache)*uLit);
    col+=(1.-arbre*.65)*(g*.13+g2*.2)*vec3(1.,.8,.42)*uLit;

    col+=lucioles(s,d,14.,.0042)*vec3(1.,.86,.36);
  }
  if(ID==1){ // premières lumières
    float ray=fbm(vec2(dot(s*vec2(ar,1.),vec2(.75,.55))*3.2,uT*.05));
    col*=mix(vec3(1.05,.86,.66),vec3(1.),smoothstep(.0,.8,pr));
    col+=vec3(1.,.78,.42)*smoothstep(.45,.85,ray)*.2*(1.-.5*pr);
    col+=aq*pow(1.-abs(2.*ns(q*vec2(34.,46.)+uT*.45)-1.),6.)*vec3(.55,.9,1.)*.13;
    col+=lucioles(s,d,12.,.0022)*vec3(1.,.95,.8)*.5;
  }
  if(ID==3){ // la vapeur qui monte de la pizza
    vec2 w=vec2(s.x*ar*2.1,s.y*2.3+uT*.21); w.x+=.55*fbm(w*1.4-uT*.09);
    col=textureLod(I,q,lod+4.6).rgb; col=pow(col,vec3(1.25))*vec3(.62,.33,.16)*(1.15-.75*length(s-vec2(ar>1.?.64:.5,.42)));
    float a3=texture(M,s+uCam*.012+vec2((pr-.35)*.1,0.)).r, g3=textureLod(M,s+uCam*.012+vec2((pr-.35)*.1,0.),5.).r;
    col+=g3*vec3(1.,.5,.12)*.22; col=mix(col,vec3(1.,.78,.18),a3);
    float va=smoothstep(.42,.86,fbm(w*1.55+vec2(uT*.03,0.)));
    vec2 e=(q-vec2(.5,.36))*vec2(1.,1.15);
    va*=.55*smoothstep(.6,.1,length(e))*smoothstep(-.02,.22,s.y);
    col=1.-(1.-col)*(1.-va*.5*vec3(1.,.97,.92));
  }
  if(ID==4){ // fin d'après-midi : ombres de feuilles et heure dorée
    float om=smoothstep(.42,.62,fbm(q*vec2(7.,5.)+vec2(.35*sin(uT*.4),.2*cos(uT*.33))));
    col*=1.-om*.2*smoothstep(.2,.6,q.y);
    col=mix(col,pow(col,vec3(1.15))*vec3(1.12,.74,.46),.18+.62*pr);
  }
  if(ID==1||ID==2||ID==4||ID>=5){ // le mot géant, pris dans la profondeur du décor
    float td=ID==1?(ar>1.?.13:.38):ID==2?.42:ID==4?.40:ID==5?.72:uTd;
    vec2 bt=(proj(b,c,td*.8,push,m)-b)/sc, ts=s+bt+vec2((pr-.35)*.07,0.);
    float oc=smoothstep(td,td+.035,d), a=texture(M,ts).r, g=textureLod(M,ts,5.).r;
    vec3 tc=ID==1?vec3(.06,.24,.16):ID==2?vec3(1.):ID==4?vec3(.70,.02,.09):ID>=6?vec3(1.,.98,.90):vec3(1.,.93,1.);
    if(ID==2){ // reflet du mot dans l'eau
      float yb=.52; vec2 tr=vec2(ts.x+(q.x-.5)*0.+.012*sin(s.y*120.+uT*3.)*smoothstep(.5,.8,s.y)+(ns(vec2(s.x*20.,s.y*60.-uT*2.))-.5)*.03,2.*yb-ts.y);
      float re=textureLod(M,tr,1.5).r*smoothstep(yb,yb+.01,ts.y)*smoothstep(.95,.5,s.y);
      col=mix(col,vec3(.93,1.,1.),re*(1.-oc)*.5);
    }
    if(ID==5) col=col*(1.-min(1.,g*1.3)*.6*(1.-oc))+(g*.35+textureLod(M,ts,6.).r*.7)*vec3(.62,.16,1.)*(1.-oc*.6);
    else col*=1.-g*(ID>=6?.38:.16)*(1.-oc);
    col=mix(col,tc,a*(1.-oc)*(ID==1?.93:.97));
  }
  if(ID==7) col=col*1.12+lucioles(s,d,14.,.0045)*vec3(1.,.84,.4);
  if(ID==5){
    float vi=smoothstep(1.35,2.2,(col.b+.04)/(col.g+.04));
    col*=mix(1.,.86+.26*sin(uT*.6+q.x*4.),vi);
    float al=smoothstep(.0,.35,pr+uTW);
    col*=mix(.5,1.,al);
    col+=lucioles(s,d,9.,.004)*vec3(1.,.84,.4)*.8;
  }
  return col;
}

void main(){ float d; vec3 c=scene(iA,dA,mA,uFA,v,uPA,uPush,d); o=vec4(c,d);
}`;

  const BRUIT = FS.slice(FS.indexOf('float h1('), FS.indexOf('vec2 proj('));

  /* La Gigantesca en volume : leur photo redressée sert de relief et de couleur */
  const FP = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D iP;
uniform vec2 uRes, uCtr; uniform float uT, uR, uOpen, uLift, uLeve, uAlpha; uniform mat3 uM; uniform vec4 uFil[7]; uniform int uPas;
${BRUIT}
const float PI=3.14159265;
vec3 tx(vec2 q){ return texture(iP,q/2.08+.5).rgb; }
float haut(vec2 q){
  float r=length(q); vec3 c=textureLod(iP,q/2.08+.5,3.2).rgb;
  float h=.05+.038*lum(c)+.035*exp(-pow((r-.88)/.05,2.));
  h+=smoothstep(.2,.03,r)*.055;
  if(r>.88) h=mix(h,-.03,pow(clamp((r-.88)/.075,0.,1.),2.5));
  return h;
}
// part sous le point p : renvoie sa position d'origine, et si elle existe
bool part(vec3 p, out vec2 q, out float zz, out float k){
  float a=atan(p.y,p.x); k=floor((a+PI)/(PI/4.)); k=min(k,7.);
  float m=(k+.5)*PI/4.-PI, e=uOpen+(k==uLeve?uLift*.42:0.);
  q=p.xy-e*vec2(cos(m),sin(m)); zz=p.z-(k==uLeve?uLift*.62:0.);
  float da=abs(mod(atan(q.y,q.x)-m+PI,2.*PI)-PI);
  return da<PI/8. && length(q)<.955 && dot(q,vec2(cos(m),sin(m)))>0.;
}
float dedans(vec3 p, out vec2 q, out float k){ float z; if(!part(p,q,z,k)) return -1.; float h=haut(q); return z<h&&z>-.05? h-z+.0001 : -1.; }
vec4 rendu(vec2 vv){
  float ar=uRes.x/uRes.y; vec2 s=(vv-uCtr)*vec2(ar,-1.)/uR;
  float D=4.2; mat3 T=transpose(uM);
  vec3 ro=T*vec3(0.,0.,D), rd=T*normalize(vec3(s,-D));
  // ombre portée
  vec2 so=s-vec2(.10,-.30); so.y*=1.5; float om=.55*smoothstep(1.25,.35,length(so));
  vec4 res=vec4(0.,0.,0.,om);
  float zM=.22+uLift*.62, zm=-.05;
  float t0=(zM-ro.z)/rd.z, t1=(zm-ro.z)/rd.z; if(t0>t1){ float x=t0; t0=t1; t1=x; }
  // enveloppe cylindrique
  float RR=1.+uOpen+uLift*.42, A=dot(rd.xy,rd.xy), B=dot(ro.xy,rd.xy), C=dot(ro.xy,ro.xy)-RR*RR, di=B*B-A*C;
  float touche=-1., leve=0.; vec2 q; float k;
  if(di>0.||A<1e-5){
    if(A>1e-5){ di=sqrt(di); t0=max(t0,(-B-di)/A); t1=min(t1,(-B+di)/A); }
    if(t1>t0){
      float dt=(t1-t0)/float(uPas), t=t0;
      for(int i=0;i<=uPas;i++){ if(dedans(ro+rd*t,q,k)>0.){ touche=t; break; } t+=dt; }
      if(touche>0.){ float lo=touche-dt, hi=touche; for(int i=0;i<6;i++){ float m=(lo+hi)*.5; if(dedans(ro+rd*m,q,k)>0.) hi=m; else lo=m; } touche=hi; }
    }
  }
  vec3 Lk=normalize(vec3(-.55,.75,.75)), V=vec3(0.,0.,1.);
  if(touche>0.){
    vec3 p=ro+rd*touche; float prof=dedans(p,q,k); part(p,q,leve,k); float zl=leve; leve=(k==uLeve)?1.:0.;
    float r=length(q); vec3 col, n; float br=0.;
    if(zl<-.045){ // dessous de la pâte
      n=vec3(0.,0.,-1.); col=mix(vec3(.86,.62,.34),vec3(.42,.22,.09),smoothstep(.45,.75,fbm(q*9.))); col*=.75+.25*ns(q*60.);
    } else if(prof>.022){ // tranche coupée
      float a=(k+.5)*PI/4.-PI, da=atan(q.y,q.x)-a; da=mod(da+PI,2.*PI)-PI; n=vec3(sin(a)*-sign(da),cos(a)*sign(da),0.);
      if(r>.93) n=vec3(q/r,0.);
      float u=smoothstep(-.05,.05,zl); vec3 mie=mix(vec3(.80,.56,.28),vec3(.98,.86,.62),smoothstep(0.,.35,u)); mie*=.8+.3*ns(vec2(r*70.,zl*160.));
      col=mix(mie,tx(q*.985)*vec3(1.05,.92,.75),smoothstep(.02,.045,zl)); col=mix(col,vec3(.72,.16,.05),.55*smoothstep(.012,.0,abs(zl-.026)));
      if(r>.9) col=mix(vec3(.62,.34,.13),vec3(.84,.60,.30),ns(vec2(atan(q.y,q.x)*26.,zl*50.)));
    } else {
      float e=.006; n=normalize(vec3(haut(q-vec2(e,0.))-haut(q+vec2(e,0.)),haut(q-vec2(0.,e))-haut(q+vec2(0.,e)),2.*e*1.1));
      col=tx(q); col=pow(col,vec3(1.12))*vec3(1.10,1.0,.88); br=smoothstep(.45,.85,lum(col))*smoothstep(.93,.85,r);
      float cr=smoothstep(.865,.925,r+.02*(ns(q*14.)-.5)); vec3 cc=mix(vec3(.80,.50,.20),vec3(.46,.20,.06),smoothstep(.35,.8,fbm(q*11.)+.35*smoothstep(.9,.96,r))); col=mix(col,cc*(.85+.3*ns(q*70.)),cr); br*=1.-cr;
    }
    vec3 N=normalize(uM*n); float df=max(dot(N,Lk),0.), rim=pow(1.-max(dot(N,V),0.),3.);
    vec3 Hh=normalize(Lk+V); float sp=pow(max(dot(N,Hh),0.),46.);
    // ombre de la part levée sur le reste
    float omb=1.; if(leve<.5&&uLift>.01){ float m=(uLeve+.5)*PI/4.-PI; vec2 g=p.xy-vec2(cos(m),sin(m))*(.6+uLift*.2); omb=1.-.45*uLift*smoothstep(.55,.1,length(g)); }
    col=col*(.40+.95*df)*omb*vec3(1.05,.98,.9)+sp*(.18+.7*br)*vec3(1.,.93,.78)+rim*vec3(1.,.55,.2)*.22;
    res=vec4(col,1.);
  }
  // fils de fromage
  if(uLift>.03&&leve<.5) for(int i=0;i<7;i++){
    vec4 f=uFil[i]; vec2 a=f.xy, b=f.zw; float u=(s.y-a.y)/(b.y-a.y); if(u<0.||u>1.) continue;
    float cx=mix(a.x,b.x,u)+.05*sin(u*PI)*sin(float(i)*2.4+1.), w=(.016+.075*pow(abs(2.*u-1.),2.2))*(1.2-uLift*.55)*(.6+.5*h1(vec2(float(i),2.)));
    float x=(s.x-cx)/w; float m=smoothstep(1.,.75,abs(x)); if(m<=0.) continue;
    vec3 c=mix(vec3(1.,.90,.60),vec3(.86,.62,.26),abs(x)*.8)+pow(max(0.,1.-abs(x+.35)*2.2),2.)*.35; res=mix(res,vec4(c,1.),m);
  }
  // herbes et épices en suspension
  for(float i=0.;i<16.;i++){
    float a=h1(vec2(i,1.7)), b=h1(vec2(i,5.3)), c=h1(vec2(i,8.9)); float an=i*2.4+uT*(.10+.16*a), ra=.75+.75*b;
    vec2 g=s-vec2(cos(an)*ra,sin(an)*ra*.62+.12*sin(uT*.7+i)); float ro2=uT*(a-.5)*3.+i; g=mat2(cos(ro2),-sin(ro2),sin(ro2),cos(ro2))*g;
    float tz=.4+1.5*c, sz=.020*tz, fl=.10+.8*abs(tz-1.); vec2 h=g/sz; h.y*=1.4+1.1*abs(sin(uT*(.5+a)+i)); h.x+=h.y*h.y*.25;
    float m=smoothstep(1.+fl*.5,1.-fl*.5,length(h))*(1.-.45*smoothstep(1.4,1.9,tz)); 
    vec3 cc=a<.55?mix(vec3(.10,.34,.08),vec3(.35,.62,.14),h.x*.4+.5):b<.5?vec3(.95,.42,.06):vec3(.98,.86,.55);
    if(tz<.9&&touche>0.) m=0.; res=mix(res,vec4(cc*(.7+.5*h.x*.4+.3),1.),m*uOuvP());
  }
  return vec4(res.rgb*res.a,res.a)*uAlpha;
}
void main(){ vec2 d=.27/uRes; o=vec4(0.); if(uAlpha<=0.) return; for(int j=0;j<2;j++) o+=.5*rendu(v+d*vec2(1.,.6)*(float(j)*2.-1.)); }`.replace('uOuvP()', 'smoothstep(.2,.9,uAlpha)');

  /* Développement final : liquides, éclats, flou de vitesse, halo */
  const FF = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D iF, iG; uniform vec2 uRes; uniform float uT, uK, uMix, uVel, uScrim, uFlou, uHalo;
${BRUIT}
float kk=0.;
#if TR<0
vec3 iml(vec2 p,float l){ return textureLod(iF,vec2(p.x,1.-p.y),l).rgb; }
#else
vec3 iml(vec2 p,float l){ p.y=1.-p.y; if(kk<=.001) return textureLod(iF,p,l).rgb; if(kk>=.999) return textureLod(iG,p,l).rgb; return mix(textureLod(iF,p,l).rgb,textureLod(iG,p,l).rgb,kk); }
#endif
vec3 im(vec2 p){ return iml(p,0.); }
float nappe(vec2 p){ return fbm(p*1.3)+.5*ns(p*3.1+7.); }
void main(){
  float ar=uRes.x/uRes.y; vec2 s=v, p=s; vec3 add=vec3(0.); vec3 bord=vec3(0.); float eau=0., bis=0., arete=0.; vec2 nb=vec2(0.); float ep=0.;

  kk=uMix;
#if TR==0||TR==6
  { float th=(1.-textureLod(iF,vec2(s.x,1.-s.y),0.).a)*.62+fbm(s*vec2(ar,1.)*4.)*.38; kk=smoothstep(th,th+.3,uMix*1.32); bord=vec3(1.,.72,.3)*pow(4.*kk*(1.-kk),2.)*.16; }
#endif
#if TR==2||TR==4
  {
    vec2 ce=TR==2?vec2(ar>1.?.655:.5,ar>1.?.5:.4):vec2(.52,.72), e=(s-ce)*vec2(ar,1.); float an=atan(e.y,e.x), l=length(e);
    float R=(TR==2?uMix:uMix*uMix)*(1.35*max(ar,1.)+.35)-.06, w=(fbm(vec2(abs(an)*3.,l*3.-uT*.6))-.5)*(TR==2?.09:.2), x=R-l-w*min(R*3.,1.);
    kk=smoothstep(0.,.012,x); vec3 cr=TR==2?vec3(1.,.6,.12):vec3(.66,.22,1.);
    bord=(exp(-abs(x)*42.)*1.5*mix(cr,vec3(1.),.45)+exp(-abs(x)*7.)*.5*cr)*smoothstep(0.,.08,uMix)*(1.-smoothstep(.9,1.,uMix));
  }
#endif
  if(TR==1){ // plongeon : l'eau monte, on traverse, on refait surface
    float niv=uK<.5?mix(1.2,-.2,smoothstep(0.,.42,uK)):mix(-.2,1.25,smoothstep(.56,1.,uK));
    float ag=.05*(1.-abs(2.*uK-1.))+.018;
    float su=niv+ag*sin(s.x*ar*4.+uT*2.6)+ag*.6*sin(s.x*ar*9.-uT*3.7)+ag*.8*(ns(vec2(s.x*ar*6.,uT*1.6))-.5);
    float x=s.y-su; eau=smoothstep(0.,.004,x); arete=exp(-abs(x)*90.)*1.+.55*exp(-max(x,0.)*16.)*eau;
    vec2 w=vec2(ns(s*vec2(ar,1.)*5.+vec2(uT*.8,0.))-.5,ns(s*vec2(ar,1.)*5.+vec2(9.,uT*.9))-.5);
    p+=eau*(w*.055+vec2(0.,-.10*exp(-x*13.))); 
    // gouttes sur l'objectif en sortant
    float g=smoothstep(.6,.72,uK)*(1.-smoothstep(.86,1.,uK))*(1.-eau);
    if(g>0.) for(float j=0.;j<2.;j++){ vec2 gr=vec2(ar,1.)*(9.+j*8.), u=s*gr; u.y-=uK*(5.+j*4.)*(.5+h1(vec2(floor(u.x),j))); vec2 id=floor(u), f=fract(u)-.5; float h=h1(id+j*13.);
      if(h>.62){ vec2 c=(vec2(h1(id+3.),h1(id+5.))-.5)*.5; vec2 e=f-c; e.y*=e.y<0.?.62:1.; float rr=(.10+.17*h1(id+9.))*g, l=length(e); float m=smoothstep(rr,rr*.8,l); p-=m*e*.16; add+=m*(pow(max(0.,1.-length(e+rr*.4)/(rr*.45)),2.)*.8-.06); } }
  }
  if(TR==3){ // le bissap coule
    float c=s.x*ar; vec2 fl=vec2(c*1.9,s.y*.75-uK*3.4);
    float d1=fbm(vec2(c*2.3,3.))*.62+pow(ns(vec2(c*7.,8.)),3.)*.55, av=mix(-1.15,1.25,smoothstep(0.,.46,uK))+d1, ar2=mix(-1.2,1.3,smoothstep(.54,1.,uK))+fbm(vec2(c*2.7,20.))*.6-.25*pow(ns(vec2(c*8.,31.)),3.);
    float x=min(av-s.y,(s.y-ar2)*1.); if(uK<.5) x=av-s.y; else x=s.y-ar2;
    bis=smoothstep(0.,.005,x); ep=1.-exp(-max(x,0.)*20.);
    float e=.012, n0=nappe(fl); nb=vec2(nappe(fl+vec2(e,0.))-n0,nappe(fl+vec2(0.,e))-n0)/e; nb.y+=(uK<.5?-1.:1.)*3.6*exp(-max(x,0.)*34.); nb*=.34; p+=bis*nb*.03;
  }
  float fv=uFlou+min(abs(uVel)*.05,.045);
  vec3 col;
  vec2 c0=(p-.5);
  if(fv>.002){ col=vec3(0.); float j=h1(gl_FragCoord.xy+fract(uT)*7.); for(float i=0.;i<9.;i++){ float k=(i+j)/9.; col+=im(p-c0*fv*k); } col/=9.; }
  else col=im(p);
  float ab=(.0010+fv*.05)*dot(c0,c0)*4.; col.r=mix(col.r,im(p-c0*ab*2.).r,fv>.002?.4:1.); col.b=mix(col.b,im(p+c0*ab*2.).b,fv>.002?.4:1.);
  // halo lumineux
  vec2 px=1./uRes; vec3 h=vec3(0.); for(float i=0.;i<4.;i++){ vec2 d=vec2(mod(i,2.)*2.-1.,floor(i/2.)*2.-1.); h+=max(iml(p+d*px*9.,4.)-.62,0.)*.5+max(iml(p+d*px*36.,6.)-.5,0.)*.55; }
  col+=h*.1875*uHalo+bord;

  if(TR==1){
    float pr=smoothstep(.0,1.,abs(s.y-.1)); vec3 bl=mix(vec3(.05,.62,.78),vec3(.0,.13,.30),pr); float plein=smoothstep(.12,.45,uK)*(1.-smoothstep(.58,.9,uK));
    vec3 u=mix(col*vec3(.45,.88,1.),bl,.30+.42*plein);
    vec2 cp=s*vec2(ar,1.)*4.; float ca=1.-abs(2.*ns(cp+vec2(ns(cp*1.7+uT*.5)*1.4,uT*.35))-1.); u+=pow(ca,7.)*.22*vec3(.6,1.,1.)*(1.-s.y*.6);
    float an=atan(s.x-.5,s.y+.35); float ra=ns(vec2(an*13.,uT*.35))*ns(vec2(an*29.,-uT*.5)); u+=ra*.75*vec3(.5,.95,1.)*smoothstep(1.05,0.,s.y);
    for(float i=0.;i<34.;i++){ float a=h1(vec2(i,2.)),b=h1(vec2(i,4.)),c=h1(vec2(i,6.)); float rr=.004+.026*c*c*c; vec2 q=vec2(a+.025*sin(uT*2.+i*3.),fract(b-uT*(.10+.32*c)-uK*1.6)*1.3-.15); vec2 e=(s-q)*vec2(ar,1.); float l=length(e)/rr; if(l<1.3){ float an2=smoothstep(.55,1.,l)*smoothstep(1.15,1.,l); u+=an2*.5*vec3(.8,1.,1.)+smoothstep(.35,.0,length(e/rr+vec2(.38,.4)))*.9; } }
    col=mix(col,u,eau); col=mix(col,vec3(.90,1.,1.),clamp(arete*.75,0.,1.)*step(.004,uK)*(1.-step(.998,uK)));
  }
  if(TR==3&&bis>0.){
    vec3 n=normalize(vec3(-nb,1.)); vec3 L=normalize(vec3(-.45,-.6,.75)); float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),38.), sp2=pow(max(dot(reflect(-normalize(vec3(.7,-.35,.6)),n),vec3(0.,0.,1.)),0.),16.);
    float dn=.5+.5*dot(n.xy,vec2(-.5,-.8)); vec3 r=mix(vec3(.20,.0,.035),vec3(.80,.03,.10),dn); r+=col*vec3(.75,.06,.10)*(1.-ep)*1.3;
    r+=vec3(1.,.28,.30)*pow(1.-n.z,1.5)*.5; col=mix(col,r+sp*vec3(1.,.93,.9)*.95+sp2*vec3(1.,.45,.45)*.22,bis);
  }
  if(TR==0){ // le soleil passe
    float k=uK, m=smoothstep(.05,.5,k)*(1.-smoothstep(.55,1.,k)); vec2 ce=vec2(.62,mix(1.25,.30,smoothstep(0.,.75,k))), e=(s-ce)*vec2(ar,1.); float l=length(e), an=atan(e.y,e.x);
    float R=.02+.17*m, ra=.55+.9*ns(vec2(an*7.,uT*.25))*ns(vec2(an*17.+4.,-uT*.2));
    vec3 so=vec3(1.,.93,.70)*smoothstep(R*1.05,R*.9,l)*1.2+vec3(1.,.62,.20)*exp(-l*3.1)*1.25*ra+vec3(1.,.45,.16)*exp(-l*1.2)*.42;
    col=1.-(1.-clamp(col,0.,1.))*(1.-clamp(so*m,0.,1.)); col+=m*m*.12*vec3(1.,.8,.5);
  }
  if(TR==4){ // gerbe d'étincelles quand la nuit s'allume
    float m=smoothstep(.05,.2,uK)*(1.-smoothstep(.7,1.,uK));
    if(m>0.) for(float i=0.;i<40.;i++){ float a=h1(vec2(i,1.))*6.2832,b=h1(vec2(i,3.)),c=h1(vec2(i,5.)); float d=uK*(.35+1.5*b); vec2 q=vec2(.52,.72)+vec2(cos(a)*d/ar,sin(a)*d*.8+uK*uK*.35); vec2 e=(s-q)*vec2(ar,1.); vec2 di=vec2(cos(a),sin(a)); float al=dot(e,di), tr=dot(e,vec2(-di.y,di.x)); float g=exp(-tr*tr*3e5)*exp(-al*al*(al<0.?900.:9000.))+.2*exp(-dot(e,e)*2600.); add+=m*g*mix(vec3(1.,.78,.3),vec3(.85,.45,1.),step(.5,c))*1.5; }
  }
  col+=add;
  // assise du texte
  float bas=smoothstep(.25,1.,s.y), g=smoothstep(.75,.0,s.x);
  float voile=ar>1.05 ? bas*(.35+.55*g)+.34*g*smoothstep(1.,.3,abs(s.y-.62)*2.) : bas*1.05;
  col*=1.-clamp(voile*uScrim,0.,.86);
  col*=1.-.42*smoothstep(.16,.0,s.y)*min(uScrim,1.);
  col*=1.-.34*pow(length((s-.5)*vec2(1.1,1.)),2.4);
  col+=(h1(gl_FragCoord.xy+fract(uT)*61.)-.5)*.026;
  o=vec4(col,1.);
}`;

  function creer(cv, defs, opts) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // chaque effet est un petit programme, compilé en arrière-plan et seulement quand il approche
    const ext = gl.getExtension('KHR_parallel_shader_compile'), progs = {};
    function lancer(nom) {
      if (progs[nom]) return progs[nom];
      const [g, n] = nom.split(':'), src = g === 's' ? FS.replace('300 es', '300 es\n#define ID ' + n) : g === 'f' ? FF.replace('300 es', '300 es\n#define TR ' + n) : FP;
      const pg = gl.createProgram(), sh = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, src]].map(([t, x]) => { const c = gl.createShader(t); gl.shaderSource(c, x); gl.compileShader(c); gl.attachShader(pg, c); return c; });
      gl.bindAttribLocation(pg, 0, 'p'); gl.linkProgram(pg); return (progs[nom] = { pg, sh, loc: {}, ok: false });
    }
    function prets(nom) {
      const Q = lancer(nom); if (Q.ok) return true;
      if (ext && !gl.getProgramParameter(Q.pg, ext.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(Q.pg, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn(nom, Q.sh.map(c => gl.getShaderInfoLog(c)).join(' ')); throw new Error('effet ' + nom); }
      return (Q.ok = true);
    }
    const idS = i => defs[i].id === undefined ? i : defs[i].id, trS = i => defs[i].tr === undefined ? i : defs[i].tr;
    lancer('s:' + idS(0)); lancer('f:-1');
    let P = null;
    const prendre = nom => { P = progs[nom]; gl.useProgram(P.pg); };
    const u = n => (n in P.loc ? P.loc[n] : (P.loc[n] = gl.getUniformLocation(P.pg, n)));

    const tex = (src, mip) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    };
    const charger = src => new Promise((ok, ko) => {
      const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ko(new Error('image ' + src)); i.src = src;
    });

    const vide = tex(new ImageData(1, 1), false);
    const S = defs.map(() => ({ etat: 0, mot: vide })); let pizza = null;
    function demander(i) {
      if (!defs[i]) return Promise.resolve();
      if (S[i].etat) return S[i].p;
      S[i].etat = 1; lancer('s:' + idS(i)); if (i) lancer('f:' + trS(i - 1)); if (defs[i].objet) lancer('p');
      if (defs[i].objet) charger(defs[i].objet).then(o => { pizza = tex(o, true); }).catch(() => {});
      S[i].p = Promise.all([charger(defs[i].photo), charger(defs[i].relief)]).then(([a, b]) => {
        S[i].ratio = a.naturalWidth / a.naturalHeight; S[i].img = tex(a, true); S[i].dep = tex(b, false); S[i].etat = 2;
      });
      return S[i].p;
    }

    let W = 0, H = 0, echelle = opts.echelle || 1, toiles = [];
    function taille() {
      const r = cv.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, opts.dprMax) * echelle;
      const w = Math.max(2, Math.round(r.width * k)), h = Math.max(2, Math.round(r.height * k));
      if (w === W && h === H) return;
      W = cv.width = w; H = cv.height = h; gl.viewport(0, 0, w, h);
      toiles.forEach(c => { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f); });
      toiles = [0, 1].map(() => {
        const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f };
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function mot(i, canvas) { if (S[i].mot !== vide) gl.deleteTexture(S[i].mot); S[i].mot = tex(canvas, true); }

    const rip = new Float32Array(32), fil = new Float32Array(28);
    const bind = (n, t, name) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(name), n); };

    function matrice(ax, ay, az) { // Rx·Ry·Rz, rangée par colonnes
      const [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
      return [c * e, a * f + b * d * e, b * f - a * d * e, -c * f, a * e - b * d * f, b * e + a * d * f, d, -b * c, a * c];
    }
    function dessinerPizza(e, z) {
      prendre('p'); bind(0, pizza, 'iP');
      const M = matrice(z.ax, z.ay, z.az), pr = (x, y, h) => { const X = M[0] * x + M[3] * y + M[6] * h, Y = M[1] * x + M[4] * y + M[7] * h, Z = M[2] * x + M[5] * y + M[8] * h, k = 4.2 / (4.2 - Z); return [X * k, Y * k]; };
      // part à lever : celle qui passe devant, à droite
      const m = (z.part + .5) * Math.PI / 4 - Math.PI, dx = Math.cos(m), dy = Math.sin(m);
      for (let i = 0; i < 7; i++) {
        const c = i < 3 ? 1 : i < 6 ? -1 : 0, r = [.3, .5, .7, .36, .56, .74, .14][i], an = m + c * Math.PI / 8 * .93, x = Math.cos(an) * r, y = Math.sin(an) * r, an2 = m + c * Math.PI / 8 * 1.1;
        const A = pr(Math.cos(an2) * r + z.ouvre * dx * .6, Math.sin(an2) * r + z.ouvre * dy * .6, .06), e2 = z.ouvre + z.leve * .42, B = pr(x + e2 * dx, y + e2 * dy, z.leve * .62 + .01);
        fil.set([...A, ...B], i * 4);
      }
      gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uCtr'), z.x, z.y); gl.uniform1f(u('uT'), e.t); gl.uniform1f(u('uR'), z.r); gl.uniform1f(u('uOpen'), z.ouvre); gl.uniform1f(u('uLift'), z.leve); gl.uniform1f(u('uLeve'), z.part); gl.uniform1f(u('uAlpha'), z.alpha);
      gl.uniformMatrix3fv(u('uM'), false, M); gl.uniform4fv(u('uFil[0]'), fil); gl.uniform1i(u('uPas'), opts.pas * 2 + 14);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const R = z.r * 1.9 * H, X = z.x * W, Y = (1 - z.y) * H; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, X - R), Math.max(0, Y - R), 2 * R, 2 * R);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }

    const visible = i => S[i] && S[i].etat === 2 && prets('s:' + idS(i));
    function decor(n, i, e, p, push, tw) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, toiles[n].f); const id = idS(i); prendre('s:' + id);
      bind(0, S[i].img, 'iA'); bind(1, S[i].dep, 'dA'); bind(2, S[i].mot, 'mA');
      const c = H > W ? defs[i].portrait : defs[i].cadre;
      gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uCam'), e.cx, e.cy); gl.uniform3f(u('uFA'), S[i].ratio, c[0], c[1]);
      gl.uniform1i(u('uSteps'), opts.pas); gl.uniform1f(u('uT'), e.t); gl.uniform1f(u('uPA'), p); gl.uniform1f(u('uPush'), push);
      gl.uniform1f(u('uLit'), 1); gl.uniform1f(u('uOuv'), e.ouv); gl.uniform1f(u('uTW'), tw); gl.uniform1f(u('uTd'), defs[i].td || .3);
      if (id === 2) { rip.fill(0); e.ondes.slice(-8).forEach((o, j) => rip.set([o.x, o.y, e.t - o.t, o.f], j * 4)); gl.uniform4fv(u('uRip[0]'), rip); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (id === 3 && e.pizza && pizza && prets('p')) dessinerPizza(e, e.pizza);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, toiles[n].t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    function dessiner(e) {
      const a = e.a, b = Math.min(a + 1, defs.length - 1); let mix = e.mix, tr = e.tr;
      if (!prets('f:-1')) return false;
      if (!visible(a)) return false;
      if (tr >= 0 && (!visible(b) || !prets('f:' + tr))) { tr = -1; mix = 0; }
      if (mix < .999) decor(0, a, e, e.p, e.p * .16 + (tr === 0 || tr === 6 ? mix * mix * 1.15 : tr === 4 ? mix * .35 : tr >= 0 ? mix * .2 : 0) + (idS(a) ? 0 : .42 * (1 - e.ouv) * (1 - e.ouv)), .35);
      if (mix > .001) decor(1, b, e, 0, -.045 * (1 - mix), mix * .35);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); prendre('f:' + tr); bind(0, toiles[0].t, 'iF'); bind(1, toiles[1].t, 'iG');
      gl.uniform2f(u('uRes'), W, H); gl.uniform1f(u('uT'), e.t); gl.uniform1f(u('uK'), e.k); gl.uniform1f(u('uMix'), mix); gl.uniform1f(u('uVel'), e.vel); gl.uniform1f(u('uFlou'), e.flou); gl.uniform1f(u('uScrim'), e.voile); gl.uniform1f(u('uHalo'), e.halo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
    return { demander, dessiner, taille, mot, lancer, pret: visible, reduire() { if (echelle > .5) { echelle *= .82; taille(); return true; } return false; }, get w() { return W; }, get h() { return H; } };
  }
  window.JardinScene = { creer };
})();
