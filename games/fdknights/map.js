// 맵 그리기 · 계산: 게임(index.html)과 맵툴(maptool.html)이 같이 씀 — 좌표는 600×900 판 기준
export const ROAD=42,THEME={
 meadow:{n:'초원',edge:'#6b4a22',rim:'#e9b25c',shade:'#2d5a1a',fog:'#0a1a10',rag:1},
 desert:{n:'사막',edge:'#7a3a18',rim:'#fff0c8',shade:'#8a3a12',fog:'#2a1008',rag:.35},
 snow:{n:'설원',edge:'#3a4258',rim:'#8a93a8',shade:'#7f9cc8',fog:'#0c1830',rag:1},
 lava:{n:'화산',edge:'#1c1420',rim:'#ddd2c4',shade:'#0c0610',fog:'#0a0408',rag:1}};
let A=null;
const V=new URL(import.meta.url).search;
export async function loadPieces(){if(A)return A;const J=await fetch('img/map/pieces.json'+V).then(r=>r.json()),im={};const get=(n,c=2)=>new Promise((k,j)=>{const i=new Image();i.onload=()=>{im[n]=i;globalThis.LD?.();k()};i.onerror=e=>c?setTimeout(()=>get(n,c-1).then(k,j),700):j(e);i.src=`img/map/${n}.webp${V}`});await Promise.all(['common',...Object.keys(THEME).flatMap(t=>[t+'_g',t+'_r',t+'_p'])].map(get));return A={J,im}}
export function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/* 꺾는 점 → 모서리를 둥글린 길: 촘촘한 점 + 누적 거리 */
export function buildPath(p,rad=52){const P=[],add=(x,y)=>{const l=P[P.length-1];if(!l||Math.hypot(l[0]-x,l[1]-y)>.5)P.push([x,y])};
 const seg=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/7));for(let i=0;i<=n;i++)add(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)};
 let cur=p[0];for(let i=1;i<p.length;i++){const b=p[i];if(i==p.length-1){seg(cur,b);break}const c=p[i+1],u=Math.hypot(b[0]-p[i-1][0],b[1]-p[i-1][1]),v=Math.hypot(c[0]-b[0],c[1]-b[1]),r=Math.min(rad,u*.5,v*.5),s=[b[0]+(p[i-1][0]-b[0])*r/u,b[1]+(p[i-1][1]-b[1])*r/u],e=[b[0]+(c[0]-b[0])*r/v,b[1]+(c[1]-b[1])*r/v];seg(cur,s);for(let k=1;k<=14;k++){const t=k/14,m=1-t;add(m*m*s[0]+2*m*t*b[0]+t*t*e[0],m*m*s[1]+2*m*t*b[1]+t*t*e[1])}cur=e}
 const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const end=L[L.length-1];
 return{P,L,end,at(d){let a=1,b=L.length-1;while(a<b){const m=a+b>>1;if(L[m]<d)a=m+1;else b=m}const t=Math.min(1,Math.max(0,(d-L[a-1])/(L[a]-L[a-1])));return[P[a-1][0]+(P[a][0]-P[a-1][0])*t,P[a-1][1]+(P[a][1]-P[a-1][1])*t,P[a][0]-P[a-1][0],P[a][1]-P[a-1][1]]}}}
export const roadDist=(paths,x,y)=>{let d=1e18;for(const q of paths){const P=q.P,n=P.length;for(let i=0;i<n;i+=2){const p=P[i],e=(p[0]-x)*(p[0]-x)+(p[1]-y)*(p[1]-y);if(e<d)d=e}}return Math.sqrt(d)};
/* 그 자리에서 닿는 길 길이(사거리 114) — 좋은 자리일수록 큼 */
export const cover=(paths,x,y,r=86)=>{let n=0;for(const q of paths)for(let i=1;i<q.P.length;i++)if(Math.hypot(q.P[i][0]-x,(q.P[i][1]-y)*1.15)<r)n+=q.L[i]-q.L[i-1];return n};
export function suggestPads(map,n=24){const paths=map.paths.map(p=>buildPath(p)),c=[];for(let y=140;y<=722;y+=6)for(let x=60;x<=540;x+=6){const d=roadDist(paths,x,y);if(d<40||d>66)continue;if(map.paths.some(p=>Math.abs(p[0][0]-x)<64&&y<150)||y>684&&Math.abs(x-300)<82)continue;c.push([x,y,cover(paths,x,y)])}
 const o=[];while(o.length<n&&c.length){let b=-1,bs=-1e9;c.forEach(([x,y,v],i)=>{let s=v;for(const p of o){const d=Math.hypot(p[0]-x,(p[1]-y)*1.08);if(d<56)return;s-=Math.max(0,120-d)*.4}if(s>bs){bs=s;b=i}});if(b<0)break;o.push(c.splice(b,1)[0])}
 return o.sort((a,b)=>b[2]-a[2]).map(p=>[p[0],p[1]])}
