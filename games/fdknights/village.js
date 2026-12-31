// 마을(언덕 왕국): 승인 시안 그림 위에 구역마다 색이 돌아오고, 병사 · 기사 · 주민 · 물 · 불 · 연기가 움직임. 좌표는 모두 시안 그림의 px(864×1536)
import * as A from './art.js?v=c0db7944e3';
const{clamp,lerp,D,man,IM}=A,PI=Math.PI,W=864,H=1536;let I={},J=null;
export async function images(load){await Promise.all(['live','dead','zone','folk','prop','g_forge','g_barr','g_mill'].map(async n=>{I[n]=await load(`img/village/${n}.webp`)}).concat(fetch('img/village/data.json'+new URL(import.meta.url).search).then(r=>r.json()).then(d=>{J=d})))}
/* 자리: 싸움터 여덟 + 내 성문(8). h = 표시를 띄울 높이 */
export const SPOT=[[235,1430,95],[588,800,165],[250,745,80],[205,505,150],[570,585,95],[556,498,105],[430,300,75],[716,400,85],[395,1250,120]];
/* 수레가 오르는 길: 성문 → 장터 → 밭 → 계단 → 성 */
export const ROAD=[[395,1135],[335,1062],[130,1010],[185,815],[285,700],[262,592],[335,520],[405,440],[440,335],[440,300]];
/* ── 크기 맞춤: 폰은 언덕이 한눈에, 넓은 화면은 폭에 맞추고 끌어서 봄 ── */
export function fit(vw,mh){const k=Math.max(mh/H,vw/W);return{k,x0:(vw-W*k)/2,w:W*k,h:H*k,max:Math.max(0,H*k-mh)}}
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
export function layers(f,dpr){const w=Math.min(W,Math.round(f.w*dpr)),h=Math.round(w*H/W),[c,x]=mk(w,h),[m,y]=mk(W/4,H/4),[t,u]=mk(W/4,H/4);return{c,x,m,y,t,u}}
/* 되찾은 구역만 살아난 그림: B = [{i:구역, p:0~1 번진 정도}] */
export function compose(L,B){const zw=W/4,zh=H/4,{x,y,u}=L;y.globalCompositeOperation='source-over';y.clearRect(0,0,zw,zh);for(const b of B){if(b.p<=0)continue;if(b.p>=1){y.globalCompositeOperation='lighter';y.drawImage(I.zone,b.i*zw,0,zw,zh,0,0,zw,zh);continue}
  const s=SPOT[b.i],X=s[0]/4,Y=s[1]/4,r=b.p*(b.i==7?225:b.i?95:170);u.globalCompositeOperation='copy';u.drawImage(I.zone,b.i*zw,0,zw,zh,0,0,zw,zh);u.globalCompositeOperation='destination-in';const q=u.createRadialGradient(X,Y,r*.72,X,Y,r+2);q.addColorStop(0,'#fff');q.addColorStop(1,'#fff0');u.fillStyle=q;u.fillRect(0,0,zw,zh);y.globalCompositeOperation='lighter';y.drawImage(L.t,0,0)}
 x.globalCompositeOperation='copy';x.drawImage(L.m,0,0,L.c.width,L.c.height);x.globalCompositeOperation='source-in';x.drawImage(I.live,0,0,L.c.width,L.c.height);x.globalCompositeOperation='source-over'}
