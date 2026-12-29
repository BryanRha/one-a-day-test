// 미로 모드: 빈 땅 7×10 에 돌담을 쌓아 길을 돌림 · 병사는 돌담 위에 섬 — 좌표는 폰 390 폭 시안 px(ring.js 와 같음)
import * as MP from './map.js?v=bd8f2a4169';
import {X,Y,U} from './ring.js?v=bd8f2a4169';
export const N=7,H=10,C=48,GX=27,GY=122,IN=3,OUT=(H-1)*N+3,CELL=C*U;
export const VIEW={top:92,h:606};
/* prep = 웨이브 사이 쌓는 시간(먼저 시작하면 남은 초만큼 골드) · road = 웨이브가 끝나면 길 한 칸마다 받는 골드 */
export const MAZE={life:20,waves:15,len:1e9,gold:180,wage:5,rng:1.05,v:2,loot:1.45,bossHp:.8,prep:20,road:1,wall:5,wallUp:.5,pick:[3,6,9,12],shine:3};
const ROCK={desert:4,meadow:4,snow:4,lava:4};
export const THEMES=['desert','meadow','snow','lava'],HP=[35,1.4,.018];
const PT=['d','df','dd','fd','dB','ffd','db','cdd','ibd','dfB','bfd','iic','fbf','dcb','idB'],K={b:'boar',c:'crow',d:'dog',f:'fast',i:'iron',B:'boss'};
/* 단계가 오를수록 뒤 웨이브가 더 가팔라짐 */
export function wave(w,lv=1){const s=w<=15?PT[w-1]:w%5==0?'ibB':['bfc','iid','fbc','dci'][w%4],b=s.includes('B'),q=s.replace('B',''),n=Math.min(34,Math.round(8+w*1.25)-(b?4:0)),l=[];for(let i=0;i<n;i++)l.push(K[q[Math.floor(i/n*q.length*2)%q.length]]);if(b){l.splice(2,0,'boss');if(w>=15)l.splice(8,0,'boss')}return{list:l,kinds:[...new Set(l)],hp:HP[0]*(HP[1]*(1+HP[2]*Math.min(5,lv-1)))**(w-1)}}
export const pads=()=>Array.from({length:N*H},(_,i)=>({i,o:0,x:X(GX+(i%N+.5)*C),y:Y(GY+Math.floor(i/N)*C+21)}));
export function cellAt(x,y){const a=Math.floor((x-X(GX))/CELL),b=Math.floor((y-Y(GY))/CELL);return a<0||b<0||a>=N||b>=H?-1:b*N+a}
/* 들머리에서 성문까지 가장 짧은 길(없으면 null) · wall: 0 빈 땅 1 돌담 2 바위 */
export function route(wall){const pv=new Int16Array(N*H).fill(-2),q=[IN];pv[IN]=-1;for(let h=0;h<q.length;h++){const c=q[h];if(c==OUT){const p=[];for(let k=c;k>=0;k=pv[k])p.push(k);return p.reverse()}const x=c%N;for(const n of[c+N,x<N-1?c+1:-1,x?c-1:-1,c-N])if(n>=0&&n<N*H&&pv[n]==-2&&!wall[n]){pv[n]=c;q.push(n)}}return null}
/* 몹이 지치기 시작하는 칸과 그 자리까지의 거리 · 구간 색 */
export const TIRE=[12,22,32],ZC=['','','#ffb52a','#ff7a3a','#e0407a'];
export const zones=(cells,q)=>TIRE.filter(n=>cells.length>n).map(n=>{const[x,y]=mid(cells[n]);let b=0,bd=1e9;q.P.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;b=q.L[i]}});return b});
export const mid=c=>[X(GX+(c%N+.5)*C),Y(GY+(Math.floor(c/N)+.5)*C)];
export function road(cells){const p=cells.map(mid);p.unshift([p[0][0],p[0][1]-20*U]);p.push([p[p.length-1][0],Y(660)]);return MP.buildPath(p,15*U)}
/* 판마다 다른 바위: 길은 늘 뚫려 있음 */
export function rocks(n){const w=new Array(N*H).fill(0);let k=0;while(n>0&&k++<200){const i=N+Math.floor(Math.random()*N*(H-2));if(w[i]||[1,-1,N,-N].some(d=>w[i+d]))continue;w[i]=2;if(route(w))n--;else w[i]=0}return w}
/* 바닥 한 장: 땅 · 판 · 성벽(길과 돌담은 layer 가 위에 그림) */
export function draw(g,im,J,t,[x0,y0,x1,y1],S){const T=MP.THEME[t],p=g.createPattern(im[t+'_g'],'repeat');p.setTransform(new DOMMatrix().scale(.62*1.2));g.fillStyle=p;g.fillRect(x0,y0,x1-x0,y1-y0);
 const rr=(x,y,w,h,r,c,s,l)=>{g.beginPath();g.roundRect(X(x),Y(y),w*U,h*U,r*U);g.fillStyle=c;g.fill();if(s){g.strokeStyle=s;g.lineWidth=l*U;g.stroke()}};
 rr(GX-7,GY-7,N*C+14,H*C+14,16,t=='lava'?'#ffffff1c':'#fff2c840',T.edge+'a0',3);for(let i=0;i<N*H;i++)if((i%N+Math.floor(i/N))%2)rr(GX+i%N*C,GY+Math.floor(i/N)*C,C,C,3,T.edge+'22');
 const R=MP.rng((S||7)*13),o=[],put=(f,x,y,w,i)=>g.drawImage(i,f[0],f[1],f[2],f[3],x-w/2,y-w*f[3]/f[2],w,w*f[3]/f[2]);
 for(let i=0;i<900;i++){const x=x0+R()*(x1-x0),y=y0+R()*(y1-y0),k=[0,1,2,4][Math.floor(R()*4)],w=74*(.85+R()*.3);if(x+w/2>X(16)&&x-w/2<X(374)&&y>Y(104))continue;if(o.some(p=>Math.hypot(p[0]-x,(p[1]-y)*1.2)<(p[2]+w)*.44))continue;o.push([x,y,w,k])}
 for(const[x,y,w,k]of o.sort((a,b)=>a[1]-b[1])){g.fillStyle='#0a061440';g.beginPath();g.ellipse(x,y-3,w*.42,w*.14,0,0,7);g.fill();put(J[t+'_p'][k],x,y,w,im[t+'_p'])}}
