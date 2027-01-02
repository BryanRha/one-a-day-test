// 신의 빈 자리 여섯(엔딩 뒤 4주에 걸쳐 열림) · 맡기 · 매주 겹치는 자리. 규칙만(화면은 sixview.js)
import*as K from'./camp.js?v=a3fcbd38';
const{SIX}=K;
/* im 지도 자리 · at 엔딩 뒤 며칠째 열리나 · st 싸움 다섯 [종류, 상황, 적, 하늘 규칙] */
export const SEATS=[
{k:'sea',god:'gsea',nm:'바다',ld:'소금바닥',c:'#3fb0b4',at:0,st:[['d','',['gate'],[]],['d','link',['clam','bat'],[]],['o','moat',['clam','gate'],['tide']],['n','shade',['thief','bat'],[]],['b','',['clam','mole'],['tide']]]},
{k:'year',god:'gyear',nm:'철',ld:'두벌들',c:'#d8923a',at:3,st:[['d','',['gate','gear'],[]],['d','nail',['gear','drum'],[]],['o','seal',['lamp','gate'],['bell']],['n','dam',['bat','twin'],[]],['b','',['drum','gear'],['bell']]]},
{k:'grow',god:'ggrow',nm:'자람',ld:'큰밭',c:'#d9b23a',at:7,st:[['d','',['gate','mole'],[]],['n','shade',['clam','bat'],[]],['o','wheel',['drum','gate'],['titan']],['d','nail',['twin','mole'],[]],['b','',['gate','twin'],['titan']]]},
{k:'bolt',god:'gbolt',nm:'벼락',ld:'하늘고래 등',c:'#7aa8ff',at:11,st:[['d','',['bat','gate'],[]],['d','nail',['bat','gear'],['flip']],['o','xbow',['clam','bat'],['tide']],['n','rock',['drum','bat'],[]],['b','',['bat','clam'],['flip']]]},
{k:'debt',god:'gdebt',nm:'장부',ld:'초승달 관측소',c:'#9a7ae0',at:16,st:[['d','',['thief','gate'],[]],['d','fire',['thief','lamp'],[]],['o','moat',['rope','thief'],['bell']],['d','lane',['twin','thief'],[]],['b','',['thief','lamp'],['bell']]]},
{k:'face',god:'gface',nm:'얼굴',ld:'거울 뜰',c:'#d0a0c0',at:21,st:[['d','',['twin','gate'],[]],['n','shade',['twin','lamp'],[]],['o','seal',['rope','twin'],['flip']],['d','nail',['mole','twin'],[]],['b','',['twin','lamp'],['flip']]]}];
export const seatOf=k=>SEATS.find(s=>s.k==k),NB=5;
export const ended=G=>G.i>=K.N||G.lap>0;
/* 여섯 자리 상태: d 엔딩 본 날 · c 자리마다 이긴 싸움 수 · k 맡은 자리 · t 마지막으로 고른 곳 */
export function state(G){if(!ended(G))return null;const d=K.sync(G);if(!G.sx||typeof G.sx!='object'||Array.isArray(G.sx))G.sx={d:d.day,c:[0,0,0,0,0,0],k:null,nw:0};const x=G.sx,n=v=>Number.isFinite(v)&&v>=0;
 /* 깨진 칸은 처음 모습으로 */if(!Array.isArray(x.c)||x.c.length!=6||x.c.some(c=>!n(c)||c>5))x.c=[0,0,0,0,0,0];if(!Number.isFinite(x.d)||x.d>d.day)x.d=d.day;if(!n(x.nw))x.nw=0;if(x.k&&!SEATS.some((s,a)=>s.k==x.k&&x.c[a]>=5))x.k=null;if(x.t&&!x.t.w&&!SEATS[x.t.a])x.t=null;
 if(!x.w||typeof x.w!='object'||x.w.w!=d.week||!n(x.w.n))x.w={w:d.week,n:0,bt:x.w?Math.max(+x.w.bt||0,+x.w.n||0):0};return x}
