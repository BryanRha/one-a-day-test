// 하늘 계단: 층마다 다른 싸움을 잇달아 오르는 길. 문을 골라 카드를 쌓고, 체력은 다음 층으로 이어짐. 규칙만(화면은 towerview.js)
import*as K from'./camp.js?v=a3fcbd38';
const{TOWER}=K,SIEGE=['moat','wheel','seal','xbow','bob'],RUSH=['cart','sack','deer'],BOSSU=['dive','pull'];
/* 층별 힘: [첫 층, 층마다, 굽이] · 험한 문 · 대장 */const P=(globalThis.process?.env?.TW||'.55,.09,4.5,1.22,.3,.95,.07').split(',').map(Number);
const rng=s=>{let r=s%2147483646+1;for(let i=0;i<5;i++)r=r*16807%2147483647;return()=>(r=r*16807%2147483647,(r&1048575)/1048576)};
/* 이제까지 만난 상황만 나옴 */const met=()=>[...new Set(K.metU())];
export const LIVES=3;export const fresh=G=>({f:1,w:1,c:{},ht:null,l:[],lv:LIVES,s:1+Math.floor(Math.random()*1e9),g:0,k:0,d:null,p:-1});
/* 문 안: 상황 · 땅 · 적 · 하늘 규칙 · 선물 */
function room(u,f,R,hard){const k=u=='pull'||u=='dive'?'b':RUSH.includes(u)?'r':u=='king'?'g':SIEGE.includes(u)?'o':R()<.16&&f>2?'n':'d',E=['gate','bomb','bat','gear','clam',...(f>3?['drum','mole','thief']:[]),...(f>7?['lamp','rope','twin']:[])],n=k=='r'?0:1+(f>4)+(f>11)+(hard&&f>7?1:0),s=[];while(s.length<Math.min(3,n)){const q=E[Math.floor(R()*E.length)];if(!s.includes(q)&&!(q=='bat'&&k!='d'&&k!='n'))s.push(q)}
 const A=['bell','tide','titan','flip'],e=[];for(let i=0;i<(k=='r'?0:f>14?2:f>5?1:0);i++){const q=A[Math.floor(R()*4)];if(!e.includes(q))e.push(q)}return{u:u=='king'?['wheel','xbow','seal'][Math.floor(R()*3)]:u,k,lk:Math.floor(R()*4),s,e,h:hard?1:0}}
export function doors(G,t){const f=t.f,R=rng(t.s+f*7919),M=met();if(f%5==0){const q=f/5-1,cyc=K.LAP||G.i>=36?['pull','king','dive']:['dive','king'],d=room(cyc[q%cyc.length],f,R,0);d.g='boss';if(d.u=='pull')d.bb=K.STARS[Math.floor(R()*4)];else d.mb=['btime','bwave','bgiant','bgrav'][d.lk];return[d]}
 const A=M.filter(u=>!BOSSU.includes(u)&&!t.l.includes(u)),pick=F=>{const L=A.filter(F);if(!L.length)return null;const u=L[Math.floor(R()*L.length)];A.splice(A.indexOf(u),1);return u};
 /* 방어전 하나 · 공성전 하나 · 나머지 하나는 아무거나 */const U=[pick(u=>!SIEGE.includes(u)&&!RUSH.includes(u)),pick(u=>SIEGE.includes(u)),f>2&&R()<.4?pick(u=>RUSH.includes(u)):pick(u=>!RUSH.includes(u))].filter(Boolean);for(let i=U.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[U[i],U[j]]=[U[j],U[i]]}
 const fight=U.map((u,i)=>i).filter(i=>!RUSH.includes(U[i])),hard=f>2&&R()<.62?fight[Math.floor(R()*fight.length)]:-1,S=K.SETS.filter(s=>s.L.filter(k=>G.cs.includes(k)).length>1),sets=[...(S.length?S:K.SETS)].sort(()=>R()-.5);
 const D=U.map((u,i)=>{const d=room(u,f,R,i==hard);if(RUSH.includes(u))d.g='gold';else{d.g=i==hard?'two':'card';d.q=sets[i%sets.length].k}return d});
 /* 다쳤으면 쉬어 갈 문을 하나. 카드 문은 적어도 하나 남김 */const C=D.filter(d=>d.g=='card');if(t.w<.75&&C.length>1&&R()<(t.w<.45?1:.6))C[Math.floor(R()*C.length)].g='heal';return D}