/* 소품 자동 놓기: 길 · 자리 · 문을 피해서 가장자리일수록 빽빽하게 */
const PROP={};
export function autoProps(map,x0=-420,x1=1020,y0=-160,y1=1060){const key=map.theme+map.seed+JSON.stringify([map.paths,map.pads]);if(PROP.key===key)return PROP.v;PROP.v=putProps(map,x0,x1,y0,y1);PROP.key=key;return PROP.v}
function putProps(map,x0,x1,y0,y1){const paths=map.paths.map(p=>buildPath(p)),R=rng(map.seed*7919+11),o=[],SZ=[52,48,48,34,48,34,37,39];
 for(let i=0;i<5200;i++){const x=x0+R()*(x1-x0),y=y0+R()*(y1-y0),out=x<48||x>552||y<80||y>805;let k=Math.floor(R()*8);if(R()<.45)k=[0,1,2,4][Math.floor(R()*4)];const w=SZ[k]*(out?1.15:.86)*(.86+R()*.3);
  if(!out&&R()<.45)continue;const h=w*1.05;if(y>722&&y<868)continue;if(y-h<790&&y>700&&Math.abs(x-300)<80)continue;
  if(map.pads.some(p=>Math.abs(p[0]-x)<w*.5+22&&y-h<p[1]+12&&y>p[1]-46))continue;if(map.paths.some(p=>Math.abs(p[0][0]-x)<w*.5+46&&y>0&&y-h<138))continue;
  if(o.some(p=>Math.hypot(p[1]-x,(p[2]-y)*1.25)<(p[3]+w)*(out?.42:.62)))continue;if(x>-20&&x<620&&(roadDist(paths,x,y-h*.25)<ROAD/2+w*.5+5||roadDist(paths,x,y-h*.8)<ROAD/2+w*.32))continue;o.push([k,Math.round(x),Math.round(y),Math.round(w),R()<.5?1:0])}return o}
