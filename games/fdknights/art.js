// 그림 · 움직임 · 이펙트 (sample/main.js 표본에서 옮김) — 규칙은 game.js
export const clock={t:0};let g=null;export const setCtx=x=>{g=x};
/* 버전 꼬리표(?v=)를 그림 · 표에도 붙여 예전 것과 섞이지 않게 */const V=new URL(import.meta.url).search;/* 못 받으면 두 번 더 */const load=(s,n=2)=>new Promise((r,j)=>{const i=new Image();i.onload=()=>{globalThis.LD?.();r(i)};i.onerror=e=>n?setTimeout(()=>load(s,n-1).then(r,j),700):j(e);i.src=s+V});
/* 되찾는 왕국은 새 캐릭터 그림(img/sd)을 쓰므로 예전 기사 그림은 받지 않음 */const NEW=/crown/.test(globalThis.location?.pathname||'');
const [D,hd,bn,hf,cb,lion,bull,bear,eagle,stag,turtle,fox,rabbit,rhino,cobra,owl,boar,crow,scorp,vult,phar]=await Promise.all([fetch('img/data.json'+V).then(r=>r.json()),...['hsd','bsd','hsdfb','cb','lion','bull','bear','eagle','stag','turtle','fox','rabbit','rhino','cobra','owl','boar','crow','scorp','vult','phar'].map((n,i)=>i>2&&i<15&&NEW?null:load(`img/${n}.webp`))]);
const white=i=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);return c};
const hdW=white(hd),hfW=white(hf);
// 몹 종류별 색: 같은 뼈대에 색만 곱함
const tint=(i,c,k=.62)=>{const e=document.createElement('canvas');e.width=i.width;e.height=i.height;const x=e.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='multiply';x.globalAlpha=k;x.fillStyle=c;x.fillRect(0,0,e.width,e.height);x.globalAlpha=1;x.globalCompositeOperation='destination-in';x.drawImage(i,0,0);return e};
export const SKIN={dog:[hd,hf],fast:[tint(hd,'#4db8ff'),tint(hf,'#4db8ff')],iron:[tint(hd,'#7c86a8',.85),tint(hf,'#7c86a8',.85)],boss:[tint(hd,'#ff5a3c'),tint(hf,'#ff5a3c')]};
/* 뼈다귀 개가 아닌 몹: 옆 4 · 앞 4 · 뒤 4 장 */
export const BE={boar:[boar,white(boar)],crow:[crow,white(crow)],scorp:[scorp,white(scorp)],vult:[vult,white(vult)],phar:[phar,white(phar)]};
/* 생김새: 보스는 지역마다 다름(m.look) */export const lk=m=>m.look||m.sk;
export const chk=window.__chk={atk:0,atkBad:0,walk:0,walkBad:0,views:{}};
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,out=t=>1-(1-t)**3,rnd=(a,b)=>a+Math.random()*(b-a);
/* 큰 그림은 미리 풀어 둠: 처음 그릴 때 멈칫하지 않게 */
const IM={cb,lion,bull,bear,eagle,stag,turtle,fox,rabbit,rhino,cobra,owl};if(window.createImageBitmap)await Promise.all(Object.keys(IM).map(async k=>{try{IM[k]=await createImageBitmap(IM[k])}catch(e){}}));/* 전직 · 영웅 그림은 쓸 때 불러옴(앞뒤 44장짜리 큰 그림이라 다 띄우면 폰 메모리를 많이 씀) */
export const FACES=['storm','kill','sun','king','quake','crush','bolt','siege','fort','thorn','life','judge','frost','rock','flame','snow','march','clock','dragon','phoenix','tortoise','kirin','steel','lava','venom','plague','moon','dawn'];export const face=await load('img/faces.webp');
/* 처음 그릴 때 끊기지 않게 미리 한 번 그려 둠 */
const wc=document.createElement('canvas').getContext('2d'),warm=i=>{wc.drawImage(i,0,0,4,4,0,0,4,4)};
const wait={},STAND={dragon:'lion',phoenix:'stag',tortoise:'bear',kirin:'lion'};
export const need=(...l)=>Promise.all(l.map(k=>IM[k]||!D[k]?0:wait[k]||=load(`img/${k}.webp`).then(i=>window.createImageBitmap?createImageBitmap(i).catch(()=>i):i).then(i=>{warm(i);IM[k]=i}).catch(()=>{}).finally(()=>{delete wait[k]})));
export const forget=()=>{for(const k of FACES)if(IM[k]){IM[k].close&&IM[k].close();delete IM[k]}};
export const skin=s=>s.job&&IM[s.job]?s.job:IM[s.sk]?s.sk:STAND[s.sk]||s.sk;
const TS=.345,HS=.205;                                     // 화면 크기 배율(그림 px → 전장 단위)
export const mk=(x,y,n,sk='cb')=>({x,y,n,sk,face:-1,fy:1,tn:1,ux:0,uy:0,cd:n*.5,at:-1,i:n*5,k:null,h1:0,h2:0});
export const KIT={lion:{lp:.24,at:.40,hold:.66,end:.92,cd:.8,hop:20,go:30,dmg:92,r:54},bull:{lp:.30,at:.52,hold:.86,end:1.14,cd:1,hop:34,go:26,dmg:74,r:80},bear:{lp:.18,at:.32,hold:.50,end:.70,cd:.5,hop:7,go:9,dmg:14,r:46},turtle:{lp:.14,at:.27,hold:.42,end:.60,cd:.6,hop:4,go:12,dmg:20,r:34},rhino:{lp:.22,at:.38,hold:.58,end:.84,cd:1.3,hop:8,go:20},dragon:{lp:.20,at:.36,hold:.56,end:.80,cd:.62,hop:22,go:36},kirin:{lp:.24,at:.40,hold:.62,end:.88,cd:.70,hop:18,go:30},tortoise:{lp:.22,at:.40,hold:.62,end:.86,cd:.6,hop:9,go:10}};
/* 제자리에서 쓰는 동작: [끝나는 때, 장] */
export const SEQ={cobra:{at:.42,end:.92,cd:.42,s:[[.14,16],[.26,17],[.42,18],[.54,19],[.70,20],[.92,21]]},eagle:{at:.40,end:.86,cd:.36,s:[[.12,16],[.24,17],[.40,18],[.52,19],[.66,20],[.86,21]]},stag:{at:.52,end:1.12,cd:1.6,s:[[.20,16],[.32,17],[.52,18],[.64,19],[.92,20],[1.12,21]]},fox:{at:.42,end:.94,cd:.75,s:[[.14,16],[.30,17],[.42,18],[.54,19],[.74,20],[.94,21]]},rabbit:{at:.46,end:1.06,cd:1.9,s:[[.16,16],[.30,17],[.46,18],[.58,19],[.88,20],[1.06,21]]},owl:{at:.44,end:1.0,cd:1.5,s:[[.16,16],[.30,17],[.44,18],[.56,19],[.80,20],[1.0,21]]},phoenix:{at:.52,end:1.12,cd:1.5,s:[[.18,16],[.32,17],[.52,18],[.66,19],[.92,20],[1.12,21]]}};
function poseStill(s,F){const q=SEQ[s.sk],a=s.at,f=q.s.find(e=>a<e[0])||q.s[5],bow=s.sk=='eagle'||s.sk=='cobra',p=clamp((a-q.at)/.16);if(a<q.at)return{f:F[f[1]],x:0,h:0,sx:1,sy:1-(bow?.02:.05)*Math.sin(clamp(a/q.at)*3.14)};return{f:F[f[1]],x:bow?-7*(1-out(p)):0,h:0,sx:1+.07*(1-p),sy:1-.08*(1-p)}}
export function sprite(img,f,x,y,s,face,sx=1,sy=1,rot=0){g.save();g.translate(x,y);g.rotate(rot);g.scale(s*face*sx,s*sy);g.drawImage(img,f[0],f[1],f[2],f[3],-f[4],-f[5],f[2],f[3]);g.restore()}
export function shadow(x,y,w){g.fillStyle='#1a26104d';g.beginPath();g.ellipse(x,y,w,w*.32,0,0,7);g.fill()}
// 칼자국: 끝이 가는 초승달, 빨간 빛 → 흰 심
export function crescent(x,y,r,a0,a1,w,p,flat,tilt,face,CR=['#ff2a1a','#ff7a35','#fffbe8']){const h=out(clamp(p*1.7)),t=out(clamp(p*1.7-.55)),A0=lerp(a0,a1,t),A1=lerp(a0,a1,h),al=1-clamp((p-.45)/.55);if(al<=0)return;g.save();g.translate(x,y);g.scale(face,1);g.rotate(tilt);g.scale(1,flat);
 for(const[k,c,o]of[[1.5,CR[0],.38],[1,CR[1],.6],[.55,CR[2],1]]){g.globalAlpha=al*o;g.fillStyle=c;g.beginPath();const n=22;for(let i=0;i<=n;i++){const u=i/n,a=lerp(A0,A1,u);g.lineTo(Math.cos(a)*(r+w*.18*k*Math.sin(u*Math.PI)),Math.sin(a)*(r+w*.18*k*Math.sin(u*Math.PI)))}for(let i=n;i>=0;i--){const u=i/n,a=lerp(A0,A1,u),q=r-w*k*Math.sin(Math.PI*u**1.6);g.lineTo(Math.cos(a)*q,Math.sin(a)*q)}g.fill()}g.restore();g.globalAlpha=1}
