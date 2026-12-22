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
uniform sampler2D iA, dA, iB, dB, uTxt;
uniform vec2 uRes, uCam;
uniform vec3 uFA, uFB;            // ratio de l'image, point de cadrage
uniform float uT, uMix, uPA, uPB, uLit, uDim, uTW, uScrim;
uniform int uA, uB, uSteps;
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

vec3 scene(sampler2D I, sampler2D D, vec3 F, int id, vec2 s, float pr, float push, out float dep){
  float ar=uRes.x/uRes.y;
  vec2 sc=(ar>F.x?vec2(1.,F.x/ar):vec2(ar/F.x,1.))*.93;
  vec2 b=F.yz*(1.-sc)+s*sc, c=F.yz*(1.-sc)+.5*sc;
  vec2 m=uCam*vec2(.034,.02)*min(1.,sc.x*1.4)*(id==2?.6:1.);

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
  if(id==0) f=smoothstep(.36,.5,d)*smoothstep(.74,.6,q.y);
  if(id==4) f=smoothstep(.3,.2,q.x)*smoothstep(.95,.8,q.y);
  if(id==5) f=smoothstep(.5,.6,d)*smoothstep(.55,.42,q.x)*smoothstep(.75,.6,q.y);
  if(id==2) f=smoothstep(.3,.24,q.y)*.6;
  if(f>0.){
    float g=.35+1.1*ns(vec2(uT*.35-q.x*2.5,q.y*1.5));
    q+=f*g*.0030*vec2(sin(q.y*17.+q.x*9.+uT*1.6+ns(q*11.)*2.6), .75*cos(q.x*21.-q.y*6.+uT*1.25+ns(q*9.+9.)*2.6));
  }

  float lod=max(0.,log2(float(textureSize(I,0).x)*sc.x/uRes.x));
  float spec=0.;

  if(id==2){ // la piscine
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
  if(id==1){ // l'aquarium de la salle
    aq=smoothstep(.757,.764,q.x)*smoothstep(.335,.32,q.y)*smoothstep(.045,.075,q.y+(q.x-.757)*.13);
    q+=aq*vec2(sin(q.y*70.+uT*1.4),cos(q.x*60.+uT*1.1))*.0021;
  }

  vec3 col=textureLod(I,q,lod).rgb+spec;
  float L=lum(col);

  if(id==0||id==5){ // guirlandes et lampes
    vec3 bl=textureLod(I,q,lod+4.2).rgb, bl2=textureLod(I,q,lod+5.6).rgb;
    float hl=smoothstep(.6,.92,L);
    float tw=.55+.95*ns(q*vec2(190.,120.)+vec2(0.,uT*1.1));
    col*=mix(1.,tw,hl*(id==0?.75:.3));
    col+=(max(bl-.3,0.)*.55+max(bl2-.22,0.)*.5)*(.85+.15*sin(uT*.9+q.x*7.));
  }

  if(id==0){
    // projecteurs qui balaient la piste
    float yf=q.y*.8353, fl=smoothstep(0.,.012,yf-max(.872-.3083*q.x,.69+.55*(q.x-.6)));
    vec2 a1=vec2(.42+.2*sin(uT*.31),.86+.09*cos(uT*.43)), a2=vec2(.62+.2*cos(uT*.27),.9+.08*sin(uT*.37)), a3=vec2(.55+.25*sin(uT*.19+2.),.95+.05*sin(uT*.5));
    vec2 k=vec2(1.,2.1);
    vec3 sp=vec3(.05,.85,.75)*exp(-dot((q-a1)*k,(q-a1)*k)*42.)+vec3(.75,.2,1.)*exp(-dot((q-a2)*k,(q-a2)*k)*42.)+vec3(1.,.66,.16)*exp(-dot((q-a3)*k,(q-a3)*k)*55.);
    col+=fl*sp*(col*1.9+.04);

    // le nom, posé dans le jardin derrière les arbres
    vec2 bt=(proj(b,c,.4,push,m)-b)/sc; vec2 ts=s+bt;
    float a=texture(uTxt,ts).r, g=textureLod(uTxt,ts,4.).r, g2=textureLod(uTxt,ts,6.).r;
    float arbre=smoothstep(.4,.47,d), cache=arbre*smoothstep(.06,.24,lum(textureLod(I,q,lod).rgb));
    vec3 tc=vec3(1.,.95,.80);
    col+=arbre*col*(g*.9+g2*1.3)*tc*uLit;
    col=mix(col,tc*(.96+.04*sin(uT*2.)),a*(1.-cache)*uLit);
    col+=(1.-arbre*.65)*(g*.13+g2*.2)*vec3(1.,.8,.42)*uLit;

    col+=lucioles(s,d,14.,.0042)*vec3(1.,.86,.36);
  }
  if(id==1){ // premières lumières
    float ray=fbm(vec2(dot(s*vec2(ar,1.),vec2(.75,.55))*3.2,uT*.05));
    col*=mix(vec3(1.05,.86,.66),vec3(1.),smoothstep(.0,.8,pr));
    col+=vec3(1.,.78,.42)*smoothstep(.45,.85,ray)*.2*(1.-.5*pr);
    col+=aq*pow(1.-abs(2.*ns(q*vec2(34.,46.)+uT*.45)-1.),6.)*vec3(.55,.9,1.)*.13;
    col+=lucioles(s,d,12.,.0022)*vec3(1.,.95,.8)*.5;
  }
  if(id==3){ // la vapeur qui monte de la pizza
    vec2 w=vec2(s.x*ar*2.1,s.y*2.3+uT*.21); w.x+=.55*fbm(w*1.4-uT*.09);
    float va=smoothstep(.42,.86,fbm(w*1.55+vec2(uT*.03,0.)));
    vec2 e=(q-vec2(.5,.36))*vec2(1.,1.15);
    va*=smoothstep(.46,.1,length(e))*smoothstep(-.02,.22,s.y);
    col*=vec3(1.04,.97,.88);
    col+=pow(L,5.)*(ns(q*90.+uCam*5.+uT*.12)-.35)*.3*smoothstep(.45,.3,length(q-vec2(.5,.46)));
    col=1.-(1.-col)*(1.-va*.5*vec3(1.,.97,.92));
  }
  if(id==4){ // fin d'après-midi : ombres de feuilles et heure dorée
    float om=smoothstep(.42,.62,fbm(q*vec2(7.,5.)+vec2(.35*sin(uT*.4),.2*cos(uT*.33))));
    col*=1.-om*.2*smoothstep(.2,.6,q.y);
    col=mix(col,pow(col,vec3(1.15))*vec3(1.12,.74,.46),.18+.62*pr);
  }
  if(id==5){
    float vi=smoothstep(1.35,2.2,(col.b+.04)/(col.g+.04));
    col*=mix(1.,.86+.26*sin(uT*.6+q.x*4.),vi);
    float al=smoothstep(.0,.35,pr+uTW);
    col*=mix(.5,1.,al);
    col+=lucioles(s,d,9.,.004)*vec3(1.,.84,.4)*.8;
  }
  return col;
}

void main(){
  vec2 s=v; float dA_=0., dB_=0.;
  vec3 col=scene(iA,dA,uFA,uA,s,uPA,uPA*.16+uMix*uMix*1.15,dA_);
  if(uMix>.002){
    vec3 cb=scene(iB,dB,uFB,uB,s,uPB,-.045*(1.-uMix),dB_);
    float th=(1.-dA_)*.62+fbm(s*vec2(uRes.x/uRes.y,1.)*4.)*.38;
    float k=smoothstep(th,th+.3,uMix*1.32);
    col=mix(col,cb,k)+vec3(1.,.72,.3)*pow(4.*k*(1.-k),2.)*.16;
  }
  // assise du texte
  float bas=smoothstep(.25,1.,s.y), g=smoothstep(.75,.0,s.x);
  float voile=uRes.x>uRes.y*1.05 ? bas*(.35+.55*g)+.34*g*smoothstep(1.,.3,abs(s.y-.62)*2.) : bas*1.05;
  col*=1.-clamp(voile*uScrim,0.,.86);
  col*=1.-.42*smoothstep(.16,.0,s.y)*uScrim;
  col*=1.-.3*pow(length((s-.5)*vec2(1.1,1.)),2.4);
  col*=1.-uDim;
  col+=(h1(gl_FragCoord.xy+fract(uT)*61.)-.5)*.022;
  o=vec4(col,1.);
}`;

  function creer(cv, defs, opts) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const pg = gl.createProgram();
    gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pg) || 'link');
    gl.useProgram(pg);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; const u = n => (n in U ? U[n] : (U[n] = gl.getUniformLocation(pg, n)));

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

    const S = defs.map(() => ({ etat: 0 }));
    function demander(i) {
      if (!defs[i]) return Promise.resolve();
      if (S[i].etat) return S[i].p;
      S[i].etat = 1;
      S[i].p = Promise.all([charger(defs[i].photo), charger(defs[i].relief)]).then(([a, b]) => {
        S[i].ratio = a.naturalWidth / a.naturalHeight; S[i].img = tex(a, true); S[i].dep = tex(b, false); S[i].etat = 2;
      });
      return S[i].p;
    }

    let txt = tex(new ImageData(1, 1), false), W = 0, H = 0, echelle = opts.echelle || 1;
    function taille() {
      const r = cv.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, opts.dprMax) * echelle;
      const w = Math.max(2, Math.round(r.width * k)), h = Math.max(2, Math.round(r.height * k));
      if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; gl.viewport(0, 0, w, h); }
    }
    function titre(canvas) { gl.deleteTexture(txt); txt = tex(canvas, true); }

    const rip = new Float32Array(32);
    function dessiner(e) {
      let a = e.a, b = Math.min(e.a + 1, defs.length - 1), mix = e.mix;
      if (S[a].etat !== 2) return false;
      if (S[b].etat !== 2) mix = 0;
      const B = mix > 0.002 ? b : a;
      const bind = (n, t, name) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(name), n); };
      bind(0, S[a].img, 'iA'); bind(1, S[a].dep, 'dA'); bind(2, S[B].img, 'iB'); bind(3, S[B].dep, 'dB'); bind(4, txt, 'uTxt');
      const portrait = H > W, F = i => (portrait ? defs[i].portrait : defs[i].cadre);
      gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uCam'), e.cx, e.cy);
      gl.uniform3f(u('uFA'), S[a].ratio, F(a)[0], F(a)[1]); gl.uniform3f(u('uFB'), S[B].ratio, F(B)[0], F(B)[1]);
      gl.uniform1i(u('uA'), a); gl.uniform1i(u('uB'), B); gl.uniform1i(u('uSteps'), opts.pas);
      gl.uniform1f(u('uT'), e.t); gl.uniform1f(u('uMix'), mix); gl.uniform1f(u('uPA'), e.p); gl.uniform1f(u('uPB'), 0);
      gl.uniform1f(u('uLit'), e.lit); gl.uniform1f(u('uDim'), e.dim); gl.uniform1f(u('uTW'), mix > 0.002 ? mix * .35 : .35); gl.uniform1f(u('uScrim'), e.voile);
      rip.fill(0); e.ondes.slice(-8).forEach((r, i) => rip.set([r.x, r.y, e.t - r.t, r.f], i * 4));
      gl.uniform4fv(u('uRip[0]'), rip);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
    return { demander, dessiner, taille, titre, pret: i => S[i].etat === 2, reduire() { if (echelle > .5) { echelle *= .82; taille(); return true; } return false; }, get w() { return W; }, get h() { return H; } };
  }
  window.JardinScene = { creer };
})();