/* 바탕 두 장. 아래판이 비켜 있을 때 보이는 곳은 강물을 뒤집어 이어 줌 */
export function back(g,f,L,below){g.drawImage(I.dead,f.x0,0,f.w,f.h);g.drawImage(L.c,f.x0,0,f.w,f.h);if(below>0){const n=below/f.k;for(const i of[I.dead,L.c]){const q=i.height/H;g.save();g.translate(0,f.h*2);g.scale(1,-1);g.drawImage(i,0,(H-n)*q,i.width,n*q,f.x0,f.h-below,f.w,below);g.restore()}g.fillStyle='#1c13264d';g.fillRect(0,f.h,f.w,below)}}
/* ── 살아 움직이는 배경(그림 좌표에서) ── */
const FALL=[[668,742,696,884,17,0],[588,836,612,944,16,0],[640,890,641,952,13,0],[622,960,646,1062,19,0]];
const smoke=(g,x,y,t,n,c)=>{for(let i=0;i<n;i++){const p=(t*.16+i/n)%1,r=7+p*22;g.globalAlpha=.42*(1-p)*Math.min(1,p*6);g.fillStyle=c;g.beginPath();g.arc(x+Math.sin(p*5+i)*6+p*22,y-p*86,r,0,7);g.fill()}g.globalAlpha=1};
const glow=(g,x,y,r,c,a)=>{g.globalCompositeOperation='lighter';g.globalAlpha=a;const q=g.createRadialGradient(x,y,1,x,y,r);q.addColorStop(0,c);q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.globalAlpha=1;g.globalCompositeOperation='source-over'};
export function alive(g,t,on){
 /* 폭포: 저주가 걸려 있어도 흐름 */g.lineCap='round';FALL.forEach(([a,b,c,d,w],k)=>{const n=11;for(let i=0;i<n;i++){const o=(i*.618)%1*2-1,p=((t*.62+i*.37+k*.2)%1),y0=lerp(b,d,p),x=lerp(a,c,Math.pow(p,.7))+o*w;g.strokeStyle='#fff';g.globalAlpha=(on(1)?.62:.26)*Math.sin(p*PI);g.lineWidth=2.4+(i%3);g.beginPath();g.moveTo(x,y0);g.lineTo(x+(c-a)*.10,Math.min(d,y0+18+(i%4)*7));g.stroke()}for(let i=0;i<5;i++){const p=(t*.9+i/5)%1;g.globalAlpha=(on(1)?.5:.22)*(1-p);g.fillStyle='#fff';g.beginPath();g.arc(c+Math.sin(i*2.6)*w*1.1,d-p*12,4+p*8,0,7);g.fill()}});g.globalAlpha=1;
 /* 물레방아: 살을 돌리고 앞 기둥은 그림에서 다시 얹음 */if(on(1)){g.save();g.beginPath();g.ellipse(629,778,27,37,0,0,7);g.clip();g.fillStyle='#24140f';g.fillRect(600,738,60,82);for(const[lw,c]of[[7,'#3a1f12'],[4.4,'#b9742f']])for(let i=0;i<8;i++){const q=t*.9+i*PI/4;g.strokeStyle=c;g.lineWidth=lw;g.beginPath();g.moveTo(629,778);g.lineTo(629+Math.cos(q)*29,778+Math.sin(q)*39);g.stroke()}g.restore();g.drawImage(I.live,619,769,26,58,619,769,26,58)}
 if(on(3)){const f=.75+.18*Math.sin(t*9)+.10*Math.sin(t*23);glow(g,215,480,120,'#ff9a30',.42*f);glow(g,102,502,34,'#ff8a20',.35*f);for(const[x,y,o]of[[123,316,0],[161,316,1.4],[202,338,2.6]])smoke(g,x,y,t+o*3,6,'#efe6f2');for(let i=0;i<7;i++){const p=(t*.7+i/7)%1;g.fillStyle='#ffd070';g.globalAlpha=1-p;g.fillRect(205+Math.sin(i*4+t)*22,492-p*52,2.6,2.6)}g.globalAlpha=1}
 for(const[x,y]of[[214,1108],[601,1184]]){const f=.7+.2*Math.sin(t*11+x)+.1*Math.sin(t*19);glow(g,x,y,54,'#ffa030',.5*f)}
 if(on(2))smoke(g,204,578,t+5,4,'#fff');
 if(on(0)){/* 분수 */for(let i=0;i<10;i++){const p=(t*.8+i/10)%1,s=i%2?1:-1;g.globalAlpha=.8*(1-p*.6);g.fillStyle='#dff8ff';g.beginPath();g.arc(243+s*(8+p*24),978-Math.sin(p*PI)*13+p*20,2.2,0,7);g.fill()}g.globalAlpha=1;/* 강물 반짝임 */for(let i=0;i<16;i++){const x=[20,70,130,180,60,150,480,540,620,690,430,560,650,520,460,30][i],y=[1345,1385,1372,1392,1440,1420,1470,1500,1492,1520,1510,1525,1512,1480,1530,1410][i],p=(t*.35+i*.37)%1;g.globalAlpha=.75*Math.sin(p*PI);g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(x+p*10,y);g.lineTo(x+p*10+12+i%3*5,y);g.stroke()}g.globalAlpha=1}
 if(on(6))for(const[x,y]of[[430,265],[240,175],[600,178]])glow(g,x,y,46,'#ffdc80',.16+.05*Math.sin(t*2+x))}