export function moveFx(fx,dt){for(const f of fx){f.t+=dt;if(f.t<0)continue;if(f.k=='bone'||f.k=='coin'||f.k=='rock'){f.vy+=520*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.r=(f.r||0)+(f.vr||0)*dt;if(f.y>f.g&&f.vy>0){f.y=f.g;f.vy*=-.38;f.vx*=.55;if(f.vr)f.vr*=.4}}if(f.k=='dust'){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=Math.exp(-dt*4)}}}
export const bits=[];export function spark(x,y,n,pow,c){if(bits.length>160)return;for(let i=0;i<n;i++){const a=rnd(0,6.3),v=rnd(.3,1)*pow;bits.push({t:0,l:rnd(.18,.4),x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.7,c,s:rnd(1.2,2.6)})}}
export function dust(fx,x,y,n,d){for(let i=0;i<n;i++)fx.push({k:'dust',t:0,l:rnd(.3,.55),x:x+rnd(-8,8),y:y+rnd(-2,3),vx:rnd(6,34)*d,vy:rnd(-14,-3),s:rnd(3,6)})}
// 뛰어드는 방향과 거리: 적 바로 앞까지
export const reach={max:1.9};export function aim(s,k){const dx=k.x-s.x,dy=k.y-s.y,d=Math.hypot(dx,dy)||1,q=clamp((d-30)/29,.35,reach.max)*(s.at<.31?1:1);s.ux=dx/d*q;s.uy=dy/d*q}
// 몹 바라보기: 좌우 · 앞뒤 네 방향. 경계에서 떨지 않게 여유를 둠. 바뀔 때 0.14초 동안 몸을 돌림
export function look(s,k){const dx=k.x-s.x,dy=(k.y-s.y)*1.15;let f=s.face,b=s.fy;if(dx*f<-9)f=-f;if(dy*b<-9)b=-b;if((f!=s.face||b!=s.fy)&&s.tn>=1){s.of=s.face;s.ob=s.fy;s.face=f;s.fy=b;s.tn=0}}
function poseBig(s,F){const c=KIT[s.sk],a=s.at,k=(p,q)=>clamp((a-p)/(q-p)),b=s.sk=='bull'||s.sk=='tortoise';
 if(a<c.lp){const p=out(k(0,c.lp*.6));return{f:F[16],x:-8*p,h:0,sx:1+.05*p,sy:1-.07*p}}
 if(a<c.at-.05){const p=k(c.lp,c.at-.05);return{f:F[17],x:lerp(-8,c.go*.8,p),h:Math.sin(p*2.2)*c.hop,sx:.97,sy:1.04,gh:p>.25?F[16]:0,gx:-6,ga:.25*(1-p)}}
 if(a<c.at+.03)return{f:F[18],x:c.go*.95,h:c.hop*.2,sx:1.05,sy:.97,gh:F[17],gx:c.go*.7,ga:.4};
 if(a<c.at+.16){const p=k(c.at+.03,c.at+.16);return{f:F[19],x:c.go,h:0,sx:1+.10*(1-p),sy:1-(b?.13:.09)*(1-p)}}
 if(a<c.hold)return{f:F[20],x:c.go,h:0,sx:1,sy:1};
 const p=out(k(c.hold,c.end));return{f:F[21],x:lerp(c.go,0,p),h:Math.sin(p*3.14)*9,sx:1,sy:1}}
