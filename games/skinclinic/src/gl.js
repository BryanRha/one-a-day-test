/* 피부 화면: 그림 한 장 + 칸 자료(216×384) 하나를 셰이더 한 번으로 그림
   칸 자료 네 값 — a 두께(색소 · 숯 · 팩) / f 하얀 변화 · 마름 / r 붉은기 / g 맑기(0 칙칙 · 0.5 그대로 · 1 맑음) */
export const WW = 864, WH = 1536, C = 4, MW = WW / C, MH = WH / C;

const VS = 'attribute vec2 q;varying vec2 v;void main(){v=q*.5+.5;v.y=1.-v.y;gl_Position=vec4(q,0.,1.);}';
const FS = `
precision highp float;
varying vec2 v;
uniform sampler2D I,M,M0,SG;
uniform vec3 tint,col;
uniform float sag,kind,wrap;
uniform vec2 res,off;
uniform float sc,mode,t,dry,split,tens,fly,flap;
uniform vec4 poke;
uniform vec3 fold;
const vec2 W=vec2(864.,1536.);
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.13+7.)*.3+ns(p*4.7+3.)*.15;}
vec4 mk(vec2 p){return texture2D(M,p/W);}
vec3 skin(vec2 p,vec4 m){
  vec3 c=texture2D(I,p/W).rgb*tint;
  float l=dot(c,vec3(.3,.59,.11)),n=fb(p*.03);
  float dull=clamp(1.-m.a*2.,0.,1.),glow=clamp(m.a*2.-1.,0.,1.);
  vec3 d=mix(vec3(l),c,.72)*vec3(.88,.84,.74)-(n-.42)*.16;
  float pore=smoothstep(.72,.95,ns(p*.21)*.6+ns(p*.4+9.)*.5);
  d-=pore*vec3(.13,.13,.11);
  c=mix(c,d,dull);
  c=mix(c,c*vec3(1.05,1.075,1.10)+.02,glow*.8);
  float hi=smoothstep(.62,.92,l)*glow;
  c+=hi*vec3(.10,.11,.12)*(.75+.25*ns(p*.12));
  c=mix(c,c*vec3(1.05,.70,.66)+vec3(.03,0.,0.),m.b*(.65+.5*n));
  return c;
}
/* 바른 것의 높이에서 빛 방향을 얻음 */
vec3 nrm(vec2 p,float k){
  float e=4.;
  float x=mk(p+vec2(e,0)).r-mk(p-vec2(e,0)).r,y=mk(p+vec2(0,e)).r-mk(p-vec2(0,e)).r;
  return normalize(vec3(-x*k,-y*k,1.));
}
/* 거품 · 마취크림 · 재생크림 */
vec3 creamCol(vec2 p){
  vec3 n=nrm(p,kind<.5?1.2:2.0);
  float bb=0.;
  if(kind<.5){vec2 q=p*.034+fb(p*.01)*1.5;vec2 i=floor(q),f=fract(q);float d=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(h1(i+g),h1(i+g+31.));vec2 w=g+o-f;d=min(d,dot(w,w));}bb=sqrt(d);n.xy+=(vec2(ns(p*.035),ns(p*.035+20.))-.5)*.55;}
  else n.xy+=(vec2(ns(p*vec2(.03,.11)),ns(p*vec2(.03,.11)+20.))-.5)*.55;
  n=normalize(n);
  vec3 L=normalize(vec3(-.55,-.65,.75));
  float d=dot(n,L)*.5+.5,sp=pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),40.);
  vec3 c=col*(.60+.48*d)+sp*.30;
  if(kind<.5){float rim=smoothstep(.34,.46,bb)*(1.-smoothstep(.46,.60,bb));c=c*.94+.05;c-=smoothstep(.55,.85,bb)*vec3(.085,.055,.02);c+=rim*.05;c+=smoothstep(.12,.05,bb)*.05;c-=(ns(p*.30)-.5)*.045;}
  if(wrap>0.){float w=ns(vec2(p.x*.012+fb(p*.01)*3.,p.y*.05));float s=smoothstep(.70,.74,w)*(1.-smoothstep(.76,.86,w));c=mix(c,c*vec3(.93,.97,1.02),wrap*.7)+s*wrap*.38;}
  return c;
}
/* 색소 · 점: 시술 전 과정 내내 피부에 남아 있음 */
vec3 pig(vec3 c,vec2 p,float a,float dk){a+=(ns(p*.09)-.5)*.25*(1.-dk);float k=smoothstep(.22,.72,a);return c*mix(vec3(1.),mix(vec3(.70,.50,.36)+.20*(fb(p*.07)-.4),vec3(.34,.21,.17),dk),k*.92);}
vec3 packCol(vec2 p,float back){
  vec3 n=nrm(p,1.9);
  n.xy+=(vec2(ns(p*.05),ns(p*.05+20.))-.5)*mix(.22,.10,dry);
  n=normalize(n);
  vec3 L=normalize(vec3(-.55,-.65,.75));
  float d=dot(n,L)*.5+.5,sp=pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),mix(70.,18.,dry));
  vec3 c=mix(vec3(.62,.83,.93),vec3(.70,.87,.93),dry)*(.55+.6*d);
  c+=sp*mix(.75,.16,dry);
  c-=(ns(p*.5)-.5)*.035;
  if(back>.5){c=vec3(.86,.955,.985)*(.90+.12*fb(p*.03));c-=smoothstep(.78,.95,ns(p*.23))*.07;}
  return c;
}
void main(){
  vec2 p=(v*res-off)/sc;
  vec2 dq=p-poke.xy;float dl=length(dq);
  p+=dq/max(dl,1.)*poke.w*exp(-dl*dl/(poke.z*poke.z));
  vec2 n=fold.xy;float s=dot(p,n)-fold.z;
  vec2 sp=p;
  if(mode>3.5)sp=p-n*tens*exp(-s*s/(120.*120.));
  if(p.x<0.||p.y<0.||p.x>W.x||p.y>W.y){vec3 e=texture2D(I,clamp(p/W,0.,1.)).rgb;gl_FragColor=vec4(e,1.);return;}
  vec4 g=texture2D(SG,p/W);
  if(p.x<split){
    vec4 m=texture2D(M0,p/W);vec3 c=skin(p-vec2(0.,g.g*sag),m);
    if(mode<.5||mode>1.5)c=pig(c,p,g.b,g.a);
    if(mode>.5&&mode<1.5){float a=m.r+(ns(p*.09)-.5)*.35;float k=smoothstep(.22,.72,a);c*=mix(vec3(1.),vec3(.70,.50,.36)+.20*(fb(p*.07)-.4)+.10*ns(p*.22),k*.92);}
    gl_FragColor=vec4(c,1.);return;
  }
  vec4 m=mk(sp);vec3 c=skin(sp-vec2(0.,g.r*sag),m);
  if(mode<.5||mode>1.5)c=pig(c,sp,g.b,g.a);
  if(mode<.5){
  }else if(mode<1.5){
    float a=m.r+(ns(sp*.09)-.5)*.35,k=smoothstep(.22,.72,a);
    c*=mix(vec3(1.),vec3(.70,.50,.36)+.20*(fb(sp*.07)-.4)+.10*ns(sp*.22),k*.92*(1.-m.g));
    float fr=smoothstep(.25,.75,m.g+(ns(sp*.13)-.5)*.5)*smoothstep(.18,.42,a);
    vec3 w=vec3(.98,.94,.89)-(ns(sp*.35)-.5)*.10;
    c=mix(c,w,fr*.9);
  }else if(mode<2.5){
    vec2 wq=sp+(vec2(fb(sp*.012),fb(sp*.012+40.))-.5)*70.;float st=ns(vec2(wq.x*.022,wq.y*.17))*.7+ns(vec2(wq.x*.05,wq.y*.42))*.3,h=m.r+(ns(sp*.16)-.5)*.30;
    float al=smoothstep(.16,.36,h);
    vec3 nn=nrm(sp,1.3);nn.xy+=(st-.5)*.62*(1.-m.g*.6);nn=normalize(nn);
    vec3 L=normalize(vec3(-.55,-.65,.75));
    float d=dot(nn,L)*.5+.5,spc=pow(max(0.,dot(nn,normalize(L+vec3(0,0,1)))),36.);
    vec3 k=mix(vec3(.115,.115,.15),vec3(.215,.21,.235),m.g)*(.45+.85*d);
    k+=spc*vec3(.34,.36,.42)*(1.-m.g);
    k+=(ns(sp*.45)-.5)*.07*m.g-smoothstep(.80,.86,1.-abs(fb(sp*.035)-.5)*3.)*.05*m.g;
    c=mix(c,k,al*.97);
  }else if(mode>4.5){
    float al=smoothstep(.10,.26,m.r+(ns(sp*.12)-.5)*.12*step(.02,m.r)),sh=smoothstep(.06,.30,mk(sp-vec2(4.,6.)).r);
    c*=1.-.22*sh*(1.-al);
    c=mix(c,creamCol(sp),al*(kind>1.5?.72:.96));
  }else{
    float on=mode>3.5?smoothstep(-2.,2.,s):1.;
    float al=smoothstep(.16,.30,m.r)*on;
    float sh=smoothstep(.10,.30,mk(sp-vec2(5.,7.)).r)*on;
    c*=1.-.28*sh*(1.-al);
    c=mix(c,packCol(sp,0.),al);
    if(mode>3.5){
      float ln=smoothstep(-26.,0.,s)*(1.-smoothstep(0.,3.,s));
      c+=ln*.10*vec3(.8,.95,1.)*smoothstep(.1,.4,mk(sp+n*10.).r);
      /* 말려 올라간 뒷면 */
      float s2=s-fly,k=flap;
      vec2 mp=p-n*(s2+s2/k);
      vec2 mq=p-vec2(10.,16.)-n*((s2-14.)+(s2-14.)/k);
      float in2=step(0.,mp.x)*step(0.,mp.y)*step(mp.x,W.x)*step(mp.y,W.y);
      float bs=(s2>0.&&in2>0.)?smoothstep(.16,.30,mk(mp).r):0.;
      float in3=step(0.,mq.x)*step(0.,mq.y)*step(mq.x,W.x)*step(mq.y,W.y);
      float sh2=(s2>-10.&&in3>0.)?smoothstep(.05,.5,mk(mq).r):0.;
      c*=1.-.38*sh2*(1.-bs);
      vec3 b=packCol(mp,1.);
      float roll=exp(-s2/26.);
      b*=1.-.30*roll;b+=.22*exp(-pow((s2-30.)/16.,2.));
      float edge=smoothstep(.16,.5,mk(mp).r);b*=.86+.14*edge;
      c=mix(c,b,bs);
    }
  }
  gl_FragColor=vec4(c,1.);
}`;