/* ── 크게 키운 건물(레벨 4부터): 원래 건물을 덮어 그림. [가운데 x, 밑 y] ── */
export const BIG=4;const GR={forge:[198,524],barr:[560,524],mill:[508,812]};
export function grand(g,k,s,t){const i=I['g_'+k],[x,y]=GR[k],w=i.width,h=i.height*s;g.drawImage(i,x-w/2,y-h,w,h);if(k=='forge'&&s==1){const f=.75+.18*Math.sin(t*9)+.10*Math.sin(t*23);glow(g,200,496,84,'#ff9a30',.42*f);for(const[a,b,o]of[[123,314,0],[176,314,1.4],[214,316,2.6],[247,334,3.7]])smoke(g,a,b,t+o*3,5,'#efe6f2')}}
/* 되찾기 전: 성에 걸린 저주 불빛 + 구역마다 도는 안개 */
export function curse(g,t,on,cloud,nx){if(!on(6)){const b=.5+.5*Math.sin(t*1.6);glow(g,430,265,150,'#ff3a28',.34+.22*b);for(const[x,y]of[[296,118],[348,132],[452,76],[404,102],[530,140],[236,186],[370,232],[495,232],[600,218]])glow(g,x,y,17,'#ff4a30',.75+.2*Math.sin(t*3+x))}
 [[200,440,3],[90,900,0],[330,1010,0],[230,980,0],[620,790,1],[550,460,5],[560,590,4],[250,730,2],[400,700,2],[430,200,6],[250,240,6],[600,250,6],[770,330,7],[770,620,7],[160,1450,0],[560,1480,0]].forEach(([x,y,z],i)=>{if(on(z)||z==nx)return;g.globalAlpha=(z==7?.26:.30)+.08*Math.sin(t*.6+i);g.drawImage(cloud,x-140+Math.sin(t*.22+i*1.9)*34,y-62+Math.sin(t*.4+i)*5,280,140)});g.globalAlpha=1}
/* ── 사람들 ── */
const YARD=[[424,552],[476,546],[528,546],[580,552],[400,580],[452,578],[504,576],[556,578],[424,608],[476,608],[528,608],[580,608]],GATE=[[386,1130],[418,1136],[450,1142],[402,1112],[434,1116],[466,1120]],PLAZA=[[384,1094],[418,1092],[452,1090],[366,1062],[400,1062],[434,1060],[350,1032],[446,1032]];
const HS={eagle:[455,1146],bear:[322,690],fox:[176,1078],stag:[432,398]};
/* 주민: 그림 번호, 구역, 오가는 두 자리 */
const FK=[[0,0,[104,948],[166,1000]],[3,0,[318,1012],[400,1072]],[6,1,[512,812],[452,802]],[4,2,[392,742],[462,768]],[5,3,[290,536],[60,540]],[7,4,[392,612],[380,570]],[1,6,[395,330],[466,346]],[2,6,[420,352],[458,372]],[7,0,[290,1060],[226,1072]]];
export function people(n,men,heroes){const L=[],sk=[];for(const[k,s]of[['t','turtle'],['w','cb'],['a','hawk']])for(let i=0;i<(men[k]||0);i++)sk.push(s);const P=n>4?YARD:n>0?PLAZA:GATE,cap=Math.min(P.length,sk.length);/* 많으면 역할마다 고르게 뽑음 */for(let i=0;i<cap;i++){const s=sk[Math.floor(i*sk.length/cap)],[x,y]=P[i];L.push({m:Object.assign(A.mk(0,0,i,s),{sc:.72,still:1}),x,y,q:1,dr:n>4,joy:0})}
 for(const h of heroes){const[x,y]=h=='lion'?n>4?[656,604]:n>0?[346,1096]:[350,1124]:HS[h]||[400,1060];L.push({m:Object.assign(A.mk(0,0,3,h),{sc:.72,still:1}),h,x,y,q:h=='lion'?1.28:1.16,joy:0,cry:h=='lion'&&n>4})}
 FK.forEach(([f,z,a,b],i)=>{if(z<n)L.push({f,a,b,x:a[0],y:a[1],t:i*2.3,j:i,joy:0,z})});return L}
