// 순환 모드: 8자로 도는 길 · 판 두 개(위 = 짝, 아래 = 나) · 가운데 길목 두 칸 — 좌표는 폰 390 폭 시안 px, U 를 곱하면 전장 단위
import * as MP from './map.js?v=c0db7944e3';
export const KU=.568,U=1/KU,X=x=>396+(x-195)*U,Y=y=>y*U;
const L=27,Rr=363,T=139,M=393,B=647,CW=57.2,CH=70;/* 병사 발밑에서 칸 왼쪽 위까지 · 칸 크기 */export const CELL={x:26.6*U,y:54*U,w:(CW-4)*U,h:(CH-4)*U};
export const VIEW={top:112,h:560};                                                  /* 화면에 꼭 들어와야 하는 높이 */
export const RING={waves:20,len:18,max:100,warn:70,boss:60,boss2:30,pick:[3,6,10,13,16],gold:180,wage:30,rng:1.6,v:1.5,loot:.62,bossHp:.5};
/* 위 고리 → 가운데 → 아래 고리 → 가운데: 가운데 길은 한 바퀴에 두 번 지남. 문은 위(짝 쪽) · 아래(내 쪽) 둘 */
const UP=[[195,T],[L,T],[L,M],[Rr,M],[Rr,B],[L,B],[L,M],[Rr,M],[Rr,T],[195,T]],DN=[[195,B],[L,B],[L,M],[Rr,M],[Rr,T],[L,T],[L,M],[Rr,M],[Rr,B],[195,B]];
export const path=(q=UP)=>MP.buildPath(q.map(([x,y])=>[X(x),Y(y)]),24*U);
export const paths=()=>[path(DN),path(UP)];
export function pads(){const o=[];for(const[y,w]of[[217,1],[471,0]])for(let r=0;r<3;r++)for(let i=0;i<5;i++)o.push({x:X(80.6+i*CW),y:Y(y+r*CH),o:w});for(const x of[138,252])o.push({x:X(x),y:Y(M+3),o:2});return o.map((p,i)=>({...p,i}))}
export const GATE=[30,31],THEMES=['meadow','desert','snow','lava'];
export const HP=[250,1.27];
const PT=['d','df','dd','fd','id','bd','ffd','dib','cdd','B','fdi','bbd','cfd','iid','fbf','dcb','iib','fcd','bicd','B'],K={b:'boar',c:'crow',d:'dog',f:'fast',i:'iron',B:'boss'};
export function wave(w){const p=w%10==0?'B':PT[(w-1)%20],s=p=='B'?'dib':p,n=Math.min(44,Math.round(16+w*1.1)-(p=='B'?6:0)),l=[];for(let i=0;i<n;i++)l.push(K[s[Math.floor(i/n*s.length*2)%s.length]]);if(p=='B'){l.splice(3,0,'boss');if(w>=20)l.splice(6,0,'boss')}return{list:l,kinds:[...new Set(l)],hp:HP[0]*HP[1]**(w-1)}}
/* 맵 한 장 */
const RINGMAP={roads:[UP],closed:1,w:36,cells:[[161,'#3a7ad83a'],[415,'#fff2a840']],cw:CW,ch:CH,x0:54,ports:[[195,T],[195,B+8]],gates:[138,252],view:[112,676]};
export function draw(g,im,J,t,[x0,y0,x1,y1],S,O=RINGMAP){const H=MP.THEME[t],pat=(i,s)=>{const p=g.createPattern(i,'repeat');p.setTransform(new DOMMatrix().scale(s));return p};
 g.fillStyle=pat(im[t+'_g'],.62*1.2);g.fillRect(x0,y0,x1-x0,y1-y0);const Q=O.roads.map(path),w=O.w*U,tr=()=>{g.beginPath();for(const q of Q){q.P.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(O.closed)g.closePath()}};g.lineJoin=g.lineCap='round';
 for(const[c,k,a]of[[H.shade,24,.35],[H.edge,9,1],[H.rim,1,1],[pat(im[t+'_r'],.62),-7,1]]){g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w+k;tr();g.stroke()}g.globalAlpha=1;
 const rr=(x,y,w,h,r,c,s,l)=>{g.beginPath();g.roundRect(X(x),Y(y),w*U,h*U,r*U);g.fillStyle=c;g.fill();g.strokeStyle=s;g.lineWidth=l;g.stroke()};
 const dark=t=='lava'?'#ffffff20':'#00000030';for(const[y,c]of O.cells)for(let r=0;r<3;r++)for(let i=0;i<5;i++)rr(O.x0+i*O.cw,y+r*O.ch+2,O.cw-4,O.ch-4,11,c,dark,3);
 for(const x of O.gates||[])rr(x-25,M-14,50,29,13,'#ffd84a55','#22142e',5),rr(x-23,M-12,46,25,11,'#ffd84a40','#ffd84a',4);
 const put=(f,x,y,w,i,fl)=>{g.save();g.translate(x,y);if(fl)g.scale(-1,1);g.drawImage(i,f[0],f[1],f[2],f[3],-w/2,-w*f[3]/f[2],w,w*f[3]/f[2]);g.restore()};
 const R=MP.rng(S||7),o=[],a0=X(0),a1=X(390),b0=Y(O.view[0]),b1=Y(O.view[1]);for(let i=0;i<1500;i++){const x=x0+R()*(x1-x0),y=y0+R()*(y1-y0),k=[0,1,2,4,3,5][Math.floor(R()*6)],w=(k==3||k==5?52:74)*(.85+R()*.3);if(x+w/2>a0&&x-w/2<a1&&y>b0&&y-w*1.1<b1)continue;if(o.some(p=>Math.hypot(p[0]-x,(p[1]-y)*1.2)<(p[2]+w)*.44))continue;o.push([x,y,w,k,R()<.5])}
 for(const[x,y,w,k,f]of o.sort((a,b)=>a[1]-b[1])){g.fillStyle='#0a061440';g.beginPath();g.ellipse(x,y-3,w*.42,w*.14,0,0,7);g.fill();put(J[t+'_p'][k],x,y,w,im[t+'_p'],f)}
 for(const[x,y]of O.ports){g.fillStyle='#0a061450';g.beginPath();g.ellipse(X(x),Y(y)+8,46,12,0,0,7);g.fill();put(J.common[0],X(x),Y(y)+12,92,im.common)}}