// 몹 방향: 가는 쪽 각도로 옆(좌우) · 앞 · 뒤
export function turnMob(m,dx,dy,dt){let v=m.v3||'S';const a=Math.abs(dx),b=Math.abs(dy);if(v=='S'?b>a*1.35:b<a*.8)v='S';if(b>a*(v=='S'?1.35:.8))v=dy>0?'F':'B';else v='S';if(a>b*.5||!m.tf)m.tf=Math.sign(dx)||m.tf||1;const key=v=='S'?v+m.tf:v;if(m.key===undefined){m.key=key;m.v3=v;m.vt=1;m.face=m.tf}if(key!==m.key&&m.vt>=1){m.key=key;m.ok=m.v3;m.of=m.face;m.v3=v;m.face=m.tf;m.vt=0}m.vt=Math.min(1,m.vt+dt/.13);
 if(m.vt>=1){chk.walk++;chk.views[m.key]=(chk.views[m.key]||0)+1;const bad=m.v3=='F'?dy<0:m.v3=='B'?dy>0:dx*m.face<0;if(bad&&key!==m.key)chk.walkBad++}}
// 병사 자세: 웅크림 → 뛰어들며 베기 → 돌기 → 크게 베기 → 마무리 → 일어남
export function pose(s){const F=D[skin(s)].frames.slice(s.fy<0?22:0);if(s.dn>0)return{f:F[16],x:0,sx:1.04,sy:.86};if(s.at<0){const d=D[skin(s)];if(s.still&&d.idle)return{f:d.frames[44+(s.fy<0?d.idle:0)+Math.floor(s.i*8)%d.idle],x:0,sx:1,sy:1};return{f:F[Math.floor(s.i*15)%16],x:0,sx:1,sy:1}}if(SEQ[s.sk])return poseStill(s,F);if(KIT[s.sk])return poseBig(s,F);const a=s.at,k=(p,q)=>clamp((a-p)/(q-p));
 if(a<.17){const p=out(k(0,.12));return{f:F[16],x:-7*p,sx:1+.05*p,sy:1-.06*p}}
 if(a<.24){const p=out(k(.17,.24));return{f:F[17],x:lerp(-7,17,p),sx:1.12-.1*p,sy:.94+.06*p,gh:F[16],gx:-5,ga:.4*(1-p)}}
 if(a<.31){const p=k(.24,.31);return{f:F[18],x:lerp(17,21,p),sx:1.02,sy:1.02,gh:F[17],gx:14,ga:.35*(1-p)}}
 if(a<.42){const p=out(k(.31,.38));return{f:F[19],x:lerp(21,29,p),sx:1.08-.08*p,sy:.95+.05*p,gh:F[18],gx:19,ga:.35*(1-p)}}
 if(a<.56){const p=k(.42,.56);return{f:F[20],x:lerp(28,20,p),sx:1+.05*(1-p),sy:1-.06*(1-p)}}
 const p=out(k(.56,.70));return{f:F[21],x:lerp(18,0,p),sx:1-.02*Math.sin(p*3.1),sy:1+.03*Math.sin(p*3.1)}}