/* 지금 계단. 없으면 첫 층부터 */export function state(G){const t=G.tw||=fresh(G);if(!t.d)t.d=doors(G,t);const w=K.sync(G).week;if(!G.tk||G.tk.w!=w)G.tk={w,b:0};return t}
/* 고른 문을 싸움으로 */export function enter(G,i){const t=state(G),d=t.d[i],f=t.f;t.p=i;const r=Math.min(3,Math.floor(f/6));const sg=d.k=='o'||d.k=='g';
 K.setTower({i:TOWER,tw:f,k:d.k,u:d.u,env:d.e,sp:d.s,r,lk:d.lk,s:0,rw:K.RW[d.lk],mb:d.mb,bb:d.bb,hard:d.h,lap:0,du:d.k=='b'?30:24+Math.min(12,f*.6),dn:.72+Math.min(.6,f*.024),gm:sg?Math.round((d.k=='g'?1.35:1)*({seal:22,xbow:24,moat:32,wheel:34}[d.u]||38)+f*.6):undefined,bh:P[4]*(1+f*.012)*(d.u=='pull'?.65:1),/* 처음에는 약하게, 갈수록 빠르게 세짐 */hp:(P[0]+P[1]*f+Math.pow(f/14,3)*P[2])*(d.h?P[3]:1)*(1-.12*(t.tr||0)),dmg:(P[5]+f*P[6])*(sg?.8:1)*(1-.1*(t.tr||0)),c:t.c,w:t.w,ht:t.ht});return TOWER}
/* 지난 저장에서 이어 싸울 때 */export const prime=(G,i)=>{if(i==TOWER){const t=state(G);enter(G,t.p>=0&&t.p<t.d.length?t.p:0)}};
/* 이번 주 보상: [층, 종류] */export const MILE=[[5,'gold',3],[10,'box'],[15,'gold',7],[20,'box'],[25,'gold',14],[30,'box'],[40,'gold',30]];
export const nextMile=G=>MILE.find(m=>m[0]>(G.tk?.b||0));
const unit=G=>K.gold(TOWER,'d',2,true,0);
export const coin=(G,f,g)=>Math.round(unit(G)*(.26+f*.012)*(g=='gold'?3:g=='boss'?2:1)/5)*5;
/* 한 층을 지남. ok=0 이면 할 일을 놓친 것: 선물 없이, 조금 다친 채로 */
export function pass(G,S,ok=1){const t=G.tw,d=t.d[t.p],f=t.f,L=[];t.w=Math.min(1,Math.max(.01,S.sg?S.ram.hp/S.ram.mx:S.wall/S.wmx));if(!ok&&d.k!='r')t.w=Math.max(.08,t.w-.2);if(ok)t.w=Math.min(1,t.w+(d.g=='heal'?.4:d.g=='boss'?.3:0));t.c={...S.c};t.ht=S.heart;t.k+=S.kill;const c=Math.round(coin(G,f,ok?d.g:'')*(1+S.gb)*S.m.gold);t.g+=c;G.g+=c;G.tb=Math.max(G.tb||0,f);
 for(const m of MILE)if(f>=m[0]&&G.tk.b<m[0]){const b=m[1]=='box'?K.boxOf(G):null;if(b)L.push({...b,fl:m[0]});else{const n=unit(G)*(m[2]||12);G.g+=n;L.push({t:'coin',n,fl:m[0]})}}G.tk.b=Math.max(G.tk.b,f);
 t.l=[...t.l,d.u].slice(-3);t.f++;t.p=-1;t.tr=0;t.d=null;t.d=doors(G,t);return{L,c,f}}
/* 등불 하나를 잃고 같은 층에 다시 섬. 다른 문을 골라도 됨 */export function stumble(G,S){const t=G.tw;t.lv--;t.k+=S.kill;if(t.lv<1)return 0;t.w=Math.max(.7,t.w);t.p=-1;/* 같은 층에 다시 서면 적이 조금 누그러짐 */t.tr=(t.tr||0)+1;return t.lv}
/* 무너짐: 계단을 비우고 결과를 돌려줌 */
export function fall(G,S){const t=G.tw,r={f:t.f,past:t.f-1,g:t.g,k:t.k+S.kill,c:{...S.c},best:G.tb||0,nw:t.f-1>0&&t.f-1>=(G.tb||0)&&t.f-1>(G.tp||0)};G.tp=Math.max(G.tp||0,t.f-1);G.tw=null;return r}
/* 이긴 뒤 받을 카드: 색이 정해진 문은 그 색에서 */export const gifts=d=>d.g=='card'?[d.q]:d.g=='two'?[d.q,null]:d.g=='boss'?[null,null]:[];