const tex=(g,im,s,m)=>{const p=g.createPattern(im,'repeat');p.setTransform(new DOMMatrix().scale(s));return p};
/* 판 한 장 그리기: g 는 판 좌표로 맞춰진 캔버스 · view = 보이는 범위(판 좌표) */
export function drawMap(g,map,view,scale,opt={}){const T=THEME[map.theme],{im,J}=A,[X0,Y0,X1,Y1]=view,paths=map.paths.map(p=>buildPath(p)),R=rng(map.seed*31+5);
 g.fillStyle=tex(g,im[map.theme+'_g'],.62);g.fillRect(X0,Y0,X1-X0,Y1-Y0);
 const trace=(c,q)=>{c.beginPath();q.P.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]))};
 /* 길: 가장자리를 들쭉날쭉하게 만든 틀에 길 그림을 채움 */
 const lay=(w,rag,fill)=>{const c=document.createElement('canvas');c.width=g.canvas.width;c.height=g.canvas.height;const x=c.getContext('2d');x.setTransform(g.getTransform());x.lineJoin=x.lineCap='round';x.lineWidth=w;x.strokeStyle=x.fillStyle='#000';const r=rng(map.seed*97+3);for(const q of paths){trace(x,q);x.stroke();if(rag)for(let i=0;i<q.P.length-1;i+=2){const[a,b]=q.P[i],[d,e]=q.P[i+1],l=Math.hypot(d-a,e-b)||1,s=r()<.5?-1:1,k=(w/2-4)*s;x.beginPath();x.ellipse(a-(e-b)/l*k,b+(d-a)/l*k,5+r()*3*rag,4+r()*2.4*rag,r()*3,0,7);x.fill()}}
  x.globalCompositeOperation='source-in';x.fillStyle=fill(x);x.fillRect(X0,Y0,X1-X0,Y1-Y0);g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(c,0,0);g.restore()};
 g.save();g.globalAlpha=.3;lay(ROAD+15,T.rag,()=>T.shade);g.restore();lay(ROAD+5,T.rag,()=>T.edge);lay(ROAD,T.rag,()=>T.rim);g.save();g.translate(0,2);lay(ROAD-5,T.rag*.6,x=>tex(x,im[map.theme+'_r'],.5));g.restore();
 /* 길가 잔풀 · 자갈 */
 for(const q of paths)for(let i=4;i<q.P.length-6;i+=5){if(R()<.35)continue;const[a,b]=q.P[i],[d,e]=q.P[i+1],l=Math.hypot(d-a,e-b)||1,k=(ROAD/2+5+R()*7)*(R()<.5?-1:1),x=a-(e-b)/l*k,y=b+(d-a)/l*k;if(roadDist(paths,x,y)<ROAD/2+3)continue;
  if(map.theme=='meadow'){g.strokeStyle=R()<.5?'#3f8a22':'#8fd23c';g.lineWidth=1.8;g.lineCap='round';for(let j=-1;j<2;j++){g.beginPath();g.moveTo(x+j*1.6,y);g.lineTo(x+j*4,y-5-R()*4);g.stroke()}}
  else{const s=2+R()*2.8;g.fillStyle=T.edge;g.beginPath();g.ellipse(x,y,s+1.2,s*.8+1.2,0,0,7);g.fill();g.fillStyle={desert:'#f0b070',snow:'#eef6ff',lava:'#6a5a68'}[map.theme];g.beginPath();g.ellipse(x,y-.6,s,s*.7,0,0,7);g.fill()}}
 const pc=J.common,put=(f,x,y,w,im2=im.common)=>g.drawImage(im2,f[0],f[1],f[2],f[3],x-w/2,y-w*f[3]/f[2],w,w*f[3]/f[2]);
 const sh=(x,y,rx,ry,a=.3)=>{g.fillStyle=`rgba(10,6,20,${a})`;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()};
 for(const[x,y]of map.pads){sh(x,y+2,24,12,.28);put(pc[2],x,y+14.5,45)}
 const F=J[map.theme+'_p'],pi=im[map.theme+'_p'],items=[...autoProps(map),...(map.props||[])].filter(p=>p[1]>X0-70&&p[1]<X1+70&&p[2]>Y0-10&&p[2]<Y1+90).sort((a,b)=>a[2]-b[2]);let gate=0;
 const wall=()=>{gate=1;const w=500,f=pc[1],s=w/f[2],y=846;/* 양옆은 성벽 조각만 이어 붙임 */const fw=f[2]*.29;for(let x=300+w/2-16;x<X1+80;x+=fw*s-14)g.drawImage(im.common,f[0],f[1]+f[3]*.42,fw,f[3]*.58,x,y-f[3]*s*.58,fw*s,f[3]*s*.58);for(let x=300-w/2+16-fw*s;x>X0-fw*s-80;x-=fw*s-14)g.drawImage(im.common,f[0],f[1]+f[3]*.42,fw,f[3]*.58,x,y-f[3]*s*.58,fw*s,f[3]*s*.58);put(f,300,y,w)};
 for(const[x,y]of new Map(map.paths.map(p=>[p[0]+'',p[0]])).values()){sh(x,y+8,40,11,.35);put(pc[0],x,y+11,82)}
 for(const[k,x,y,w,f]of items){if(!gate&&y>842)wall();const q=F[k],h=w*q[3]/q[2];sh(x,y-3,w*.42,w*.14,.26);g.save();if(f){g.translate(x*2,0);g.scale(-1,1)}g.drawImage(pi,q[0],q[1],q[2],q[3],x-w/2,y-h,w,h);g.restore()}if(!gate)wall();
 return paths}
/* 맵 검사: 막히거나 겹치는 것이 있으면 글로 돌려줌 */
export function check(map){const e=[],paths=map.paths.map(p=>buildPath(p));if(map.pads.length<8)e.push('자리가 8개보다 적어요');map.pads.forEach((p,i)=>{if(roadDist(paths,p[0],p[1])<ROAD/2+16)e.push(`자리 ${i+1} 이 길에 걸려요`);if(cover(paths,p[0],p[1])<50)e.push(`자리 ${i+1} 에서 길이 안 닿아요`);map.pads.forEach((q,j)=>{if(j>i&&Math.hypot(p[0]-q[0],p[1]-q[1])<44)e.push(`자리 ${i+1} · ${j+1} 이 겹쳐요`)})});
 paths.forEach((q,i)=>{const l=map.paths[i][map.paths[i].length-1];if(Math.hypot(l[0]-300,l[1]-775)>30)e.push(`길 ${i+1} 이 성문에 안 닿아요`);if(q.P.some(p=>p[0]<48||p[0]>552))e.push(`길 ${i+1} 이 화면 밖으로 나가요`)});return{e,len:paths.map(q=>Math.round(q.end)),pads:map.pads.length}}