let AL=1;export const fade=v=>{AL=v};
export function man(s){const K=skin(s),I=IM[K],TQ=TS*(s.sc||1)/(D[K].z||1),p=pose(s),fc=-s.face,a=s.at>=0,ux=a?s.ux:0,uy=a?s.uy:0,X=s.x+p.x*ux,Y=s.y+p.x*uy,hop=p.h!==undefined?p.h:a?(s.at>.56?Math.sin(clamp((s.at-.56)/.14)*3.14)*9:s.at>.17&&s.at<.31?Math.sin((s.at-.17)/.14*3.14)*7:0):0;if(AL==1)shadow(X,Y+1,s.hero?34:s.sk=='bull'||s.sk=='bear'||s.sk=='rhino'||s.sk=='turtle'?28:24);if(p.gh){g.globalAlpha=p.ga*AL;sprite(I,p.gh,s.x+p.gx*ux,s.y+p.gx*uy,TQ,fc)}g.globalAlpha=AL;if(s.tn<1){const q=s.tn,c=Math.abs(Math.cos(q*Math.PI)),old=q<.5,F=D[K].frames;sprite(I,F[(( old?s.ob:s.fy)<0?22:0)+Math.floor(s.i*15)%16],X,Y-Math.sin(q*3.14)*5,TQ,-(old?s.of:s.face),.74+.26*c,1+.04*(1-c));return}sprite(I,p.f,X,Y-hop,TQ,fc,p.sx,p.sy)}
function hframe(m){if(m.tk&&m.lg>0)return D.hsd.frames[16+Math.floor((1-m.lg/.25)*6.9)];const h=m.hit*24;return h<7?D.hsd.frames[16+Math.floor(h)]:D.hsd.frames[Math.floor(m.t*20)%16]}
export function beast(m,al=1,rot=0){const lo=lk(m),fly=lo=='vult',[I,Wh]=BE[lo],z=m.sc,s=HS*z,old=m.vt<.5,v=old?m.ok:m.v3,fc=old?m.of:m.face,q=m.vt<1?.62+.38*Math.abs(Math.cos(m.vt*Math.PI)):1,c=m.hit<.24?Math.sin(m.hit/.24*3.14):0,bo=lo=='boar',ph=fly?m.t*7:m.t*(bo?9:lo=='phar'?4.6:6),f=D[lo][(v=='F'?4:v=='B'?8:0)+Math.floor(ph)%4],S=v=='S'||!v,lg=m.lg>0?Math.sin((1-m.lg/.25)*3.14):0,ff=S?-fc:1;
 const x=m.x+(S?fc:0)*lg*9,y=m.y-(fly?(m.st>0?8:24+Math.sin(ph*Math.PI/2)*4):0)-(m.st>0||fly?0:Math.abs(Math.sin(ph*Math.PI/2))*(bo?4:1.6))-c*2,w=rot+(S?fc:1)*((m.ch>0?-.16*Math.sin(m.ch/.5*3.14):0)+(m.rush>.6&&S?.05:0))-(S?fc:1)*.12*c;g.globalAlpha=al;sprite(I,f,x,y,s,ff,q*(1+.06*c),1-.06*c,w);if(m.fl>0){g.globalAlpha=.75*al;sprite(Wh,f,x,y,s,ff,q*(1+.06*c),1-.06*c,w)}g.globalAlpha=1}