export const openIn=(G,a)=>{const x=state(G);return x?Math.max(0,SEATS[a].at-(K.sync(G).day-x.d)):99},isOpen=(G,a)=>openIn(G,a)<=0,done=(G,a)=>!!G.sx&&G.sx.c[a]>=NB;
export const wins=G=>G.sx?G.sx.c.filter(c=>c>=NB).length:0;
/* 새로 열렸는데 아직 안 가 본 자리 */export const fresh=G=>{const x=state(G);return x?SEATS.findIndex((s,a)=>isOpen(G,a)&&!x.c[a]&&!((x.nw>>a)&1)):-1};
const MUL=[.8,.84,.88,.92,.96,1],ST=[.82,.92,.95,1,1],base=(a,s)=>({i:SIX,r:3,s,rw:K.RW[a%4],lk:a%4,lap:0,dn:1});
/* 자리의 싸움 */export function enter(G,a,s){const x=state(G),q=SEATS[a],[k,u,sp,env]=q.st[s],b=k=='b';K.setSix({...base(a,s),six:{a,s},law:[q.k],seat:a,k,u,sp,env,bb:b?q.god:undefined,mb:s==3?'boss':undefined,du:b?46:s?50:42,gm:k=='o'?Math.round(104*(u=='seal'?.62:1)):undefined,hp:MUL[a]*ST[s]*(1-.08*Math.min(5,(x.ls||0)))*(HPX[q.k]||1)*(b?1.25:UH[u]||1),dmg:.9*(1-.07*Math.min(5,x.ls||0))});x.t={a,s};return SIX}
/* 상황마다 단단함을 맞춤 */const UH={'':1.3,link:1.6,shade:1.45,nail:.84,moat:.92,xbow:.76,seal:1.12,wheel:1.3,fire:1.3,rock:.88,lane:.95};
/* 법마다 힘의 크기가 달라 적 체력을 맞춤 */const HPX=Object.fromEntries((globalThis.process?.env?.HPX||'1.95,1.25,1.5,1.2,1.28,1.2').split(',').map((v,i)=>[SEATS[i].k,+v]));
/* ── 겹치는 자리: 이긴 자리가 둘이면 열림. 한 주에 한 조합, 단마다 싸움이 바뀜 ── */
const rng=s=>{let r=s%2147483646+1;for(let i=0;i<5;i++)r=r*16807%2147483647;return()=>(r=r*16807%2147483647,(r&1048575)/1048576)};
export const pairOf=G=>{const x=state(G),O=SEATS.map((s,a)=>a).filter(a=>done(G,a));if(O.length<2)return null;const P=[];for(let i=0;i<O.length;i++)for(let j=i+1;j<O.length;j++)P.push([O[i],O[j]]);return x.w.p||(x.w.p=P[x.w.w%P.length])};
const WU={d:['','nail','lane','link'],n:['','shade','fire'],o:['moat','wheel','seal','xbow']},WS=['gate','gear','clam','bat','drum','mole','twin','thief','lamp','rope'];
export function week(G){const p=pairOf(G);if(!p)return null;const x=G.sx,n=x.w.n+1,R=rng(x.w.w*131+n*17),k=n%5==0?'b':['d','o','n','d'][n%4],u=k=='b'?'':WU[k][Math.floor(R()*WU[k].length)],sp=[];while(sp.length<2+(n>8)){const q=WS[Math.floor(R()*(n>4?10:5))];if(!sp.includes(q)&&!(q=='bat'&&k=='o'))sp.push(q)}
 return{n,p,k,u,sp,env:n>3?[['bell','tide','titan','flip'][Math.floor(R()*4)]]:[],gd:p[n%10==0?1:0],land:p[n%2]}}
export function enterWeek(G){const d=week(G),x=G.sx;K.setSix({...base(d.land,0),six:{w:d.n},law:d.p.map(a=>SEATS[a].k),seat:d.land,k:d.k,u:d.u,sp:d.sp,env:d.env,bb:d.k=='b'?SEATS[d.gd].god:undefined,mb:undefined,du:d.k=='b'?42:44,gm:d.k=='o'?Math.round(96*(d.u=='seal'?.62:1)):undefined,hp:Math.pow(1.11,d.n-1)*(1-.08*Math.min(4,x.w.ls||0)),dmg:.85*Math.pow(1.03,d.n-1)});x.t={w:1};return SIX}
export const WM=[[2,'gold',4],[4,'box'],[6,'gold',8],[9,'box'],[12,'gold',16],[16,'box'],[20,'gold',32]];
export const prime=G=>{const x=state(G),t=x&&x.t;if(!t)return enter(G,0,0);return t.w&&pairOf(G)?enterWeek(G):enter(G,t.a||0,Math.min(NB-1,t.s||0))};
const unit=G=>K.gold(SIX,'d',2,true,0);
/* 이기고 난 뒤: 돌려주는 L 은 선물 화면 목록 */
export function pass(G,win){const x=state(G),t=x.t,L=[];if(t.w){if(!win){x.w.ls=(x.w.ls||0)+1;return{L}}x.w.ls=0;x.w.n++;const m=WM.find(m=>m[0]==x.w.n);if(m){const b=m[1]=='box'?K.boxOf(G):null;if(b)L.push(b);else{const n=unit(G)*(m[2]||12);G.g+=n;L.push({t:'coin',n})}}return{L,wk:x.w.n}}
 if(!win){x.ls=(x.ls||0)+1;return{L}}x.ls=0;const nw=t.s>=x.c[t.a];if(nw)x.c[t.a]=t.s+1;if(nw&&t.s==NB-1){const b=K.boxOf(G);if(b)L.push(b);else{const n=unit(G)*14;G.g+=n;L.push({t:'coin',n})}}return{L,nw,a:t.a,s:t.s,end:nw&&t.s==NB-1}}
/* 맡기: 한 번에 하나, 언제든 바꿈 */export const HOLD={sea:['크게 접으면 물결이 모두 밀어냄','성벽 체력 -10%'],year:['위험할 때 한 번, 적이 모두 얼어붙음','영웅 스킬 준비 +15%'],grow:['영웅이 잡을수록 강해짐 (최대 +60%)','처음 영웅 피해 -15%'],bolt:['탑의 힘을 쓰면 벼락 다섯이 떨어짐','탑 준비 +12%'],debt:['준비 안 된 큰 힘을 판마다 세 번 바로 씀','쓸 때마다 성벽 -4%'],face:['거울 병사 넷이 계속 뛰어나옴','병사 힘 -20%']};
export const hold=(G,k)=>{const a=SEATS.findIndex(s=>s.k==k);if(!done(G,a))return false;G.sx.k=G.sx.k==k?null:k;return true};