export function makeGL(cv) {
  const g = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g) return null;
  const sh = (ty, src) => { const s = g.createShader(ty); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
  const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(pr); g.useProgram(pr);
  const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'q'); g.vertexAttribPointer(g.getAttribLocation(pr, 'q'), 2, g.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['I', 'M', 'M0', 'SG', 'tint', 'col', 'sag', 'kind', 'wrap', 'res', 'off', 'sc', 'mode', 't', 'dry', 'split', 'tens', 'fly', 'flap', 'poke', 'fold']) U[n] = g.getUniformLocation(pr, n);
  const tex = (u) => { const x = g.createTexture(); g.activeTexture(g.TEXTURE0 + u); g.bindTexture(g.TEXTURE_2D, x); for (const [k, w] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, w); return x; };
  tex(0); tex(1); tex(2); tex(3); g.uniform1i(U.SG, 3); g.uniform1i(U.I, 0); g.uniform1i(U.M, 1); g.uniform1i(U.M0, 2);
  return {
    img(im) { g.activeTexture(g.TEXTURE0); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); },
    mask(px, u = 1) { g.activeTexture(g.TEXTURE0 + u); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, MW, MH, 0, g.RGBA, g.UNSIGNED_BYTE, px); },
    draw(o) {
      g.viewport(0, 0, cv.width, cv.height);
      g.uniform2f(U.res, o.w, o.h); g.uniform2f(U.off, o.ox, o.oy); g.uniform1f(U.sc, o.sc);
      g.uniform1f(U.mode, o.mode); g.uniform1f(U.dry, o.dry); g.uniform1f(U.split, o.split); g.uniform1f(U.tens, o.tens); g.uniform1f(U.fly, o.fly); g.uniform1f(U.flap, o.flap);
      g.uniform3f(U.tint, ...o.tint); g.uniform3f(U.col, ...o.col); g.uniform1f(U.sag, o.sag); g.uniform1f(U.kind, o.kind); g.uniform1f(U.wrap, o.wrap);
      g.uniform4f(U.poke, ...o.poke); g.uniform3f(U.fold, ...o.fold); g.drawArrays(g.TRIANGLES, 0, 3);
    },
  };
}