/* 땅속을 가는 전갈: 솟은 모래 두둑과 꼬리 끝 */
function mound(m){const t=clock.t*9+m.x*.02,u=Math.min(1,(m.dig>.2?1:m.dig*5));g.save();g.translate(m.x,m.y);g.scale(u,u);const d=Math.sin(t)*2;for(let i=3;i--;){const q=i*13;g.fillStyle=['#e6b872','#d8a45c','#c48f4a'][i];g.strokeStyle='#5a3a1c';g.lineWidth=2.4;g.beginPath();const bx=m.v3=='S'?-m.face*q:0,by=m.v3=='F'?-q*.7:m.v3=='B'?q*.7:0,w=24-i*5,h=(15-i*3.4)+(i?0:d);g.moveTo(bx-w,by+3);g.quadraticCurveTo(bx-w*.5,by-h*1.5,bx,by-h);g.quadraticCurveTo(bx+w*.6,by-h*1.3,bx+w,by+3);g.closePath();g.fill();g.stroke()}g.fillStyle='#5c4a22';g.strokeStyle='#22142e';g.lineWidth=2.4;g.beginPath();g.moveTo(-6,-13);g.quadraticCurveTo(-4,-31+d,7,-33+d);g.quadraticCurveTo(6,-20,6,-12);g.closePath();g.fill();g.stroke();g.restore()}
export function mob(m){const z=m.sc||1,HZ=HS*z,sk=SKIN[m.sk||'dog'];if(!(m.dig>0))shadow(m.x,m.y,(m.v3=='S'?22:16)*z*(lk(m)=='vult'?.8:1));const old=m.vt<.5,v=old?m.ok:m.v3,fc=old?m.of:m.face,q=m.vt<1?.62+.38*Math.abs(Math.cos(m.vt*Math.PI)):1,c=m.hit<.24?Math.sin(m.hit/.24*3.14):0;
 if(BE[lk(m)]){if(m.dig>0){mound(m);return}if(m.rush>.35&&!(m.st>0)){const S=m.v3=='S',u=(m.rush-.35)/.65;for(let i=0;i<4;i++){const k=(clock.t*3+i*.25)%1;g.globalAlpha=u*(1-k)*.8;g.strokeStyle='#fff3d8';g.lineWidth=3;g.lineCap='round';g.beginPath();const o=(i-1.5)*11;if(S){const x=m.x-m.face*(26+k*30);g.moveTo(x,m.y-24+o);g.lineTo(x-m.face*16,m.y-24+o)}else{const d=m.v3=='F'?-1:1,y=m.y+d*(k*26)-(d<0?52:-4);g.moveTo(m.x+o*1.3,y);g.lineTo(m.x+o*1.3,y+d*14)}g.stroke()}g.globalAlpha=1}beast(m)}else{let I=sk[0],Wh=hdW,f,rot=0,yy=0,ff=fc;if(v=='S'||!v)f=hframe(m);else{I=sk[1];Wh=hfW;f=D.hsfb[(v=='B'?4:0)+Math.floor(m.t*9)%4];ff=1;rot=Math.sin(m.t*14.1)*.05+(c?.16*c:0);yy=-Math.abs(Math.sin(m.t*14.1))*1.6-c*4}
 sprite(I,f,m.x,m.y+yy,HZ,ff,q*(1+.06*c),1-.06*c,rot);if(m.fl>0){g.globalAlpha=.75;sprite(Wh,f,m.x,m.y+yy,HZ,ff,q*(1+.06*c),1-.06*c,rot);g.globalAlpha=1}}
 if(m.sl>0){g.globalAlpha=.75;g.strokeStyle='#8fe8ff';g.lineWidth=3;g.beginPath();g.ellipse(m.x,m.y,20*z,8*z,0,0,7);g.stroke();g.globalAlpha=1}
 if(m.ice>0){g.globalAlpha=.62;g.fillStyle='#9fe8ff';g.strokeStyle='#eafcff';g.lineWidth=2.5;g.beginPath();[[-20,2],[-26,-22],[-12,-50],[8,-56],[25,-30],[21,3]].forEach(([x,y])=>g.lineTo(m.x+x*z,m.y+y*z));g.closePath();g.fill();g.stroke();g.globalAlpha=.8;g.beginPath();g.moveTo(m.x-12*z,m.y-44*z);g.lineTo(m.x-15*z,m.y-16*z);g.stroke();g.globalAlpha=1}
 else if(m.st>0&&m.hit>.1)for(let i=0;i<3;i++){const a=clock.t*7+i*2.1;g.fillStyle='#22142e';g.beginPath();g.arc(m.x+Math.cos(a)*15,m.y-60*z+Math.sin(a)*5,4.2,0,7);g.fill();g.fillStyle='#ffe04a';g.beginPath();g.arc(m.x+Math.cos(a)*15,m.y-60*z+Math.sin(a)*5,2.8,0,7);g.fill()}
 if(m.hp<m.mx){const w=m.sk=='boss'?64:30,y=m.y-(lk(m)=='phar'?70:m.sk=='vult'?84:62)*z;g.fillStyle='#22142e';g.beginPath();g.roundRect(m.x-w/2-1.5,y-1.5,w+3,7,3.5);g.fill();g.fillStyle='#ff5a4a';g.beginPath();g.roundRect(m.x-w/2,y,Math.max(3,w*m.hp/m.mx),4,2);g.fill()}}
