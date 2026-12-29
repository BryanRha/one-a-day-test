// 되찾는 왕국 · 싸움 화면 그리기: 원근 있는 길(한 번 그려 둠) 위에 적 · 수레 · 부대를 깊이 순서로
import * as A from './art.js?v=bd8f2a4169';import{lane,slot,hslot,half,MOB}from'./crown_sim.js?v=bd8f2a4169';
const{clamp,lerp,rnd,D,man,mob,text,clock,shadow}=A,PI=Math.PI;
export const load=s=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=j;i.src=s+new URL(import.meta.url).search});
export const im={};const L1=['cage','crate','bell','cot0','cot1','mill0','mill1','forge0','forge1','f0','f1','f2','f3','g0','g1','g2','g3'],L2=['wall1','wall2','ruin','camp','barr','k1','k2','k3'],L3=['meadow_g','meadow_p','meadow_r','lava_g','lava_p','lava_r','snow_r'];
export let PJ=null;
export async function ready(){await Promise.all([...L1.map(async n=>{im[n]=await load(`img/crown/${n}.webp`)}),...L2.map(async n=>{im[n]=await load(`img/realm/${n}.webp`)}),...L3.map(async n=>{im[n]=await load(`img/map/${n}.webp`)}),fetch('img/map/pieces.json').then(r=>r.json()).then(d=>{PJ=d}),document.fonts.load('800 20px P')])}
const mkc=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const seed=n=>()=>{n=n*16807%2147483647;return(n&65535)/65536};

/* ── 원근: V = {w,h,U(크기 단위),cx,vy,wy,rw} ── */
export const K=1.25;let V=null;
export function view(w,h){const U=Math.min(w/390,h/760,1.7),wy=h*.635;V={w,h,U,cx:w/2,wy,vy:-h*.25,rw:Math.min(w*.445,205*U),dpr:0};return V}
export const sc=z=>z>=0?1/(1+K*z):1;
export const px=(u,z)=>V.cx+u*V.rw*sc(z),py=z=>V.vy+(V.wy-V.vy)*sc(z);
export const inv=(x)=>(x-V.cx)/V.rw;

