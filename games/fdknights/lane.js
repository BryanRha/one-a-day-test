// 다섯 줄 모드: 몹이 다섯 줄로 곧장 내려옴 · 병사를 골라서 원하는 칸에 놓음 — 좌표는 폰 390 폭 시안 px(ring.js 와 같음)
import * as MP from './map.js?v=6513e34373';
import {X,Y,U} from './ring.js?v=6513e34373';
import {castle} from './maze.js?v=6513e34373';
export const N=5,ROWS=5,GX=15,W=72,GY=334,C=60,TOP=140,END=664;
export const VIEW={top:88,h:624};
/* inc = 1초에 들어오는 골드 · form = 대열(한 줄에 탱 · 딜 · 힐) 피해 배수 · soft = 탱이 아닌 병사의 체력 비율 */
export const LANE={life:5,waves:12,len:20,gold:200,wage:0,rng:1.55,bow:2.1,v:.95,loot:1.4,bossHp:.6,inc:8,incUp:.7,form:1.4,soft:.32,down:9,pick:[3,6,9],shine:3,up:.1,rest:1};
export const PRICE={cb:75,lion:120,bull:110,eagle:100,bear:50,stag:75,turtle:50,fox:125,rabbit:75,rhino:70,cobra:110,owl:85};
export const THEMES=['meadow','desert','snow','lava'],HP=[48,1.24,.014];
const cx=i=>GX+(i+.5)*W;
export const pads=()=>Array.from({length:N*ROWS},(_,i)=>({i,o:0,x:X(cx(i%N)),y:Y(GY+Math.floor(i/N)*C+42)}));
export const paths=()=>Array.from({length:N},(_,i)=>MP.buildPath([[X(cx(i)),Y(TOP)],[X(cx(i)),Y(END)]]));
export const laneOf=i=>i%N;
export const distOf=i=>Y(GY+Math.floor(i/N)*C+42)-Y(TOP);
export function cellAt(x,y){const a=Math.floor((x-X(GX))/(W*U)),b=Math.floor((y-Y(GY))/(C*U));return a<0||b<0||a>=N||b>=ROWS?-1:b*N+a}
const PT=['d','d','df','di','dfB','bd','ffd','dic','bdi','fcB','bid','dfibcB'],K={b:'boar',c:'crow',d:'dog',f:'fast',i:'iron',B:'boss'};
/* 웨이브마다 몰리는 줄이 다름: 처음엔 한 줄 → 뒤로 갈수록 여러 줄 · 가장 많이 몰리는 줄을 미리 보여 줌 */
export function wave(w,lv=1,seed=1){const R=MP.rng(seed*131+w*7919),s=w<=12?PT[w-1]:w%4==0?'ibcB':['bfd','iid','fbc','dci'][w%4],b=s.includes('B'),q=s.replace('B',''),n=Math.min(38,Math.round(3+w*1.75)+(w==12?6:0)),l=[],ln=[],o=[0,1,2,3,4].sort(()=>R()-.5),/* 단계 0 = 원정길 첫 다섯 줄: 줄이 천천히 늘어남 */k=lv<1?w<4?1:w<8?2:3:Math.min(5,w<2?1:w<4?2:w<7?3:w<10?4:5),pick=()=>{const u=R();return u<.42?o[0]:o[1+Math.floor((u-.42)/.58*(k-1))]??o[0]};
 for(let i=0;i<n;i++){l.push(K[q[Math.floor(i/n*q.length*2)%q.length]]);ln.push(k<2?o[0]:pick())}
 if(b){l.splice(1,0,'boss');ln.splice(1,0,o[0]);if(w>=12){l.splice(7,0,'boss');ln.splice(7,0,o[1])}}
 const cnt=[0,0,0,0,0];ln.forEach(i=>cnt[i]++);return{list:l,ln,cnt,boss:l.map((k,i)=>k=='boss'?ln[i]:-1).filter(i=>i>=0),kinds:[...new Set(l)],hp:HP[0]*(HP[1]*(1+HP[2]*Math.max(0,Math.min(8,lv-1))))**(w-1)}}
export function draw(g,im,J,t,[x0,y0,x1,y1],S){const T=MP.THEME[t],p=g.createPattern(im[t+'_g'],'repeat');p.setTransform(new DOMMatrix().scale(.62*1.2));g.fillStyle=p;g.fillRect(x0,y0,x1-x0,y1-y0);
 const R=MP.rng((S||3)*17),o=[],put=(f,x,y,w,i)=>g.drawImage(i,f[0],f[1],f[2],f[3],x-w/2,y-w*f[3]/f[2],w,w*f[3]/f[2]);
 for(let i=0;i<900;i++){const x=x0+R()*(x1-x0),y=y0+R()*(y1-y0),k=[0,1,2,4][Math.floor(R()*4)],w=74*(.85+R()*.3);if(x+w/2>X(6)&&x-w/2<X(384)&&y>Y(96))continue;if(o.some(p=>Math.hypot(p[0]-x,(p[1]-y)*1.2)<(p[2]+w)*.44))continue;o.push([x,y,w,k])}
 for(const[x,y,w,k]of o.sort((a,b)=>a[1]-b[1])){g.fillStyle='#0a061440';g.beginPath();g.ellipse(x,y-3,w*.42,w*.14,0,0,7);g.fill();put(J[t+'_p'][k],x,y,w,im[t+'_p'])}
 const h=Y(634)-Y(104);for(let i=0;i<N;i++){g.fillStyle=i%2?'#ffe98a30':t=='lava'?'#ffffff14':'#10301033';g.fillRect(X(GX+i*W),Y(104),W*U,h);for(let r=0;r<ROWS;r++){g.beginPath();g.roundRect(X(GX+i*W+3),Y(GY+r*C+2),(W-6)*U,(C-4)*U,12*U);g.fillStyle='#ffffff20';g.fill();g.strokeStyle='#00000026';g.lineWidth=2.5;g.stroke()}}
 g.strokeStyle='#ffd84a';g.setLineDash([14,12]);g.lineWidth=5;g.beginPath();g.moveTo(X(GX),Y(331));g.lineTo(X(GX+N*W),Y(331));g.stroke();g.setLineDash([]);
 const f=J.common[0];for(let i=0;i<N;i++){const x=X(cx(i)),y=Y(TOP+6);g.fillStyle='#0a061450';g.beginPath();g.ellipse(x,y-5,44,12,0,0,7);g.fill();put(f,x,y,86,im.common)}
 castle(g,im,J,x0,x1,706)}