/* 성벽은 길 위에 덮임 */
export function castle(g,im,J,x0,x1,by=698,z=1){const f=J.common[1],w=262*U*z,s=w/f[2],y=Y(by),cx=X(GX+3.5*C),fw=f[2]*.29,h=f[3]*.58;const seg=x=>g.drawImage(im.common,f[0],f[1]+f[3]*.42,fw,h,x,y-h*s,fw*s,h*s);for(let x=cx+w/2-16;x<x1+80;x+=fw*s-14)seg(x);for(let x=cx-w/2+16-fw*s;x>x0-fw*s-80;x-=fw*s-14)seg(x);g.drawImage(im.common,f[0],f[1],f[2],f[3],cx-w/2,y-f[3]*s,w,f[3]*s)}
/* 돌담 한 칸 */
function block(g,i){const a=X(GX+i%N*C),b=Y(GY+Math.floor(i/N)*C),u=U,r=(x,y,w,h,q,c,s,l)=>{g.beginPath();g.roundRect(a+x*u,b+y*u,w*u,h*u,q*u);g.fillStyle=c;g.fill();if(s){g.strokeStyle=s;g.lineWidth=l*u;g.stroke()}};
 r(3,9,C-6,C-10,7,'#4a4458','#22142e',2.5);r(3,2,C-6,C-14,7,'#b9b4c4','#22142e',2.5);g.strokeStyle='#8d879e';g.lineWidth=2*u;g.beginPath();for(const[p,q,s,t]of[[5,18,C-5,18],[20,4,20,18],[31,18,31,34]]){g.moveTo(a+p*u,b+q*u);g.lineTo(a+s*u,b+t*u)}g.stroke();r(6,4,C-12,4,2,'#e6e2ee');g.strokeStyle='#6a6478';g.beginPath();g.moveTo(a+15*u,b+37*u);g.lineTo(a+15*u,b+45*u);g.moveTo(a+34*u,b+37*u);g.lineTo(a+34*u,b+45*u);g.stroke()}
export function layer(g,im,J,t,box,wall,q,zn=[]){g.lineJoin=g.lineCap='round';const tr=()=>{g.beginPath();q.P.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]))},T=MP.THEME[t];
 for(const[c,w,a]of[[T.edge,29,.6],[T.rim,24,1]]){g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w*U;tr();g.stroke()}g.globalAlpha=1;{const p=g.createPattern(im[t+'_r'],'repeat');p.setTransform(new DOMMatrix().scale(.62));g.strokeStyle=p;g.lineWidth=20*U;tr();g.stroke()}
 /* 지치는 구간: 길에 색을 입히고 경계에 ×2 · ×3 · ×4 */
 zn.forEach((d,z)=>{const e=zn[z+1]??q.end;g.globalAlpha=.42;g.strokeStyle=ZC[z+2];g.lineWidth=20*U;g.lineCap='butt';g.beginPath();let on=0;q.P.forEach((p,i)=>{if(q.L[i]>=d&&q.L[i]<=e)on++?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.stroke()});g.globalAlpha=1;
 for(let i=0;i<N*H;i++)if(wall[i]==1)block(g,i);else if(wall[i]==2){const[x,y]=mid(i),f=J[t+'_p'][ROCK[t]],w=82;g.fillStyle='#0a061450';g.beginPath();g.ellipse(x,y+20,36,13,0,0,7);g.fill();g.drawImage(im[t+'_p'],f[0],f[1],f[2],f[3],x-w/2,y+30-w*f[3]/f[2],w,w*f[3]/f[2])}
 {const[x,y]=mid(IN),f=J.common[0],w=92;g.fillStyle='#0a061450';g.beginPath();g.ellipse(x,y-18,46,12,0,0,7);g.fill();g.drawImage(im.common,f[0],f[1],f[2],f[3],x-w/2,y-12-w*f[3]/f[2],w,w*f[3]/f[2])}castle(g,im,J,box[0],box[2]);
 zn.forEach((d,z)=>{const[x,y]=q.at(d);g.fillStyle='#22142e';g.beginPath();g.roundRect(x-25,y-17,50,34,12);g.fill();g.fillStyle=ZC[z+2];g.beginPath();g.roundRect(x-21,y-13,42,26,9);g.fill();g.font='800 23px P,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=5;g.strokeStyle='#22142e';g.strokeText('×'+(z+2),x,y+1);g.fillStyle='#fff';g.fillText('×'+(z+2),x,y+1)})}