export function text(t,x,y,s,c,al='center',w=800,o=3.5){g.font=`${w} ${s}px P,sans-serif`;g.textAlign=al;g.textBaseline='middle';if(o){g.lineJoin='round';g.lineWidth=o;g.strokeStyle='#22142e';g.strokeText(t,x,y)}g.fillStyle=c;g.fillText(t,x,y)}
export function drawFx(f){const p=clamp(f.t/f.l);if(f.t<0)return;
 if(f.k=='arc')crescent(f.x,f.y,f.r,f.a0,f.a1,f.w,p,f.fl,f.ti,f.f,f.c);
 else if(f.k=='star'){g.save();g.translate(f.x,f.y);g.rotate(f.r);const s=f.s*(.55+.6*out(p));for(const[q,c]of[[1,'#ff6a2a'],[.72,'#ffe27a'],[.42,'#fff']]){g.globalAlpha=1-p*p;g.fillStyle=c;g.beginPath();for(let i=0;i<16;i++){const a=i*Math.PI/8,r=s*q*(i%2?.36*(1-p*.6):i%4?.7:1);g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.fill()}g.restore()}
 else if(f.k=='ring'){g.globalAlpha=(1-p)*.8;g.strokeStyle=f.c||'#ffe9b0';g.lineWidth=(f.w||5)*(1-p)+.5;const q=14+((f.R||48)-14)*out(p);g.beginPath();g.ellipse(f.x,f.y,q,q*.42,0,0,7);g.stroke()}
 else if(f.k=='crack'){g.globalAlpha=.8*(1-clamp((p-.55)/.45));const q=out(clamp(p*7));for(const[c,w,o]of[['#5a3a1c',4.5,0],['#ff9a2a',1.8*(1-p),0]]){g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';for(let i=0;i<7;i++){const a=f.a+i*.898,l=(30+(i*37%23))*q;g.beginPath();g.moveTo(f.x+Math.cos(a)*6,f.y+Math.sin(a)*2.6);g.lineTo(f.x+Math.cos(a+.22)*l*.5,f.y+Math.sin(a+.22)*l*.22);g.lineTo(f.x+Math.cos(a-.08)*l,f.y+Math.sin(a-.08)*l*.42);g.stroke()}}}
 else if(f.k=='boom'){const s=(f.R||34)*(.5+.7*out(p));f.c.forEach((c,j)=>{const q=[1,.72,.42][j];g.globalAlpha=1-p*p;g.fillStyle=c;g.beginPath();for(let i=0;i<22;i++){const a=i*Math.PI/11+f.x,r=s*q*(i%2?.5:1-(i%3)*.12);g.lineTo(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r*.8)}g.fill()})}
 else if(f.k=='rock'){g.globalAlpha=1-clamp((p-.7)/.3);g.save();g.translate(f.x,f.y);g.rotate(f.r);g.fillStyle='#4a3220';g.fillRect(-f.s-1.2,-f.s-1.2,f.s*2+2.4,f.s*1.7+2.4);g.fillStyle='#b98a55';g.fillRect(-f.s,-f.s,f.s*2,f.s*1.7);g.restore()}
 else if(f.k=='dust'){g.globalAlpha=(1-p)*.75;g.fillStyle='#e9cf94';g.beginPath();g.arc(f.x,f.y,f.s*(.6+p*.9),0,7);g.fill()}
 else if(f.k=='bone'){g.globalAlpha=1-clamp((p-.7)/.3);const r=f.b.r;g.save();g.translate(f.x,f.y);g.rotate(f.r);g.scale(f.s*Math.sign(f.f||1),f.s);g.drawImage(bn,...r,-r[2]/2,-r[3]/2,r[2],r[3]);g.restore()}
 else if(f.k=='coin'){g.globalAlpha=1-clamp((p-.8)/.2);const w=Math.abs(Math.cos(f.t*15))*4.6+.8;g.fillStyle='#22142e';g.beginPath();g.ellipse(f.x,f.y,w+1.5,6.3,0,0,7);g.fill();g.fillStyle='#ffc93a';g.beginPath();g.ellipse(f.x,f.y,w,4.8,0,0,7);g.fill();g.fillStyle='#fff2b0';g.beginPath();g.ellipse(f.x-w*.25,f.y-1.4,w*.35,1.6,0,0,7);g.fill()}
 g.globalAlpha=1}

export{D,IM,TS,HS};