export function walk(L,dt,t){for(const p of L){p.joy=Math.max(0,p.joy-dt);if(p.f===undefined)continue;/* 걷다가 멈춰 쉼 */const d=Math.hypot(p.b[0]-p.a[0],p.b[1]-p.a[1])/26,T=d*2+5;if(p.joy<=0)p.t+=dt;const q=p.t%T,k=q<d?q/d:q<d+2.5?1:q<d*2+2.5?1-(q-d-2.5)/d:0;p.mv=p.joy<=0&&(q<d||q>d+2.5&&q<d*2+2.5);const x=lerp(p.a[0],p.b[0],k);if(p.mv&&Math.abs(x-p.x)>.01)p.fc=x>p.x?1:-1;p.x=x;p.y=lerp(p.a[1],p.b[1],k)}}
export function person(g,p,t){const j=p.joy>0?Math.abs(Math.sin(p.joy*8))*16:0;g.fillStyle='#1c132640';g.beginPath();g.ellipse(p.x,p.y,18,6,0,0,7);g.fill();g.save();g.translate(p.x,p.y-j);if(p.m){const m=p.m,s=(p.dr?1.02:1.10)*p.q;g.scale(s,s);m.i=t+m.n*.7;m.fy=1;m.face=p.h=='lion'?1:p.x>520?1:-1;/* 훈련: 넷 셀 때마다 다 같이 한 번 휘두름 */if(p.dr||p.cry){const e=(A.KIT[m.sk]||A.SEQ[m.sk]||{end:.8}).end,q=(t+(p.dr?0:.35))%2.8;m.at=q<e?q:-1}man(m);g.restore();return}
 const r=J.folk[p.f],h=p.f==7?46:p.f==2?72:66,k=h/170,b=p.mv?Math.abs(Math.sin(p.t*7)):0;g.rotate(p.mv?Math.sin(p.t*7)*.07:0);g.scale((p.fc||1)*k,k*(p.mv?1:1+.02*Math.sin(t*2.6+p.j)));g.drawImage(I.folk,...r,-r[2]/2,-r[3]-b*22,r[2],r[3]);g.restore()}
/* ── 키울수록 늘어나는 것들: [구역 건물, 몇 레벨부터, 그림, x, y, 폭] ── */
const PR=[['forge',2,0,346,546,62],['forge',3,1,96,562,54],['forge',4,2,276,574,54],['forge',5,3,172,582,64],['forge',6,10,352,486,30],['mill',2,4,486,822,52],['mill',3,5,424,818,66],['mill',4,6,474,694,54],['mill',5,7,366,812,52],['barr',2,8,386,552,62],['barr',3,9,742,566,46],['barr',4,10,372,612,30],['barr',5,9,716,548,42],['barr',6,8,640,536,58],['barr',7,11,556,548,56],['home',2,12,262,1432,84],['home',3,13,196,1470,60],['home',3,10,322,1392,36]];
export const props=(lv,own)=>PR.filter(p=>own(p[0])&&lv(p[0])>=p[1]).map(p=>({k:p[0],n:p[1],i:p[2],x:p[3],y:p[4],w:p[5]}));
export function prop(g,i,x,y,w,s=1){const r=J.prop[i],h=w*r[3]/r[2];g.fillStyle='#1c132638';g.beginPath();g.ellipse(x,y-2,w*.5,w*.13,0,0,7);g.fill();g.drawImage(I.prop,...r,x-w*s/2,y-h*s,w*s,h*s)}
