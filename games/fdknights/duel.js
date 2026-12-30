// 대전 모드: 마주 본 판 두 개(위 = 상대, 아래 = 나) · 잡은 몹이 상대 길로 넘어감 — 좌표는 폰 390 폭 시안 px(ring.js 와 같음)
import * as MP from './map.js?v=853568ceac';
import {X,Y,U,draw as scene} from './ring.js?v=853568ceac';
const L=30,R=360,CW=56.4,CH=62;export const CELL={x:28.4*U,y:45*U,w:(CW-4)*U,h:(CH-4)*U};
export const VIEW={top:110,h:578},MID=393;
/* 하트 3 · 3분 뒤 연장전 · 보스 보내기 값은 보낼 때마다 오름 */
export const DUEL={life:3,time:180,len:12,gold:160,wage:26,rng:1.6,v:1.5,loot:1.5,bossHp:.55,boss:120,bossUp:60,bossCd:12,sent:.8,upC:40,upA:30,upP:.34};
const ME=[[L,440],[L,662],[R,662],[R,440]],FOE=[[L,346],[L,132],[R,132],[R,346]];
export const paths=()=>[ME,FOE].map(q=>MP.buildPath(q.map(([x,y])=>[X(x),Y(y)]),24*U));
export const GOAL=[[X(R),Y(440)],[X(R),Y(346)]];
export function pads(){const o=[];for(const[y,w]of[[208,1],[495,0]])for(let r=0;r<3;r++)for(let i=0;i<5;i++)o.push({x:X(82.4+i*CW),y:Y(y+r*CH),o:w});return o.map((p,i)=>({...p,i}))}
export const THEMES=['snow','desert','meadow','lava'],HP=[74,1.31,1.5];
const PT=['d','d','df','dd','fd','di','fdi','bd','dfc','idb','ffd','bic','dfb','iib','fcb'],K={b:'boar',c:'crow',d:'dog',f:'fast',i:'iron'};
/* 웨이브 15 까지 3분 · 그 뒤는 연장전이라 훨씬 빨리 세짐 */
export function wave(w){const s=PT[(w-1)%PT.length],n=Math.min(16,Math.round(5+w*.55)),l=[];for(let i=0;i<n;i++)l.push(K[s[i%s.length]]);return{list:l,kinds:[...new Set(l)],hp:HP[0]*HP[1]**(Math.min(w,15)-1)*HP[2]**Math.max(0,w-15)}}
/* 상대(컴퓨터) 솜씨: 단계가 오를수록 손이 빨라지고 골드를 더 벎 */
export const foe=lv=>({cd:Math.max(.55,1.7-.12*lv),gold:Math.min(3,1.05+.13*lv),boss:Math.min(.5,.05+.04*lv),/* 이 초가 지나면 4등급 병사 하나가 영웅이 됨(첫 단계에는 없음) */hero:lv<2?1e9:Math.max(75,125-4*lv)});
export function draw(g,im,J,t,box,S){scene(g,im,J,t,box,S,{roads:[ME,FOE],w:34,cells:[[161,'#d84a4a2e'],[448,'#2a6fd034']],cw:CW,ch:CH,x0:54,ports:[[L,346],[L,446]],view:[104,692]});
 /* 두 판 사이 띠 */
 const x0=box[0],w=box[2]-box[0];g.fillStyle='#22142ee0';g.fillRect(x0,Y(372),w,Y(414)-Y(372));g.fillStyle='#e04a4a';g.fillRect(x0,Y(371),w,5);g.fillStyle='#4a9aff';g.fillRect(x0,Y(412),w,5);
 /* 길 끝: 지켜야 하는 하트 문 */
 GOAL.forEach(([x,y],i)=>{g.fillStyle='#0a061450';g.beginPath();g.ellipse(x,y+8,34,11,0,0,7);g.fill();g.fillStyle='#22142e';g.beginPath();g.roundRect(x-30,y-42,60,54,16);g.fill();g.fillStyle=i?'#8a2a36':'#2a5aa8';g.beginPath();g.roundRect(x-26,y-38,52,46,13);g.fill();g.save();g.translate(x-18,y-34);g.scale(1.5,1.5);g.fillStyle='#ff6a78';g.strokeStyle='#22142e';g.lineWidth=2;const p=new Path2D('M12 21C2 14 2 5 8 4c2.500 0 4 2 4 3 0-1 1.500-3 4-3 6 1 6 10-4 17z');g.stroke(p);g.fill(p);g.restore()})}