/* ── 땅 한 장: 위에서 본 그림을 줄마다 눕혀 원근을 만듦 ── */
const TH={bridge:{g:'meadow_g',r:'lava_r',water:1,sky:['#5b87a8','#a8c4c4'],p:'meadow_p',tint:'#23405a30'},forest:{g:'meadow_g',r:'meadow_r',sky:['#3d6a52','#9fbf7c'],p:'meadow_p',dense:1,tint:'#0d3a2a38'},camp:{g:'meadow_r',r:'lava_r',sky:['#7a4a3a','#d99a62'],p:'lava_p',tint:'#5a1f1428'},keep:{g:'lava_g',r:'snow_r',sky:['#2a1c3c','#7a3a4a'],p:'lava_p',tint:'#2a0f3a30'}};
export function ground(id,L,dpr){const t=TH[id],R=seed(id.length*977+13),W=1800,RW=225,H=1500,Z=1.62,[T,x]=mkc(W,H),C=W/2,rd=RW;
 const pat=(i,s,x0,x1)=>{const p=x.createPattern(im[i],'repeat');p.setTransform(new DOMMatrix().scale(s));x.fillStyle=p;x.fillRect(x0,0,x1-x0,H)};
 pat(t.g,.62,0,W);
 if(t.water){for(const[a,b]of[[0,C-rd*1.16],[C+rd*1.16,W]]){const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#3f7f96');g.addColorStop(1,'#1f5270');x.fillStyle=g;x.fillRect(a,0,b-a,H);for(let i=0;i<420;i++){x.fillStyle=R()<.5?'#7fc4cf55':'#143a5555';x.fillRect(a+R()*(b-a),R()*H,14+R()*50,3)}}}
 x.fillStyle='#2a1c1c66';x.fillRect(C-rd*1.12,0,rd*2.24,H);pat(t.r,.5,C-rd*1.06,C+rd*1.06);
 if(t.water)for(let y=0;y<H;y+=24){x.fillStyle=R()<.5?'#6a4527':'#7a5230';x.fillRect(C-rd*1.08,y,rd*2.16,21);x.fillStyle='#8f6a40';x.fillRect(C-rd*1.08,y,rd*2.16,4);x.fillStyle='#2c1a14';x.fillRect(C-rd*1.08,y+21,rd*2.16,3);for(const q of[-1,-.02,.98]){x.fillStyle='#2c1a14';x.fillRect(C+q*rd,y+9,4,4)}if(R()<.1){x.fillStyle='#173f58';x.fillRect(C+(R()*2-1)*rd*.9,y,18+R()*26,21)}}
 else{for(let i=0;i<150;i++){x.fillStyle=R()<.5?'#00000022':'#ffffff14';x.beginPath();x.ellipse(C+(R()*2-1)*rd,R()*H,8+R()*26,5+R()*12,0,0,7);x.fill()}/* 바퀴 자국 */for(let i=0;i<L;i++)for(const o of[-.1,.1]){x.fillStyle='#3a261a30';x.fillRect(C+(lane(L,i)+o)*rd-5,0,10,H)}}
 /* 길 사이 통나무 */for(let i=1;i<L;i++){const X=C+(-1+2*i/L)*rd;for(let y=0;y<H;y+=46){x.fillStyle='#1c1326';x.fillRect(X-7,y,14,42);x.fillStyle=t.r=='snow_r'?'#6d6a7c':'#7a5431';x.fillRect(X-5,y+2,10,38);x.fillStyle=t.r=='snow_r'?'#8f8ca0':'#a5763f';x.fillRect(X-5,y+2,3,38)}}
 for(const q of[-1.09,1.09]){const X=C+q*rd;for(let y=0;y<H;y+=30){x.fillStyle='#1c1326';x.fillRect(X-9,y,18,28);x.fillStyle=t.water?'#8a6038':'#77737f';x.fillRect(X-7,y+2,14,24);x.fillStyle='#ffffff30';x.fillRect(X-7,y+2,14,4)}}
 const dw=Math.round(V.w*dpr),dh=Math.round(V.h*dpr),[B,b]=mkc(dw,dh);b.imageSmoothingEnabled=true;
 const top=py(1.55);for(let y=0;y<dh;y++){const Y=y/dpr;let s,z;if(Y<=V.wy){s=(Y-V.vy)/(V.wy-V.vy);z=(1/s-1)/K}else{s=1;z=-(Y-V.wy)/(V.rw*4.4)}if(z>1.6)continue;const kx=RW/(V.rw*s),sy=(1-(z+.0)/Z)*H,q=Math.max(1,Y<=V.wy?H/Z/(K*s*s*(V.wy-V.vy))/dpr*1:1);let yy=((sy%H)+H)%H;b.drawImage(T,C-V.cx*kx,Math.min(yy,H-q),V.w*kx,q,0,y,dw,1)}
 b.setTransform(dpr,0,0,dpr,0,0);
 /* 하늘과 먼 산 */const hz=py(1.5);let g=b.createLinearGradient(0,0,0,hz+40);g.addColorStop(0,t.sky[0]);g.addColorStop(.75,t.sky[1]);g.addColorStop(1,t.sky[1]+'00');b.fillStyle=g;b.fillRect(0,0,V.w,hz+40);
 for(const[o,c]of[[.42,'22'],[.2,'44']]){b.fillStyle='#1c1326'+c;b.beginPath();b.moveTo(0,hz+6);for(let i=0;i<=12;i++)b.lineTo(V.w*i/12,hz-V.h*o*.18*(.4+R()*.9)*(i%2?1:.45));b.lineTo(V.w,hz+6);b.fill()}
 /* 길가 나무 · 바위 */const P=PJ[t.p],pr=[];const n=t.dense?86:t.water?26:46;for(let i=0;i<n;i++){const z=Math.pow(R(),.8)*1.42+.02,side=R()<.5?-1:1,u=side*(1.24+R()*(t.dense?1.5:2.4)*(1+z));if(t.water&&R()<.72)continue;const k=t.dense?(R()<.8?Math.floor(R()*3):Math.floor(R()*5)):t.p=='lava_p'?Math.floor(R()*6):3+Math.floor(R()*3);pr.push([z,u,k,.75+R()*.5])}
 pr.sort((a,c)=>c[0]-a[0]);for(const[z,u,k,q]of pr){const r=P[k],s=sc(z)*V.U*.44*q,X=px(u,z),Y=py(z);if(X<-90||X>V.w+90)continue;b.fillStyle='#10081833';b.beginPath();b.ellipse(X,Y,r[2]*s*.42,r[2]*s*.13,0,0,7);b.fill();b.drawImage(im[t.p],...r,X-r[2]*s/2,Y-r[3]*s*.95,r[2]*s,r[3]*s)}
 /* 멀수록 뿌옇게, 아래는 어둡게 */g=b.createLinearGradient(0,hz-10,0,V.wy*.72);g.addColorStop(0,t.sky[1]+'d8');g.addColorStop(1,t.sky[1]+'00');b.fillStyle=g;b.fillRect(0,hz-10,V.w,V.wy*.72);
 b.fillStyle=t.tint;b.fillRect(0,0,V.w,V.h);g=b.createLinearGradient(0,V.wy+60*V.U,0,V.h);g.addColorStop(0,'#150d2000');g.addColorStop(1,'#150d20c0');b.fillStyle=g;b.fillRect(0,V.wy,V.w,V.h-V.wy);
 return B}

/* ── 부대: 화면에 보이는 병사는 자리로 부드럽게 달려감 ── */
export class Troop{constructor(){this.h=[];this.m=[];this.gone=[]}
 sync(S,dt,g){const U=V.U,hx=i=>px(S.x+hslot(S,i),0),hyy=V.wy+58*U;
  S.hero.forEach((h,i)=>{let a=this.h[i];if(!a){a=this.h[i]=Object.assign(A.mk(hx(i),V.h+80,i,h.k),{fy:-1,face:-1,uy:-.5,ux:0,hero:0,sc:1})}a.x=hx(i);a.y+=(hyy+(i%2)*5*U-a.y)*Math.min(1,dt*7);this.anim(a,dt,h.k)});
  while(this.m.length<S.men){const q=this.from&&this.from.length?this.from.shift():{x:px(S.x,0)+rnd(-30,30),y:V.h+60};this.m.push(Object.assign(A.mk(q.x,q.y,this.m.length,'cb'),{fy:-1,face:-1,uy:-.4,ux:0,sc:.66,run:q.run?1:0,fz:q.s||1}))}
  while(this.m.length>S.men){const a=this.m.pop();this.gone.push(Object.assign(a,{gt:0}))}
  for(let i=0;i<this.m.length;i++){const a=this.m[i],p=slot(S,i),tx=px(S.x+p.u,0)+Math.sin(i*12.9)*4*U,ty=V.wy+(94+p.r*27+Math.sin(i*7.7)*5)*U,k=a.run?1-Math.exp(-dt*5):1-Math.exp(-dt*(15-p.r*1.6));a.x+=(tx-a.x)*k;a.y+=(ty-a.y)*(1-Math.exp(-dt*(a.run?4.2:9)));if(a.run&&Math.hypot(tx-a.x,ty-a.y)<14*U)a.run=0;this.anim(a,dt,'cb')}
  for(const a of this.gone)a.gt+=dt;this.gone=this.gone.filter(a=>a.gt<.5)}
 anim(a,dt,k){a.i+=dt;if(a.at>=0){a.at+=dt*1.25;const e=A.SEQ[k]?.end||A.KIT[k]?.end||.7;if(a.at>=e)a.at=-1}}
 atk(e){const a=e.hero!==undefined?this.h[e.hero]:this.m[e.man];if(a&&a.at<0&&!a.run)a.at=.05}
 draw(g,joy){const U=V.U,q=[...this.m,...this.h].sort((a,b)=>a.y-b.y);for(const a of q){g.save();g.translate(a.x,a.y-(joy?Math.abs(Math.sin(clock.t*7+a.x*.05))*16*U:0));const s=U*(a.sc==.66?.80:1.0);g.scale(s,s);const X=a.x,Y=a.y;a.x=0;a.y=0;man(a);a.x=X;a.y=Y;g.restore()}
  for(const a of this.gone){g.save();g.globalAlpha=1-a.gt*2;g.translate(a.x,a.y-a.gt*60*U);g.scale(U*.8,U*.8);const X=a.x,Y=a.y;a.x=0;a.y=0;A.fade(1-a.gt*2);man(a);A.fade(1);a.x=X;a.y=Y;g.restore()}}}

/* ── 수레 · 철창 · 종 ── */
const ICON={rate:'연사',fire:'불화살',pierce:'관통'};
export function icon(g,k,x,y,r){g.save();g.translate(x,y);g.scale(r/20,r/20);g.lineJoin='round';g.lineCap='round';g.fillStyle='#1c1326';g.beginPath();g.arc(0,0,21,0,7);g.fill();g.fillStyle={rate:'#2f74d0',fire:'#d4472a',pierce:'#7a4fc0'}[k];g.beginPath();g.arc(0,0,18,0,7);g.fill();g.fillStyle='#ffffff30';g.beginPath();g.ellipse(-3,-8,11,6,-.4,0,7);g.fill();
 const ar=(o,c='#fff')=>{g.strokeStyle='#1c1326';g.lineWidth=7;g.beginPath();g.moveTo(o,11);g.lineTo(o,-9);g.stroke();g.strokeStyle=c;g.lineWidth=3.4;g.stroke();g.fillStyle=c;g.strokeStyle='#1c1326';g.lineWidth=2;g.beginPath();g.moveTo(o,-15);g.lineTo(o+6,-5);g.lineTo(o-6,-5);g.closePath();g.stroke();g.fill()};
 if(k=='rate'){ar(-7,'#cfe6ff');ar(7,'#cfe6ff');ar(0)}else if(k=='pierce'){ar(0);g.strokeStyle='#ffd76a';g.lineWidth=3;g.beginPath();g.moveTo(-11,3);g.lineTo(11,-3);g.stroke()}else{g.fillStyle='#ffb02e';g.strokeStyle='#1c1326';g.lineWidth=2.4;g.beginPath();g.moveTo(0,-15);g.quadraticCurveTo(13,-3,9,7);g.quadraticCurveTo(5,14,0,13);g.quadraticCurveTo(-11,13,-9,2);g.quadraticCurveTo(-5,3,-4,-3);g.quadraticCurveTo(-3,-10,0,-15);g.stroke();g.fill();g.fillStyle='#fff0a0';g.beginPath();g.ellipse(0,7,4,6,0,0,7);g.fill()}g.restore()}
const cap=[];
export function prize(g,p,S){const s=sc(p.z)*V.U,x=px(p.u,p.z),y=py(p.z),al=clamp((1.28-p.z)/.1),b=p.hit<.16?1-p.hit/.16:0,wz=s*(p.k=='cage'?.50:.44),I=im[p.k];if(al<=0)return;g.save();g.globalAlpha=al;g.translate(x,y+Math.sin(p.t*11)*.8*s);
 g.fillStyle='#1a102050';g.beginPath();g.ellipse(0,0,46*s,13*s,0,0,7);g.fill();const w=I.width*wz,h=I.height*wz;g.save();g.translate(rnd(-2,2)*b*s,0);g.scale(1+.09*b,1-.07*b);
 if(p.k=='bell'){g.rotate(Math.sin(p.t*24)*.07*(b>0?1:.12))}
 if(p.k=='cage'){/* 안에 갇힌 병사 */const n=Math.min(3,p.n);for(let i=0;i<n;i++){const a=cap[i]||(cap[i]=Object.assign(A.mk(0,0,i*2,'cb'),{sc:.62}));a.i+=.004;a.fy=1;a.face=i%2?1:-1;g.save();g.translate((i-(n-1)/2)*19*s,-16*s-Math.abs(Math.sin(p.t*6+i*1.7))*5*s);g.scale(s*.72,s*.72);a.x=a.y=0;man(a);g.restore()}g.globalAlpha=al*.93}
 g.drawImage(I,-w/2,-h*.93,w,h);if(b>.4){g.globalCompositeOperation='lighter';g.globalAlpha=al*b*.45;g.drawImage(I,-w/2,-h*.93,w,h);g.globalCompositeOperation='source-over'}g.restore();g.globalAlpha=al;
 const fs=Math.max(13,30*s);if(p.k=='bell'){text('+'+p.n,0,-h-fs*.35,fs*1.35*(1+.25*b),'#ffe27a','center',800,fs*.24)}
 else{if(p.k=='cage')text('+'+p.n,0,Math.max(-h-fs*.25,72*V.U-y),fs*1.1,'#8fdcff','center',800,fs*.22);else icon(g,p.n,0,-h-fs*.45,fs*.72);text(Math.ceil(p.hp),0,-h*.28,fs*1.08*(1+.18*b),b>.3?'#ffd0b8':'#fff','center',800,fs*.24)}g.restore()}

/* ── 적 ── */
export function foe(g,m,S){const s=sc(m.z)*V.U*1.12,x=px(m.u,m.z),y=py(m.z),al=clamp((1.32-m.z)/.1);if(al<=0)return;m.v3='F';m.vt=1;m.face=m.tf||1;m.lg=Math.max(0,(m.lg||0)-1/60);const sk=m.sk;m.sk=m.k=='dog'||m.k=='fast'||m.k=='iron'?m.k:m.k=='boss'?'boss':m.k;const mx=m.mx;if(m.k!='boss'&&m.z>.75)m.mx=m.hp;
 g.save();g.globalAlpha=al;g.translate(x,y-(m.lg>0?-1:0)*Math.sin((1-m.lg/.25)*PI)*9*s);const q=s*(m.k=='boss'?1:.82);g.scale(q,q);m.x=0;m.y=0;const h=m.hp,fl=m.fl,ht=m.hit;if(m.k=='boss'){/* 쉬지 않고 맞아도 하얗게만 보이지 않게: 번쩍임은 0.4초에 한 번 */m.mx=m.hp;if(clock.t-(m.lf??-9)>.4&&fl>0)m.lf=clock.t;if(clock.t-m.lf>.05){m.fl=0;m.hit=9}}mob(m);m.mx=mx;m.hp=h;m.fl=fl;m.hit=ht;g.restore();
 if(m.k=='boss'){const w=150*V.U*Math.max(.55,sc(m.z)),Y=y-(m.look=='phar'?205:175)*s*1.0-6;g.fillStyle='#1c1326';g.beginPath();g.roundRect(x-w/2-3,Y-3,w+6,17*V.U,8);g.fill();g.fillStyle='#5a1a22';g.beginPath();g.roundRect(x-w/2,Y,w,11*V.U,5);g.fill();g.fillStyle='#ff5a3c';g.beginPath();g.roundRect(x-w/2,Y,Math.max(8,w*m.hp/m.mx),11*V.U,5);g.fill();text(Math.ceil(m.hp),x,Y+5*V.U,15*V.U,'#fff')}}

/* ── 성벽: 길마다 따로, 깎이면 금이 가고 기욺 ── */
export function walls(g,S,F){const U=V.U,n=S.L,w=2*V.rw/n*1.045,I=im.wall2,k=w/I.width,hh=Math.min(I.height*k,78*U);for(let i=0;i<n;i++){const x=px(lane(n,i),0),r=S.wall[i]/S.wmx,sh=(F.ws[i]||0),y=V.wy+30*U+(r<=0?16*U:0);g.save();g.translate(x+rnd(-3,3)*sh,y);if(r<=0){g.drawImage(im.ruin,-w/2,-hh*.8,w,hh*.9);g.restore();continue}
  g.drawImage(I,-w/2,-hh,w,hh);if(r<.98){/* 금 */g.strokeStyle='#120b1c';g.lineCap='round';const R=seed(i*31+7),c=Math.ceil((1-r)*9);for(let j=0;j<c;j++){let X=(R()-.5)*w*.8,Y=-hh*.5+R()*hh*.12;g.lineWidth=(2.6-j*.12)*U;g.beginPath();g.moveTo(X,Y);for(let q=0;q<3;q++){X+=(R()-.5)*18*U;Y+=(6+R()*6)*U;g.lineTo(X,Y)}g.stroke()}if(r<.4){g.globalAlpha=.20+.14*Math.sin(clock.t*9);g.fillStyle='#ff2a1a';g.fillRect(-w/2,-hh*.72,w,hh*.72);g.globalAlpha=1}}
  if(sh>.05){g.globalAlpha=sh*.5;g.globalCompositeOperation='lighter';g.drawImage(I,-w/2,-hh,w,hh);g.globalCompositeOperation='source-over';g.globalAlpha=1}
  const bw=w*.62;g.fillStyle='#1c1326';g.beginPath();g.roundRect(-bw/2-2,-10*U,bw+4,10*U,5*U);g.fill();g.fillStyle=r>.6?'#66d060':r>.3?'#ffc23a':'#ff4a3a';g.beginPath();g.roundRect(-bw/2,-8*U,Math.max(5,bw*r),6*U,3*U);g.fill();g.restore()}}

/* ── 날아가는 것 ── */
export function shot(g,s){const q=sc(s.z)*V.U,x=px(s.u,s.z),y=py(s.z)-26*q;if(s.fall){const k=s.fall/.55,X=x+k*120*q,Y=y-k*430*V.U;g.fillStyle='#ff3a1a55';g.beginPath();g.ellipse(x,py(s.z),70*q*(1-k*.6),26*q*(1-k*.6),0,0,7);g.fill();for(const[r,c]of[[34,'#d4301a'],[24,'#ff8a2a'],[13,'#fff0a0']]){g.fillStyle=c;g.beginPath();g.arc(X,Y,r*q*1.5,0,7);g.fill();g.beginPath();g.moveTo(X-r*q*1.2,Y);g.lineTo(X+60*q,Y-150*q);g.lineTo(X+r*q*1.4,Y);g.fill()}return}
 const h=s.h;if(h=='man'||h=='eagle'||h=='fire'){const l=(h=='eagle'?34:25)*q;if(h=='fire'){g.strokeStyle='#ff5a1a88';g.lineWidth=9*q;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(x,y+l*1.2);g.stroke()}const c=h=='fire'?'#ffd23a':h=='eagle'?'#fff':'#d8f0ff',a=(h=='eagle'?7:5.5)*q;g.fillStyle='#1c1326';g.beginPath();g.moveTo(x,y-a*2.6);g.lineTo(x+a*1.5,y+a*.5);g.lineTo(x+a*.55,y+a*.4);g.lineTo(x+a*.5,y+l);g.lineTo(x-a*.5,y+l);g.lineTo(x-a*.55,y+a*.4);g.lineTo(x-a*1.5,y+a*.5);g.fill();g.fillStyle=c;g.beginPath();g.moveTo(x,y-a*1.9);g.lineTo(x+a*.85,y);g.lineTo(x-a*.85,y);g.fill();g.fillStyle=h=='fire'?'#ff8a2a':'#a87a4a';g.fillRect(x-a*.22,y,a*.44,l-a*.8);g.fillStyle=h=='eagle'?'#8a6bd0':'#e8e0f0';g.fillRect(x-a*.45,y+l-a*1.5,a*.9,a*1.3);return}
 if(h=='lion'||h=='lionU'){const R=(h=='lionU'?78:27)*q;g.save();g.translate(x,y);g.scale(1,.62);for(const[r,w,c]of[[R,13,'#ff8a1a90'],[R*.95,8,'#ffc93a'],[R*.9,4,'#fffbe0']]){g.strokeStyle=c;g.lineWidth=w*q*(h=='lionU'?2.2:1);g.lineCap='round';g.beginPath();g.arc(0,R*.5,r,PI*1.12,PI*1.88);g.stroke()}g.restore();return}
 if(h=='bear'){g.fillStyle='#1c1326';g.beginPath();g.arc(x,y,11*q,0,7);g.fill();g.fillStyle='#8ea0c8';g.beginPath();g.arc(x,y,8.5*q,0,7);g.fill();g.fillStyle='#e0e8ff';g.beginPath();g.arc(x-2*q,y-3*q,3.4*q,0,7);g.fill();return}
 if(h=='fox'){for(const[r,c]of[[15,'#d4301a'],[11,'#ff8a2a'],[6,'#fff0a0']]){g.fillStyle=c;g.beginPath();g.arc(x,y,r*q,0,7);g.fill();g.beginPath();g.moveTo(x-r*q*.8,y+2*q);g.lineTo(x,y+r*q*2.4);g.lineTo(x+r*q*.8,y+2*q);g.fill()}}}
/* 대장이 내리칠 자리 */
export function slamZone(g,s){const x=px(s.u,0),w=s.r*V.rw,U=V.U,k=1-s.t/1.35;g.save();g.translate(x,V.wy+112*U);g.globalAlpha=.30+.15*Math.sin(clock.t*20);g.fillStyle='#ff2a1a';g.beginPath();g.ellipse(0,0,w,62*U,0,0,7);g.fill();g.globalAlpha=.55;g.beginPath();g.ellipse(0,0,w*k,62*U*k,0,0,7);g.fill();g.globalAlpha=1;g.strokeStyle='#ffdf6a';g.lineWidth=3*U;g.beginPath();g.ellipse(0,0,w,62*U,0,0,7);g.stroke();g.restore();text('!',x,V.wy+20*U-Math.abs(Math.sin(clock.t*9))*8*U,46*U,'#ff4a3a','center',800,7*U)}
export{A,V,ICON};
