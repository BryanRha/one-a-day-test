import{CARD,FUSE,SETS,PAIR,DUO}from'./camp.js?v=6cc9ed16';import PWR,{PCD,PST}from'./power.js?v=6cc9ed16';import FIELD,{LX}from'./field.js?v=6cc9ed16';
// 방어전(땅 접기) · 공성전(탑 뽑기) 규칙 (그림 없이도 돌아감 → tools/bot.mjs 로 여러 판 시험)
export const W=390,LB=470,FAR=272,TOP=206,GATE=574;
export const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lp=(a,b,t)=>a+(b-a)*t,sc=y=>lp(.5,1.06,cl((y-TOP)/(GATE-TOP),0,1.15));
export const EN={tur:{hp:34,sp:40,hit:3,at:1.1,r:15},gate:{hp:125,sp:28,hit:8,at:1.7,r:25},bomb:{hp:20,sp:60,hit:9,at:.5,r:14},bat:{hp:20,sp:40,hit:3,at:1.2,r:14,fly:1},boss:{hp:900,sp:19,hit:15,at:2.6,r:52,boss:1},
/* 구르는 톱니 · 조개 방패병(칼 · 화살을 막음) · 북 치는 종탑(둘레를 빠르게) · 등불 유령(둘레를 되살림) */gear:{hp:46,sp:88,hit:7,at:.5,r:17,roll:1},clam:{hp:95,sp:27,hit:6,at:1.4,r:23,arm:.3},drum:{hp:95,sp:27,hit:4,at:1.5,r:21},lamp:{hp:60,sp:29,hit:4,at:1.4,r:18},/* 쇠말뚝 · 봉인 사제 · 공물 수레: 걸어오지 않음 */stake:{hp:62,sp:0,hit:0,at:9,r:17,pr:1},priest:{hp:80,sp:0,hit:0,at:9,r:18,pr:1},cart:{hp:88,sp:0,hit:0,at:9,r:30,pr:1},
/* 성마다 다른 대장: ab 초마다 기술 */btime:{hp:1180,sp:16,hit:12,at:2.4,r:50,boss:1,ab:8.5},bwave:{hp:1900,sp:14,hit:15,at:2.8,r:54,boss:1,ab:9},bgiant:{hp:1900,sp:15,hit:18,at:2.6,r:52,boss:1,ab:8},bgrav:{hp:2000,sp:16,hit:16,at:2.4,r:46,boss:1,ab:8.5},
/* 굴꾼(땅속으로 지나감) · 빚줄꾼(영웅을 줄로 끌어감) · 두 겹 병사(보통 공격에 쓰러지면 둘로) · 자루지기(성벽 돌을 훔쳐 되돌아감) */mole:{hp:72,sp:34,hit:7,at:1.3,r:20},rope:{hp:80,sp:30,hit:5,at:1.3,r:18},twin:{hp:105,sp:29,hit:6,at:1.3,r:21},thief:{hp:44,sp:74,hit:0,at:9,r:15},
/* 별 대장 넷 */bjar:{hp:2000,sp:14,hit:14,at:2.6,r:48,boss:1,ab:8},bcoin:{hp:2200,sp:12,hit:18,at:2.8,r:54,boss:1,ab:8.5},bdoor:{hp:2100,sp:16,hit:15,at:2.4,r:50,boss:1,ab:9},bseat:{hp:2400,sp:13,hit:20,at:2.8,r:54,boss:1,ab:7.5}};
export const CD={...PCD,fold:11,time:24,ice:9,wave:15,giant:22,grav:18,storm:16,star:19,mirror:20,hand:6.5};
/* 영웅: 체력 · 스킬 준비 초 · 공격 간격 · 한 대 · 한 번에 몇 · 닿는 거리 */
export const HERO={key:{hp:130,cd:14,at:.5,d:15,n:4,r:62},kite:{hp:90,cd:13,at:.42,d:14,n:2,r:215},tail:{hp:115,cd:14,at:.78,d:30,n:3,r:74},shep:{hp:175,cd:13,at:.72,d:27,n:4,r:80},mason:{hp:150,cd:13,at:.62,d:24,n:3,r:68}};
/* [초, 종류, 몇, 가운데 x, 퍼짐]: 싸움 종류와 나오는 적에 맞춰 파도를 짬. 작은 파도 셋 뒤에 큰 파도 하나 */
/* 별밤: 대장이 둘씩 나오니 하나하나는 덜 질기게, 대신 모두 빨라짐 */const[BH,SP]=(globalThis.process?.env?.BS||'.42,1.14').split(',').map(Number);
const CNT={gate:2,bomb:6,bat:5,gear:5,clam:3,drum:1,lamp:2,mole:3,rope:2,twin:3,thief:3};
function planOf(n,rnd){const P=[],i=n.i,D=(n.sw?1.5:1)*(n.lap?1.12:Math.min(1.12,.62+i*.055)),X=()=>195+(rnd()-.5)*90;
 if(n.k=='o'||n.k=='g'){for(let t=.6,j=0;t<170;t+=3.3,j++){P.push([t,'tur',Math.min(15,Math.round((6+t/8)*D)),195,130]);const k=n.sp[j%n.sp.length];if(j%2==1&&k)P.push([t+1.2,k,Math.max(1,Math.round(CNT[k]*.75+t/50)),X(),110])}return P}
 if(n.k=='r'){for(let t=.3,j=0;t<30;t+=1.9,j++){P.push([t,'tur',Math.round(11+j*.5),X(),130]);if(j%3==2)P.push([t+.8,'gate',2,X(),110])}return P}
 const inf=n.k=='e',dur=inf?1200:n.lap?(n.k=='b'?50:54):i==0?30:i==1?40:n.k=='b'?50:54;let j=0;for(let t=.3;t<dur;t+=2.55,j++){const big=j%4==3,g=inf?1+t/160:1;P.push([t,'tur',Math.round((big?17:8.5)*D*g+(i==0?0:t/16)*(inf?0:1)),X(),big?150:105]);const k=n.sp[Math.floor(j/2)%Math.max(1,n.sp.length)];if(j%2==1&&k&&(i>0||t>14))P.push([t+1.1,k,Math.max(1,Math.round(CNT[k]*D*((n.k=='n'||n.k=='x')&&k=='bat'?1.5:1)*Math.min(g,2.2))),X(),120])}
 if(inf)for(let t=45,q=0;t<dur;t+=45,q++)P.push([t,['boss','btime','bwave','bgiant','bgrav',...(n.lap?['bjar','bcoin','bdoor','bseat']:[])][q%(n.lap?9:5)],1,195,0]);else if(n.k=='x')P.push([20,n.mb,1,195,0],[40,n.b2,1,195,0]);else if(n.k=='b'){P.push([9,n.bb||['btime','bwave','bgiant','bgrav'][n.r],1,195,0]);if(n.b2)P.push([24,n.b2,1,195,0])}else if((i>3||n.lap)&&n.k=='d')P.push([38,n.mb,1,195,0]);
 return P.sort((a,b)=>a[0]-b[0])}
/* 전장 넓이: 적이 나오는 줄 · 우리 편이 갈 수 있는 위아래 */const AR={d:{top:TOP,lo:404,hi:560,bk:572},s:{top:428,lo:448,hi:640,bk:660}};
export const TWX=[[58,292],[118,284],[272,284],[332,292]],KING=[195,304];
export function make(o){const n=o.node,hero=o.hero,m=o.m,H=HERO[hero];let r=o.seed||7;const S={o,node:n,m,hero,nb:[],dolls:[],air:[],rain:null,rnd:()=>(r=r*16807%2147483647,(r&1048575)/1048576),t:0,pi:0,sg:o.sg?1:0,ar:o.sg?AR.s:n.u=='deer'?{...AR.d,lo:288}:AR.d,hpm:o.hpm,dm:o.dm,tl:m.tl,giant:null,q:[],en:[],id:1,wall:100*m.wall,wmx:100*m.wall,hist:[],hn:0,kill:0,ph:'play',ev:[],cd:{fold:5.5,time:9,ice:3,wave:6,hero:4,giant:7,grav:8,hand:2.5,storm:5,star:7,mirror:8,...PST},pws:o.pws||['fold'],al:[...(o.al||[])],mk:{},fold:{st:'idle',p:0,v:0,pull:0,t:0,n:0},shots:[],arT:0,lastFold:0,best:0,pt:0,
 /* 카드 · 떨어지는 것 · 터지는 것 · 남는 땅 */c:{},st_:{},pick:null,pn:0,re:m.re,heart:m.heart,fall:[],bq:[],zn:[],herd:[],an:0,vt:1,gb:0,rush:n.k=='r',env:n.env,et:9,ei:0,haste:0,wet:0,flip:0,
 cmd:{x:195,y:520,tx:195,ty:520,d:'b',f:1,hp:H.hp*m.hp,mx:H.hp*m.hp,at:0,sw:0,down:0,mv:0},sq:[]};
 F.init(S);S.plan=F.plan(n,planOf(n,S.rnd),S.rnd).sort((a,b)=>a[0]-b[0]);S.total=S.plan.reduce((a,p)=>a+p[2],0);S.pk=S.u=='bell'||S.u=='dive'||S.u=='pull'?[8,38,80,130]:n.k=='e'?[10,40,90,160,250,360,500,660,840,1040,1300,1600,2000]:S.sg?(n.ft?[5,20,45,80]:n.k=='o'?[5,20]:[5,20,40,62]):S.rush?[14,60]:(n.i==0&&!n.lap?[.16,.55]:[.07,.28,.52,.78]).map(q=>Math.round(q*S.total));
 for(let i=0;i<m.soln;i++)addSol(S,i);
 if(S.sg){S.cmd.y=S.cmd.ty=628;for(const q of S.sq)q.y=640;S.gmx=n.gm||Math.round((n.k=='o'?60:100+n.r*8)*(S.u=='seal'&&n.r>1?.56:1));S.gate=n.gh??S.gmx;S.ram={ram:1,x:195,y:600,hp:360*m.wall,mx:360*m.wall,at:1,sw:0,down:0};S.tws=TWX.map(([x,y],i)=>({i,x,y,on:1,p:0,at:1.2+i*.6}));S.king={x:KING[0],y:KING[1],on:1,p:0,king:1};S.hand={st:'idle',v:0,t:0,x:195,y:300,tx:195,ty:300,tw:null,n:0};S.esh=[];S.open=0}if(m.free)offer(S);return S}
function addSol(S,i){const h=(S.sg?70:46)*S.m.sol;S.sq.push({i,x:120+(i%6)*30,y:S.sg?640:545,hp:h,mx:h,at:S.rnd(),sw:0,down:0,d:'b',f:1,mv:0,w:S.rnd()*6})}
const C=(S,k)=>S.c[k]||0,fm=S=>S.m.fold*(1+.4*C(S,'anvil')),pw=S=>(S.m.fold+S.m.dmg)/2,alive=e=>!e.dead&&e.st!='fling';
/* ── 카드: 합체할 수 있으면 반드시 나오고, 나머지는 섞어서 ── */
export function offer(S){const n=S.m.cards,o=[];for(const k in FUSE)if(!S.c[k]&&S.c[FUSE[k][3]]&&S.c[FUSE[k][4]]&&o.length<2)o.push(k);
 const P=S.o.pool.filter(k=>CARD[k]&&C(S,k)<3&&!(S.sg&&k=='thorn')&&!(k=='mend'&&!S.kill)&&!(S.rush&&['thorn','mend','shield'].includes(k)));while(o.length<n&&P.length){/* 가진 카드의 짝은 조금 더 잘 나옴 */const w=P.map(k=>1+C(S,k)*.6+Object.values(FUSE).some(f=>(f[3]==k&&S.c[f[4]])||(f[4]==k&&S.c[f[3]]))*1.1);let q=S.rnd()*w.reduce((a,b)=>a+b,0),i=0;while((q-=w[i])>0&&i<P.length-1)i++;o.push(P.splice(i,1)[0])}
 if(!o.length)return;S.pick=o;ev(S,'pick')}
export const setN=(S,g)=>g.L.reduce((a,k)=>a+C(S,k),0);
export function reroll(S){if(S.re>0&&S.pick){S.re--;S.pick=null;offer(S)}}
export function choose(S,k){if(!S.pick||!S.pick.includes(k))return;S.pick=null;S.c[k]=C(S,k)+1;S.pn++;ev(S,'card',{k2:k});const g=SETS.find(q=>q.L.includes(k));if(g){const q=setN(S,g);if(q>=3&&!S.st_[g.k]){S.st_[g.k]=1;ev(S,'set',{k2:g.k})}}
 if(k=='more')for(let i=0;i<2;i++)addSol(S,S.sq.length);if(k=='mend'){if(S.sg)S.ram.hp=Math.min(S.ram.mx,S.ram.hp+S.ram.mx*.25);else S.wall=Math.min(S.wmx,S.wall+S.wmx*.25)}if(k=='gold')S.gb+=.25;
 if(k=='quick'){if(S.sg)S.cd.hand*=.6;else S.cd.fold*=.6}}

export const onLand=(S,e)=>!S.sg&&!e.fly&&!e.up&&F.inLane(S,e)&&!(S.flip>0&&!e.bs)&&!(e.flo>0)&&e.st!='fling'&&e.y>FAR-4&&e.y<LB+4;
export const landCount=S=>S.en.reduce((a,e)=>a+(onLand(S,e)?1:0),0);
const ev=(S,k,o={})=>S.ev.push({k,...o});
const MEL={arrow:1,cmd:1,sol:1,doll:1},SMALL={...MEL,burn:1,fire:1,thorn:1,air:1,boom:1};
export function hurt(S,e,d,o={}){if(e.dead||e.und&&(MEL[o.by]||o.by=='hero'||o.by=='air'))return;const c=EN[e.k];d=F.dmg(S,e,d,o.by);/* 조개껍질 · 웅크린 대장: 칼과 화살을 막음. 얼거나 어지러우면 열림 */if((c.arm||e.shell>0)&&MEL[o.by]&&!(e.ice>0||e.st2>0||e.lock>0)){d*=c.arm||.3;if(S.rnd()<.12)ev(S,'block',{x:e.x,y:e.y})}
 e.hp-=d;e.fl=.12;const x=C(S,'exec');if(x&&e.hp>0&&e.hp<e.mx*(e.bs?.03*x:.08+.07*x)){e.hp=0;ev(S,'exec',{x:e.x,y:e.y})}if(!o.q)ev(S,'dmg',{x:e.x,y:e.y,d:Math.round(d),e,big:o.big});if(e.hp<=0){e.dead=1;S.kill++;ev(S,'die',{e,x:e.x,y:e.y,by:o.by,k2:e.k});if(e.k=='twin'&&SMALL[o.by]){S.nb.push(e);e.dt=.25;ev(S,'split',{x:e.x,y:e.y})}if(e.k=='thief'&&e.got){heal(S,8);ev(S,'thiefback',{x:e.x,y:e.y})}if(S.st_.hero&&(o.by=='cmd'||o.by=='hero'))S.cd.hero=Math.max(0,S.cd.hero-.6);if(e.bs)ev(S,'bossdie',{e,x:e.x,y:e.y});
  if(e.big)S.bq.push({x:e.x,y:e.y,r:105,d:120*S.hpm,t:.25,k:'fallen'});const b=C(S,'boom');if(b&&S.bq.length<24&&S.rnd()<.12+.1*b)S.bq.push({x:e.x,y:e.y,r:50,d:(20+12*b)*pw(S),t:.09,k:'boom'});
  if(S.c.soul&&e.burn>0){for(const q of S.en)if(alive(q)&&Math.hypot(q.x-e.x,q.y-e.y)<72)q.burn=3;heal(S,.5)}if(S.c.snow&&e.ice>0&&S.bq.length<24)S.bq.push({x:e.x,y:e.y,r:64,d:34*pw(S),t:.08,k:'snow'})}}
const heal=(S,v)=>{if(S.sg)S.ram.hp=Math.min(S.ram.mx,S.ram.hp+v*3.6);else S.wall=Math.min(S.wmx,S.wall+v)};
/* 벼락: 앞선 적부터 */function bolts(S,n,d,st=0){const A=S.en.filter(alive);for(let i=0;i<n&&A.length;i++){const e=A.splice(Math.floor(S.rnd()*A.length),1)[0];hurt(S,e,d*(e.bs?.7:1),{by:'bolt',q:!e.bs});if(st&&!e.dead){e.st2=Math.max(e.st2||0,e.bs?.3:st);if(e.bs)cut(S,e)}ev(S,'bolt',{x:e.x,y:e.y})}}
/* 접기 · 내려치기 뒤에 붙는 카드 힘 */function after(S,x,y,rx,ry,n){const b=C(S,'bolt');if(b)bolts(S,2+2*b,(38+12*b)*pw(S));const f=C(S,'fire');if(f)S.zn.push({x,y,rx,ry,t:5,l:5,k:'fire',d:(9+9*f)*pw(S)});
 const z=C(S,'frost');if(z){ev(S,'frost',{x,y,rx,ry});for(const e of S.en)if(alive(e)&&!e.fly&&Math.abs(e.x-x)<rx+16&&Math.abs(e.y-y)<ry+44)e.ice=e.bs?.8:1.3+.7*z}
 const h=C(S,'shard');if(h)for(let i=0;i<Math.min(12,n);i++)drops(S,'shard',.35+i*.05,(14+13*h)*pw(S),32);
 if(S.skb){S.skb=0;bolts(S,8,60*pw(S));ev(S,'skb')}if(S.hero=='shep')for(let i=0;i<Math.min(9,Math.ceil(n/2)+(n?1:0));i++)drops(S,'sheep',.55+i*.11,30*S.m.skp,46);
 if(S.c.twice&&n>=(S.sg?4:8)){S.cd[S.sg?'hand':'fold']=1.1;ev(S,'again')}}
/* 새 탑 셋의 힘: 벼락 수 · 피해 · 멈춤 / 별 수 · 피해 · 넓이 / 거울 병사 수 · 힘 */const NT=(globalThis.process?.env?.NT||'26,170,3,9,54,71,10,2').split(',').map(Number);
function drops(S,k,t,d,r){const A=S.en.filter(alive);const e=A.length?A[Math.floor(S.rnd()*A.length)]:null;if(!e)return;S.fall.push({k,x:e.x,y:e.y,e,t,l:t,d,r})}
function blast(S,x,y,r,d,by,o={}){for(const e of S.en)if(alive(e)&&Math.hypot(e.x-x,(e.y-y)*1.25)<r*(e.bs?1.4:1)){hurt(S,e,d*(e.bs?.8:1),{by,q:1,...o});if(by=='snow'&&!e.dead)e.ice=Math.max(e.ice||0,1.1)}}
/* ── 땅 접기: 잡기 → 끌어올리기 → 꺾기 → 내려치기 ── */
export function grab(S){if(S.sg||!F.canFold(S)||!S.pws.includes('fold')||S.sky||S.ph!='play'||S.cd.fold>0||S.fold.st!='idle')return false;S.fold.st='grab';S.fold.t=0;S.fold.pull=0;ev(S,'grab');const g=C(S,'magnet');if(g)for(const e of S.en)if(alive(e)&&!e.fly&&!e.bs){if(e.y<=FAR-4){e.pu=FAR+8+S.rnd()*24;e.pt=.5}else if(e.y>=LB+4&&e.y<LB+30*g){e.pu=LB-10;e.pt=.5}}return true}
export function pull(S,v,x){if(S.fold.st=='grab'){S.fold.pull=cl(v);F.aim(S,x)}}
export function drop(S,tap){const f=S.fold;if(f.st!='grab')return;if(tap||f.p>.34||f.pull>.45){f.st='up';f.t=0}else f.st='back'}
function snap(S,re){const f=S.fold;if(!re){f.n=0;f.re=0;f.brk=0;S.mk.fold=S.t}ev(S,re?'resnap':'snap');let ai=0;const FL=[];for(const e of S.en){if(!onLand(S,e)&&!(S.wet>0&&alive(e)&&!e.fly&&!(e.flo>0)&&!(S.flip>0)))continue;const v=cl((LB-e.y)/(LB-FAR)),big=e.bs,fz=e.ice>0?2:1,d=(big?(re?50:150):lp(40,110,v))*fz*fm(S)*(S.wet>0?1.5:1)*(1+(f.chg||0))*(e.und?1.5:1);cut(S,e);if(e.und){e.und=0;e.pop=1;ev(S,'molepop',{x:e.x,y:e.y})}if(e.ice>0){ev(S,'shatter',{x:e.x,y:e.y});e.ice=0}const kill=e.hp<=d;hurt(S,e,d,{by:'fold',big:1});if(kill){f.n++;e.gone=1}else e.st2=1.6;
  const s=S.rnd();e.st='fling';e.ft=0;e.v0=v;e.fx=(e.x-W/2)*lp(1.2,2.6,s)+(S.rnd()-.5)*90;e.fy=-lp(210,470,S.rnd()*.6+v*.4);e.rv=(S.rnd()-.5)*16;e.cam=s<.3?1:0;e.back=e.y;if(big&&!kill){e.fy=-120;e.fx=0;e.rv=0;e.cam=0}else FL.push(e);
  /* 연 궁수: 날아간 적을 공중에서 한 번 더 맞힘 */if(S.hero=='kite'&&ai<9)S.air.push({e,t:.16+ai++*.05})}
 if(!re)F.snap(S,FL);if(!re&&!S.sky&&S.pws.includes('skyfall')&&S.t-(S.mk.skyfall??-99)<6)B.power(S,'skyfall',[],.55);if(!re)f.n0=f.n;S.lastFold=f.n;S.best=Math.max(S.best,f.n)}
function foldStep(S,dt){const f=S.fold;f.t+=dt;if(f.st=='idle'){f.p=0;return}
 if(f.st=='grab'){const sw=S.u=='lane'&&S.f.lw!=null&&S.f.lw!=S.f.ln,g=sw?0:f.pull*.9;f.v+=((g-f.p)*(sw?700:190)-f.v*(sw?44:20))*dt;f.p+=f.v*dt;if(sw&&f.p<.12)S.f.ln=S.f.lw;if(S.st_.land&&f.p>.5)f.chg=Math.min(1,(f.chg||0)+dt/1.5);if(!sw&&f.pull>=.985&&(S.u!='lane'||f.p>.5)&&(!S.st_.land||f.chg>=1)){f.st='up';f.t=0}if(f.t>5)drop(S)}
 else if(f.st=='back'){f.chg=0;f.p-=dt*3;if(f.p<=0){f.p=0;f.st='idle'}}
 else if(f.st=='up'){f.v+=((1.06-f.p)*260-f.v*15)*dt;f.p+=f.v*dt;if(f.p>=1){snap(S);f.st='hold';f.t=0}}
 else if(f.st=='hold'){f.v+=((1-f.p)*300-f.v*13)*dt;f.p+=f.v*dt;if(S.hero=='key'&&!f.re&&f.t>1.05){f.re=1;snap(S,1);f.v=2.4}if(f.t>(S.hero=='key'?1.4:.62)){f.st='slam';f.v=0}}
 else if(f.st=='slam'){f.v+=26*dt;f.p-=f.v*dt;if(f.p<=0){f.p=0;f.v=0;f.st='idle';f.chg=0;if(S.hero=='mason')F.x.wall(S,500,3.5);S.cd.fold=CD.fold*(S.u=='lane'?.42:S.f.hits?.72:S.rush?.5:1)/(1+.25*C(S,'quick'));ev(S,'slam',{n:f.n});after(S,S.u=='lane'?LX[S.f.ln]:195,(LB+FAR)/2,S.u=='lane'?62:185,(LB-FAR)/2,f.n);if(S.hero=='tail')for(let i=0;i<Math.min(6,Math.ceil(f.n/3));i++)doll(S,120+i*30,LB-14-(i%2)*22);for(const e of S.en)if(!e.dead&&e.st!='fling'&&!e.fly&&F.inLane(S,e)&&e.y>FAR-50&&e.y<LB+70){hurt(S,e,14,{q:1});e.st2=Math.max(e.st2||0,1.3)}}}
 f.p=Math.max(0,f.p);
 /* 접히는 땅 위의 적은 발을 잃고 미끄러짐 · 우리 편은 성 쪽으로 뛰어내림 */
 if(f.p>.08){for(const e of S.en)if(onLand(S,e)&&!e.dead){e.slip=f.p;e.y=Math.min(LB-2,e.y+f.p*(e.bs?8:30)*dt)}}}
/* ── 탑 뽑기: 잡기 → 당기기 → 손에 쥠 → 놓으면 그 자리에 내려침 ── */
export function grabT(S,tw){const h=S.hand;if(!S.sg||S.ph!='play'||h.st!='idle'||!tw.on||(tw.king?!S.open:S.cd.hand>0))return false;h.st='grab';h.tw=tw;h.v=0;h.t=0;ev(S,'tgrab',{tw});return true}
export function aimT(S,v,x,y){const h=S.hand;h.v=Math.max(h.st=='grab'?0:h.v,cl(v));h.tx=cl(x,20,370);h.ty=y}
export function dropT(S){const h=S.hand;if(h.st=='grab'){h.st='idle';h.tw=null}else if(h.st=='held'){h.st='drop';h.t=0;h.auto=h.ty<250?1:0;h.fx=h.tx;
  /* 겨누지 않고 바로 놓으면 가장 몰린 곳으로 */if(h.ty<250){const b=crowd(S.en.filter(e=>!e.dead&&e.st!='fling'&&!e.fly&&!EN[e.k].pr),98);if(b){h.tx=b.x;h.ty=b.y}else{h.tx=195;h.ty=400}}
  h.sp=null;if(F.hand(S,h))return;h.gate=h.ty<436&&Math.abs(h.tx-195)<95&&!S.open;if(h.gate){h.tx=195;h.ty=404}else h.ty=cl(h.ty,446,690)}}
function smash(S,x,y,k,again){let n=0;const R=S.wet>0?128:98,g=C(S,'magnet');if(g&&!again)for(const e of S.en)if(alive(e)&&!e.bs&&!e.fly&&Math.hypot(e.x-x,e.y-y)<110+40*g){e.x=lp(e.x,x,.6);e.y=lp(e.y,y,.6)}for(const e of S.en){if(e.dead||e.st=='fling')continue;if(Math.hypot(e.x-x,(e.y-y)*1.3)<R){cut(S,e);if(e.und){e.und=0;e.pop=1;ev(S,'molepop',{x:e.x,y:e.y})}hurt(S,e,(e.bs?170:130)*k*fm(S)*(1+(again?0:S.hand.chg||0)),{by:'hand',big:1});if(e.dead)n++;else{e.st2=1.5;e.push=e.bs?10:30}}}ev(S,'tslam',{x,y,n,again});return n}
function gateHit(S,d,big){if(!F.gate(S)){ev(S,'gateblock',{});return}d*=F.x.gateMul(S);S.gate-=d;ev(S,'gatehit',{d,big})}
function handStep(S,dt){const h=S.hand,all=[...S.tws,S.king];h.t+=dt;for(const w of all)if(w.on&&!(h.st=='grab'&&h.tw==w))w.p=Math.max(0,w.p-dt*(w.king?.22:.8));
 if(h.st=='grab'){const w=h.tw;w.p+=Math.max(0,h.v-w.p)*dt*(w.king?1.05:4.6);if(w.p>.9){w.on=0;ev(S,'rip',{tw:w});if(w.king){h.st='up';h.t=0;S.ph='win';ev(S,'win')}else{h.st='held';h.t=0;h.x=w.x;h.y=w.y-70}}}
 else if(h.st=='held'){h.x+=(h.tx-h.x)*Math.min(1,dt*14);h.y+=(h.ty-h.y)*Math.min(1,dt*14);if(S.st_.land)h.chg=Math.min(1,(h.chg||0)+dt/1.5);if(h.t>(S.u=='xbow'?7:3.5))dropT(S)}
 else if(h.st=='drop'){if(h.t>.2){h.st='idle';h.tw=null;S.cd.hand=CD.hand/(1+.25*C(S,'quick'));h.x=h.tx;h.y=h.ty;
   const sp=h.sp;if(sp)F.handHit(S,h);if(h.gate)gateHit(S,13*Math.min(1.6,fm(S)**.4),1);h.n=smash(S,h.tx,h.gate||h.ty<446?450:h.ty,1);S.best=Math.max(S.best,h.n);after(S,h.tx,h.gate?460:h.ty,95,60,h.n);h.chg=0;if(S.hero=='mason')F.x.wall(S,S.ram.y-84,2.6,190);
   if(S.hero=='key')S.echo={x:h.tx,y:h.gate?450:h.ty,t:.45};
   if(S.hero=='kite'){const A=S.en.filter(e=>!e.dead&&e.st!='fling').sort((a,b)=>Math.hypot(a.x-h.tx,a.y-h.ty)-Math.hypot(b.x-h.tx,b.y-h.ty)).slice(0,9);for(const e of A)S.shots.push({x:S.cmd.x,y:S.cmd.y-90,e,p:0,sp:3.4,d:36*S.m.skp,h:1})}
   if(S.hero=='tail')for(let i=0;i<Math.min(6,Math.ceil(h.n/2));i++)doll(S,cl(h.tx-50+i*20,30,360),h.gate?470:h.ty+(i%2)*14)}}
 if(S.echo&&(S.echo.t-=dt)<=0){const q=S.echo;S.echo=null;smash(S,q.x,q.y,.55,1)}
 /* 성문 밀대: 앞이 비면 나아가고 성문에 닿으면 들이받음 */const R=S.ram;R.fl=Math.max(0,(R.fl||0)-dt);R.sw=Math.max(0,R.sw-dt);if(S.ph!='play')return;
 const bl=S.en.some(e=>!e.dead&&!e.fly&&e.st!='fling'&&!(e.st2>0)&&!(e.lock>0)&&!(e.flo>0)&&!(e.ice>0)&&Math.hypot(e.x-R.x,e.y-R.y+50)<70);R.mv=0;if(R.y>F.ramStop(S)){R.y-=dt*(bl?2:13)*(S.flip>0?0:1);R.mv=bl?.2:1}else if(!S.open&&R.y<=474&&(R.at-=dt)<=0){R.at=1.25;R.sw=.3;gateHit(S,3.2)}
 if(S.node.k=='g'&&S.node.mb&&!S.mid&&S.gate<S.gmx*.55){S.mid=1;S.q.push({at:S.t+.4,k:S.node.mb,x:195});ev(S,'boss',{k2:S.node.mb})}
 if(S.gate<=0&&!S.open){S.gate=0;S.open=1;if(S.node.k=='o'){S.ph='win';S.king.on=0;ev(S,'win')}S.pi=S.plan.length;S.q=[];ev(S,'open');for(const e of S.en)if(!e.dead){e.st2=Math.max(e.st2||0,3);hurt(S,e,30,{q:1})}}
 /* 적 탑은 살아 있는 동안 우리 편을 쏨 */for(const w of S.tws)if(w.on&&!S.open&&w.p<.1&&(w.at-=dt)<=0){w.at=S.flip>0?1:2.7;const M=[S.cmd,...S.sq,R].filter(m=>!(m.down>0)),m=M[Math.floor(S.rnd()*M.length)];S.esh.push({x:w.x,y:w.y-58,m,p:0});ev(S,'eshot')}
 S.esh=S.esh.filter(q=>{q.p+=dt*1.7;if(q.p>=1){if(!(q.m.down>0)){hitMan(S,q.m,q.m.ram?4:9);ev(S,'ehit',{x:q.m.x,y:q.m.y})}return false}return true})}
/* ── 그림자 인형: 재단사가 잘라 낸 우리 편 ── */
function doll(S,x,y,pw=0){if(S.dolls.length>=12)S.dolls.shift();S.dolls.push({x:cl(x,30,360),y,pw,i:S.id++,hp:30*(1+pw),mx:30*(1+pw),at:S.rnd()*.4,sw:0,d:'b',f:1,mv:0,l:11,a:0,down:0});ev(S,'doll',{x,y})}
/* 가장 많이 모인 곳 찾기 */const crowd=(A,R)=>{let b=null,bn=0;for(const e of A){const n=A.reduce((a,o)=>a+(Math.hypot(o.x-e.x,(o.y-e.y)*1.3)<R?(o.bs?4:o.k=='gate'?2:1):0),0);if(n>bn)bn=n,b=e}return b};
/* ── 영웅 스킬 ── */
function skill(S,A){const C=S.cmd;if(C.down>0)return false;
 if(S.hero=='key'){const G=A.filter(e=>!e.fly),b=crowd(G,120);if(!b)return false;const x=cl(b.x,90,300),y=S.sg?cl(b.y,450,640):cl(b.y,FAR+34,LB-34);ev(S,'lock',{x,y});for(const o of G)if(Math.hypot(o.x-x,(o.y-y)*1.1)<150){const z=o.bs;o.lock=z?1.2:3.2;o.lx=x+(o.x-x)*.42;o.ly=y+(o.y-y)*.34;hurt(S,o,22*S.m.skp,{by:'hero'})}}
 else if(S.hero=='kite'){const b=crowd(A,105);if(!b)return false;S.rain={x:b.x,y:b.y,t:0,n:0};ev(S,'rain',{x:b.x,y:b.y})}
 else if(S.hero=='shep'){/* 양 떼가 아래에서 위로 달림 */if(!A.length)return false;const b=crowd(A,120);for(let i=0;i<11;i++)S.herd.push({x:cl(b.x+(i%4-1.5)*46+(S.rnd()-.5)*22,26,364),y:S.ar.bk+20+Math.floor(i/4)*34+S.rnd()*14,t:0,h:new Set(),w:S.rnd()*5});ev(S,'herd')}
 else if(S.hero=='mason'){const G=A.filter(e=>!e.fly&&!e.bs);if(!A.length)return false;const y=S.sg?S.ram.y-84:440;F.x.wall(S,y,6,S.sg?230:350);for(const o of G)if(Math.abs(o.y-y)<60&&(!S.sg||Math.abs(o.x-195)<120)){o.st2=Math.max(o.st2||0,1);hurt(S,o,30*S.m.skp,{by:'hero'})}}
 else{/* 적이 멀면 가장 앞선 적에게 파고듦 */const F=A.filter(e=>!e.fly);if(!F.length)return false;const nr=o=>Math.hypot(o.x-C.x,(o.y-C.y)*1.1);if(!F.some(o=>nr(o)<150)){const t=F.sort((a,b)=>b.y-a.y)[0];ev(S,'dash',{x:C.x,y:C.y});C.x=C.tx=cl(t.x,30,360);C.y=C.ty=cl(t.y+34,S.ar.lo,S.ar.hi)}
  const L=A.filter(e=>!e.fly&&Math.hypot(e.x-C.x,(e.y-C.y)*1.1)<190).sort((a,b)=>Math.hypot(a.x-C.x,a.y-C.y)-Math.hypot(b.x-C.x,b.y-C.y)).slice(0,6);if(!L.length)return false;ev(S,'cut',{L:L.map(e=>[e.x,e.y])});for(const o of L){o.st2=Math.max(o.st2||0,1.8);hurt(S,o,(o.bs?60:32)*S.m.skp,{by:'hero'});doll(S,o.x+(S.rnd()-.5)*20,o.y+16)}}
 C.sk=.75;if(S.st_.sol){S.rsh=2.4;for(const m of S.sq){m.hp=m.mx;if(m.down>0)m.down=.01}ev(S,'rush2')}return true}
/* ── 탑의 힘 ── */
export function cast(S,k){if(S.ph!='play'||S.pick||S.cd[k]>0||k=='fold')return false;const pt=(1+.25*(S.tl[k]||0))*(1+(pw(S)-1)*.7);const A=S.en.filter(e=>!e.dead&&e.st!='fling');
 if(k=='hero'&&!skill(S,A))return false;const duo=DUO.find(d=>d.L.includes(k)&&d.L.every(q=>(S.o.eq||[]).includes(q))),pa=duo&&duo.L.find(q=>q!=k),dz=duo&&S.t-(S.mk[pa]??-99)<7;/* 탑 둘의 짝: 잇달아 쓰면 */if(dz){ev(S,'duo',{k2:duo.k});S.mk[pa]=-99}
 if(k=='ice'){let b=null,bn=0;for(const e of A){if(e.fly)continue;const n=A.reduce((a,o)=>a+(!o.fly&&Math.hypot(o.x-e.x,(o.y-e.y)*1.3)<92?(o.bs?4:o.k=='gate'?2:1):0),0);if(n>bn)bn=n,b=e}if(!b)return false;const x=b.x,y=b.y;ev(S,'ice',{x,y});for(const o of A)if(!o.fly&&Math.hypot(o.x-x,(o.y-y)*1.3)<96){o.ice=o.bs?1.8:3.6;hurt(S,o,22*pt,{by:'ice'})}if(dz)bolts(S,14,120*pt,1)}
 if(k=='wave'){if(!A.length)return false;ev(S,'wave');for(const o of A){const b=o.bs;o.push=(b?26:o.fly?60:lp(150,70,cl((o.y-TOP)/(GATE-TOP))<.5?1:0))*(dz?1.5:1);if(dz&&!b){o.flo=0;hurt(S,o,120*pt,{by:'grav',big:1});o.st2=1.4}o.gx=lp(o.x,W/2,b?0:.45);hurt(S,o,16*pt,{by:'wave'})}}
 if(k=='giant'){const C=S.cmd;S.giant={pt,x:195,y:S.sg?S.ram.y-30:520,t:(dz?14:9)+(S.c.legion?9e3:0),fast:dz?1:0,at:.5,sw:0,mv:0,d:'b',f:1,a:0};ev(S,'giant',{x:195,y:S.giant.y})}
 if(k=='grav'){if(!A.length)return false;ev(S,'grav');for(const o of A){o.flo=1.9;o.f0=1.9;o.fd=(o.bs?70:40)*pt*(dz?2.4:1)}}
 if(k=='storm'||k=='star'||k=='mirror'){if(!A.length)return false;ev(S,'newt',{k2:k});if(k=='storm'){if(dz)for(const o of A)if(o.ice>0){hurt(S,o,150*pt,{by:'bolt'});if(S.bq.length<24)S.bq.push({x:o.x,y:o.y,r:62,d:50*pt,t:.12,k:'snow'})}bolts(S,NT[0],NT[1]*pt,NT[2])}if(k=='star')for(let i=0;i<NT[3];i++)drops(S,'star',.3+i*.1,NT[4]*pt,NT[5]);if(dz&&(k=='mirror'||k=='star'))for(let i=0;i<8;i++)drops(S,'star',.9+i*.12,NT[4]*pt,NT[5]);if(k=='mirror')for(let i=0;i<NT[6];i++)doll(S,S.cmd.x-92+(i%5)*46,Math.min(S.ar.bk,S.cmd.y-16+Math.floor(i/5)*26),NT[7]*pt)}
 if(k=='time'&&dz&&S.giant){S.giant.fast=1;S.giant.t=Math.max(S.giant.t,9)}if(k=='time'){if(S.sg){S.ram.hp=Math.min(S.ram.mx,S.ram.hp+S.ram.mx*.25);S.cd.hand=0}ev(S,'time');const h=S.hist[0];if(h)S.wall=Math.max(S.wall,h.w);S.wall=Math.min(S.wmx,S.wall+S.wmx*.12);for(const o of A)o.push=o.bs?34:85;S.cd.fold=0;for(const m of S.sq){m.hp=m.mx;m.down=0}S.cmd.hp=S.cmd.mx;S.cmd.down=0}
 if(k!='hero'){S.mk[k]=S.t;if(S.st_.sky){for(const q of[...S.pws,'hand'])if(S.cd[q]>0)S.cd[q]=Math.max(0,S.cd[q]-3);S.skb=1;ev(S,'skyset')}}const su=C(S,'surge');if(k!='hero'&&su)bolts(S,1+2*su,(34+10*su)*pw(S));S.cd[k]=k=='hero'?HERO[S.hero].cd*S.m.cdh/(1+.3*C(S,'cdh')):CD[k]*(1-.07*Math.min(5,S.tl[k]||0))*S.m.cdt/(1+.25*C(S,'tcd'));return true}
const face=(o,dx,dy)=>{if(Math.hypot(dx,dy)<.01)return;if(Math.abs(dx)>Math.abs(dy)*1.15){o.d='s';o.f=dx>0?1:-1}else o.d=dy<0?'b':'f'};
/* 공성전의 적: 가까운 우리 편, 없으면 성문 밀대로 */
function siegeMove(S,e,c,dt,sp){const R=S.ram,rd=Math.hypot(R.x-e.x,(R.y-24-e.y)*1.1),atR=rd<c.r+30;let foe=null,bd=c.r+20;if(!e.fly&&e.k!='bomb'&&!c.roll)for(const m of S.hero=='kite'?[...S.sq,...S.dolls]:[S.cmd,...S.sq,...S.dolls]){if(m.down>0)continue;const d=Math.hypot(m.x-e.x,(m.y-e.y)*1.2);if(d<bd)bd=d,foe=m}
 if(!foe&&atR)foe=R;if(foe){e.mv=0;e.at-=dt;if(e.k=='bomb'||c.roll){hitMan(S,R,c.hit*1.6);ev(S,'boom',{x:e.x,y:e.y});e.dead=1;e.hp=0;S.kill++;e.dt=.3;return}
  if(e.at<=0){e.at=c.at;e.sw=.42;if(e.bs){ev(S,'stomp',{x:e.x,y:e.y});for(const m of[...(S.hero=='kite'?[]:[S.cmd]),...S.sq,...S.dolls,R])if(!(m.down>0)&&Math.hypot(m.x-e.x,m.y-e.y)<92)hitMan(S,m,24)}else hitMan(S,foe,(foe.ram?c.hit:c.hit*2)*(e.big?2:1))}return}
 e.mv=1;e.w+=dt;const tx=R.x+cl(e.gx-195,-58,58),ty=R.y-(e.y<R.y-60?30:14),dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy)||1,v=sp*1.35*sc(e.y)*dt;if(F.x.block(S,e,e.y+dy/d*v+4)){e.mv=0;return}e.x+=dx/d*v;e.y+=dy/d*v}
function hitMan(S,m,d){d*=S.dm*(1-.18*C(S,'shield'));if(S.rush)return;m.hp-=d;m.fl=.12;if(m.ram){if(m.hp<=0&&S.heart){S.heart--;m.hp=m.mx*.4;ev(S,'heart')}if(m.hp<=0&&S.ph=='play'){m.hp=0;S.ph='lose';ev(S,'lose')}return}if(m.hp<=0){m.down=m===S.cmd?3.5:5;m.hp=0;ev(S,'down',{x:m.x,y:m.y})}}
function near(S,x,y,r){let b=null,d=r;for(const e of S.en){if(e.dead||e.st=='fling'||e.up||e.und)continue;const q=Math.hypot(e.x-x,(e.y-y)*1.25)-EN[e.k].r*(e.big?1.7:1)*.8;if(q<d)d=q,b=e}return b}
/* 대장 기술 끊기: 준비하는 동안 어지럽히면 멈춤 */function cut(S,e){if(e.cast>0){e.cast=0;e.abt=EN[e.k].ab;ev(S,'cut2',{x:e.x,y:e.y});e.brk=1}}
function bossAct(S,e,c,dt){e.shell=Math.max(0,(e.shell||0)-dt);if(e.cast>0){if(e.ice>0||e.st2>0||e.lock>0||e.flo>0){cut(S,e);e.brk=0;hurt(S,e,e.mx*.04,{by:'hero'});return}e.cast-=dt;if(e.cast<=0){e.cast=0;e.abt=c.ab;ev(S,'ability',{k2:e.k,x:e.x,y:e.y});
  if(['bjar','bcoin','bdoor','bseat'].includes(e.k)){S.ev.pop();F.x.ability(S,e)}else if(e.k=='btime')S.haste=4.5;else if(e.k=='bwave'){e.shell=5;for(let i=0;i<5;i++)S.q.push({at:S.t+i*.15,k:'bomb',x:80+i*58})}
  else if(e.k=='bgiant'){if(S.sg)hitMan(S,S.ram,20);else S.rock={x:e.x,y:e.y-90,t:0}}else if(e.k=='bgrav'){S.flip=2.6;e.y=Math.min((S.sg?560:GATE-60),e.y+46)}}return}
 e.abt=(e.abt??5)-dt;if(e.abt<=0&&!(e.ice>0)&&!(e.st2>0)){e.cast=1.7;ev(S,'warn',{k2:e.k,x:e.x,y:e.y})}}
/* 하늘 규칙: 정해진 사이로 돌아가며 옴 */function envStep(S,dt){S.haste=Math.max(0,S.haste-dt);S.wet=Math.max(0,S.wet-dt);const f0=S.flip;S.flip=Math.max(0,S.flip-dt);if(f0>0&&!S.flip){ev(S,'flipend');for(const e of S.en)if(alive(e)&&!e.fly&&!e.bs)e.st2=Math.max(e.st2||0,.5)}
 if(!S.env.length||S.open)return;const p=S.et;S.et-=dt;const k=S.env[S.ei%S.env.length];if(p>1.6&&S.et<=1.6)ev(S,'envwarn',{k2:k});if(S.et<=0){S.et=S.env.length>1?10.5:13;S.ei++;ev(S,'env',{k2:k});
  if(k=='bell')S.haste=4.2;if(k=='tide'){S.wet=5;if(S.sg)S.ram.y=Math.min(600,S.ram.y+26);for(const m of[S.cmd,...S.sq]){m.y=Math.min(S.ar.bk,m.y+20)}}if(k=='flip')S.flip=2.6;
  if(k=='titan'){const A=S.en.filter(e=>alive(e)&&!e.big&&!e.bs&&['tur','gate','clam','drum'].includes(e.k)&&e.y<(S.sg?540:430)),e=A[Math.floor(S.rnd()*A.length)];if(e){e.big=1;e.hp=e.mx=Math.max(e.mx*4.5,150*S.hpm);ev(S,'titan',{x:e.x,y:e.y})}else S.et=2}}}
/* 카드 · 떨어지는 것들 */function extras(S,dt){S.bq=S.bq.filter(b=>{if((b.t-=dt)>0)return true;ev(S,'blast',{x:b.x,y:b.y,r:b.r,k2:b.k});blast(S,b.x,b.y,b.r,b.d,b.k);return false});
 S.fall=S.fall.filter(f=>{f.t-=dt;if(!f.e.dead&&f.e.st!='fling'){f.x=f.e.x;f.y=f.e.y}if(f.t>0)return true;ev(S,'hitfall',{x:f.x,y:f.y,k2:f.k,r:f.r});blast(S,f.x,f.y,f.r,f.d,f.k);return false});
 S.zn=S.zn.filter(z=>{z.t-=dt;z.a=(z.a||0)-dt;if(z.a<=0){z.a=.4;for(const e of S.en)if(alive(e)&&!e.fly&&Math.abs(e.x-z.x)<z.rx&&Math.abs(e.y-z.y)<z.ry+8)hurt(S,e,z.d*.4,{q:1,by:'fire'})}return z.t>0});
 for(const e of S.en)if(e.burn>0&&!e.dead){e.burn-=dt;e.bt=(e.bt||0)-dt;if(e.bt<=0){e.bt=.4;hurt(S,e,(7+6*C(S,'flame'))*S.m.dmg*.4,{q:1,by:'burn'})}}
 for(const h of S.herd){h.t+=dt;h.w+=dt;h.y-=330*dt*sc(h.y);for(const e of S.en)if(alive(e)&&!h.h.has(e.id)&&Math.hypot(e.x-h.x,(e.y-h.y)*1.1)<30+EN[e.k].r*.4){h.h.add(e.id);hurt(S,e,(e.bs?17:26)*S.m.skp,{by:'hero'});if(!e.dead){if(!e.bs)e.push=Math.max(e.push||0,58);e.st2=Math.max(e.st2||0,.5)}ev(S,'bump',{x:e.x,y:e.y})}}S.herd=S.herd.filter(h=>h.y>S.ar.top-20);
 S.vt-=dt;if(S.vt<=0){S.vt=1.35;const A=S.en.filter(alive);if(A.length){if(S.c.volcano){const e=A[Math.floor(S.rnd()*A.length)];ev(S,'volcano',{x:e.x,y:e.y});blast(S,e.x,e.y,58,62*pw(S),'fire')}if(S.c.storm)bolts(S,2,46*pw(S))}}
 if(S.c.legion&&!S.giant&&S.ph=='play'){S.giant={pt:pw(S),x:195,y:S.sg?S.ram.y-30:520,t:9e3,at:.5,sw:0,mv:0,d:'b',f:1,a:0};ev(S,'giant',{x:195,y:S.giant.y})}
 const rg=S.m.regen+.35*C(S,'mend');if(rg&&S.ph=='play')heal(S,rg*dt);
 if(S.rock){S.rock.t+=dt;if(S.rock.t>=.9){S.rock=null;if(S.sg)hitMan(S,S.ram,20);else hurtWall(S,13);ev(S,'rockhit')}}}
function hurtWall(S,d,e){if(S.rush)return;d*=S.dm*(1-.18*C(S,'shield'));S.wall-=d;S.wf=.25;ev(S,'wall',{d});const t=C(S,'thorn');if(t&&e&&!e.dead)hurt(S,e,(14+16*t)*pw(S),{by:'thorn'});if(S.wall<=0&&S.heart){S.heart--;S.wall=S.wmx*.4;ev(S,'heart')}}
export function step(S,dt){if(S.pick)return;if(S.ph=='play'&&S.pk.length&&S.kill>=S.pk[0]&&S.fold.st=='idle'&&(!S.sg||S.hand.st=='idle')&&!S.open){S.pk.shift();offer(S);if(S.pick)return}
 S.t+=dt;/* 마지막 무리가 오래 남으면(18초 뒤) 되살림이 멎고, 점점 빨라지고, 덜 밀림 → 끝나지 않는 판이 없게 */S.late=!S.sg&&S.pi>=S.plan.length&&!S.q.length?(S.late||0)+dt:0;S.lt=cl((S.late-18)/20);envStep(S,dt);extras(S,dt);B.step(S,dt);if(S.ph=='play')F.step(S,dt);for(const k in S.cd)if(!(k=='fold'&&S.fold.st!='idle'))S.cd[k]=Math.max(0,S.cd[k]-dt);
 if(S.ph!='play'){S.pt+=dt}else S.pt=0;
 while(S.pi<S.plan.length&&S.t>=S.plan[S.pi][0]){const[,k,n,x,w]=S.plan[S.pi++];for(let i=0;i<n;i++)S.q.push({at:S.t+i*(k=='tur'?.1:.26),k,x:cl(x+(n>1?(i/(n-1)-.5)*2*w*.8:0)+(S.rnd()-.5)*34,60,330)});if(EN[k].boss)ev(S,'boss',{k2:k});else ev(S,'spawn',{n})}
 S.q=S.q.filter(q=>{if(q.at>S.t)return true;const c=EN[q.k];S.en.push({id:S.id++,k:q.k,fly:c.fly,x:lp(W/2,q.x,S.sg&&q.k!='bat'?.32:S.u=='dam'?1:.62),gx:q.x,y:S.sg?(c.fly?400:S.ar.top+S.rnd()*8):TOP+S.rnd()*8,bs:c.boss?1:0,au:S.rush?1:0,hp:c.hp*S.hpm*((S.node.lap||S.node.k=='x')&&c.boss?BH*(S.node.k=='b'?1.3:1):1)*(S.rush?.7:1)*(S.node.three&&c.boss?.15:S.u=='dive'&&c.boss?.8:1)*(S.node.k=='e'?1+S.t/75+(S.t/170)**2:1),mx:0,at:c.at*.5,w:S.rnd()*9,sw:0,st:'go',a:0});const q0=S.en[S.en.length-1];q0.mx=q0.hp;return false});
 if(S.nb.length){for(const e of S.nb)for(const q of[-1,1]){S.total++;S.en.push({id:S.id++,k:'tur',half:1,x:cl(e.x+q*17,34,356),y:e.y,gx:cl(e.gx+q*26,40,350),bs:0,au:0,hp:e.mx*.34,mx:e.mx*.34,at:.6,w:S.rnd()*9,sw:0,st:'go',a:1,st2:.35})}S.nb.length=0}
 S.hn-=dt;if(S.hn<=0){S.hn=.5;S.hist.push({w:S.wall});if(S.hist.length>9)S.hist.shift()}
 S.sg?handStep(S,dt):foldStep(S,dt);
 S.air=S.air.filter(a=>{if((a.t-=dt)>0)return true;const e=a.e,k=!e.dead;hurt(S,e,(e.bs?30:60)*fm(S),{by:'air',q:1});if(k&&e.dead&&e.st=='fling'){S.fold.n++;S.best=Math.max(S.best,S.fold.n)}ev(S,'airhit',{e});
  /* 터진 조각이 뒤따라오던 적에게 떨어짐 */const o=S.en.filter(o=>!o.dead&&o.st!='fling').sort((p,q)=>p.y-q.y)[0];if(o)hurt(S,o,18*S.m.skp,{by:'air'});return false});
 if(S.rain){const q=S.rain;q.t+=dt;while(q.n<13&&q.t>.25+q.n*.15){q.n++;for(const o of S.en)if(!o.dead&&o.st!='fling'&&Math.hypot(o.x-q.x,(o.y-q.y)*1.3)<108)hurt(S,o,(o.bs?9:7)*S.m.skp,{q:1,by:'hero'})}if(q.t>2.5)S.rain=null}
 const lift=S.fold.p>.08;
 for(const e of S.en){const c=EN[e.k];e.a=Math.min(1,e.a+dt*3);e.fl=Math.max(0,(e.fl||0)-dt);e.sw=Math.max(0,e.sw-dt);
  if(e.st=='fling'){e.ft+=dt;const boss=e.bs&&!e.dead;if(boss?e.ft>.7:e.ft>1.25){if(e.dead)e.rm=1;else{e.st='go';e.slip=0;e.y=Math.max(TOP+14,Math.min(e.back,FAR+20));e.st2=1.5;ev(S,'land',{x:e.x,y:e.y})}}continue}
  if(e.dead){e.dt=(e.dt||0)+dt;if(e.dt>(e.bs?1.6:.32))e.rm=1;continue}
  if(e.up){if(e.ice>0)e.ice=0;e.st2=e.push=e.flo=e.lock=0;continue}if(c.ab&&S.ph=='play')bossAct(S,e,c,dt);if(e.dead)continue;if(e.pt>0){e.pt-=dt;e.y+=(e.pu-e.y)*Math.min(1,dt*7)}
  /* 등불 유령 · 북 치는 종탑 */if(e.k=='lamp'&&!S.lt&&!(e.ice>0)&&!(e.st2>0)&&(e.ht=(e.ht??2)-dt)<=0){e.ht=3;e.sw=.42;let n=0;for(const o of S.en)if(alive(o)&&o!==e&&o.hp<o.mx&&Math.hypot(o.x-e.x,o.y-e.y)<105&&!o.bs){o.hp=Math.min(o.mx,o.hp+o.mx*.3);n++}if(n)ev(S,'lamp',{x:e.x,y:e.y})}if(e.k=='drum'&&!(e.ice>0)&&!(e.st2>0)&&(e.ht=(e.ht??1)-dt)<=0){e.ht=2.2;e.sw=.42;for(const o of S.en)if(alive(o)&&Math.hypot(o.x-e.x,o.y-e.y)<115)o.dru=2.4;ev(S,'drum',{x:e.x,y:e.y})}e.dru=Math.max(0,(e.dru||0)-dt);
  if(e.lock>0){e.lock-=dt;if(!e.bs){e.x+=(e.lx-e.x)*Math.min(1,dt*5);e.y+=(e.ly-e.y)*Math.min(1,dt*5)}e.mv=0;if(e.ice>0)e.ice-=dt;continue}
  /* 뒤집힌 중력: 떠올랐다가 한꺼번에 떨어짐 */if(e.flo>0){e.flo-=dt;e.mv=0;if(e.flo<=0){hurt(S,e,e.fd||36,{by:'grav',q:1});e.st2=1.3;ev(S,'thud',{x:e.x,y:e.y})}continue}
  if(c.pr){e.push=0;if(e.ice>0)e.ice-=dt;if(e.st2>0)e.st2-=dt;if(e.st=='go'&&e.drop>0)e.drop-=dt;continue}if(e.push>0){const m=Math.min(e.push,dt*320);e.push-=m;e.y=Math.max(S.ar.top+4,e.y-m*(1-(S.lt||0)*.85))}
  if(e.ice>0){e.ice-=dt;continue}if(e.st2>0){e.st2-=dt;continue}
  if(lift&&onLand(S,e))continue;e.slip=0;
  if(e.k=='mole'){const u=!e.pop&&(S.sg?e.y>440&&e.y<S.ram.y-70:e.y>250&&e.y<505)?1:0;if(u!=(e.und||0)){e.und=u;if(!u)e.pop=1;ev(S,u?'moledig':'moleup',{x:e.x,y:e.y})}}
  if(e.k=='rope'&&S.ph=='play'){const C=S.cmd,q=Math.hypot(C.x-e.x,C.y-e.y);e.rc=Math.max(0,(e.rc||0)-dt);if(e.rp>0){e.mv=0;e.rp-=dt;if(C.down>0||q>172){e.rp=0;e.rc=2;ev(S,'ropemiss',{x:e.x,y:e.y})}else if(e.rp<=0){e.rc=6.5;e.sw=.42;C.rt=1.5;C.tx=cl(e.x,40,350);C.ty=cl(e.y+30,S.ar.lo,S.ar.hi);C.px=C.tx;C.py=C.ty;C.rk=e;hitMan(S,C,14);ev(S,'ropehit',{x:C.x,y:C.y,ex:e.x,ey:e.y})}continue}else if(!e.rc&&q<132&&!(C.rt>0)&&!(C.down>0)&&!S.en.some(o=>o.rp>0)){e.rp=1.15;ev(S,'ropeaim',{x:e.x,y:e.y})}}
  if(e.k=='thief'){const v=c.sp*(e.dru>0?1.4:1)*1.6*sc(e.y)*dt*(S.node.lap?SP:1)*(e.got?.8:1);e.mv=1;e.w+=dt;if(e.got){e.y-=v;if(e.y<S.ar.top+4){e.rm=1;ev(S,'thiefout',{x:e.x,y:e.y})}}else{const by=S.sg?S.ram.y-20:GATE-8;if(S.sg)e.x+=(S.ram.x+(e.id%2?26:-26)-e.x)*Math.min(1,dt*1.4);else e.x+=(e.gx-e.x)*dt*.5;e.y+=v;if(F.x.block(S,e,e.y+2)){e.y-=v;e.mv=0}else if(e.y>=by){e.got=1;e.sw=.42;if(S.sg)hitMan(S,S.ram,20);else hurtWall(S,6);ev(S,'thiefgot',{x:e.x,y:e.y})}}continue}
  /* 뒤집힌 하늘: 떠서 성 쪽으로 흘러옴 */if(S.flip>0&&!e.fly&&!e.bs){e.mv=0;e.y=Math.min(S.sg?620:GATE-34,e.y+24*dt);continue}
  if(e.cast>0){e.mv=0;continue}const sp=c.sp*(S.haste>0&&!e.bs?1.9:1)*(e.dru>0?1.45:1)*(S.wet>0?1.15:1)*(e.big?.75:1)*(S.rush?1.25:1)*(S.node.lap?SP:1)*(1+(S.lt||0)*1.2)*F.slow(S,e);
  if(S.sg){siegeMove(S,e,c,dt,sp);continue}
  const gy=GATE-(e.bs?26:e.fly?20:(e.id%3)*9);let foe=null;if(!e.fly&&e.k!='bomb'&&!c.roll&&!S.rush){const M=S.hero=='kite'?[...S.sq,...S.dolls]:[S.cmd,...S.sq,...S.dolls];let bd=c.r+20;for(const m of M){if(m.down>0)continue;const d=Math.hypot(m.x-e.x,(m.y-e.y)*1.2);if(d<bd)bd=d,foe=m}}
  const wall=e.y>=gy;if(wall&&S.rush){e.rm=1;S.esc=(S.esc||0)+1;continue}
  if((foe||wall)){e.at-=dt;e.mv=0;if((e.k=='bomb'||c.roll)&&wall){hurtWall(S,c.hit);ev(S,'boom',{x:e.x,y:e.y});e.dead=1;e.hp=0;S.kill++;e.dt=.3;continue}
   if(e.at<=0){e.at=c.at;e.sw=.42;if(e.bs){ev(S,'stomp',{x:e.x,y:e.y});if(wall)hurtWall(S,c.hit,e);for(const m of[...(S.hero=='kite'?[]:[S.cmd]),...S.sq,...S.dolls])if(!(m.down>0)&&Math.hypot(m.x-e.x,m.y-e.y)<92)hitMan(S,m,24)}else if(foe)hitMan(S,foe,c.hit*2*(e.big?2:1));else hurtWall(S,c.hit*(e.big?2.5:1),e)}
   if(!(foe&&!wall&&e.bs))continue}
  if(F.x.block(S,e,e.y+sp*(S.spd||1.6)*dt+2)){e.mv=0;e.x+=(195-e.x)*dt*.25;continue}
  e.mv=1;e.w+=dt;e.y+=sp*(S.spd||1.6)*sc(e.y)*dt*(e.bs&&foe?.5:1);e.x+=(e.gx-e.x)*dt*.5;
  /* 서로 겹치지 않게 살짝 밀기 */}
 for(let i=0;i<S.en.length;i++){const a=S.en[i];if(a.dead||a.st=='fling'||a.bs)continue;for(let j=i+1;j<S.en.length;j++){const b=S.en[j];if(b.dead||b.st=='fling'||a.und||b.und||a.fly!=b.fly||a.up||b.up||a.pr&&b.pr)continue;const m=(EN[a.k].r+EN[b.k].r)*.82*sc(a.y),dx=b.x-a.x,dy=(b.y-a.y)*1.5,d=Math.hypot(dx,dy)||1;if(d<m){const p=(m-d)*.12*(dx>=0?1:-1);if(!a.bs&&!a.pr)a.x=cl(a.x-p,34,356);if(!b.bs&&!b.pr)b.x=cl(b.x+p,34,356)}}}
 /* 주인공 */const C=S.cmd,L=(S,k)=>S.c[k]||0,HR=HERO[S.hero],hd=HR.d*S.m.dmg*(1+.35*L(S,'atk')),bn=L(S,'flame');C.at-=dt;C.sk=Math.max(0,(C.sk||0)-dt);C.sw=Math.max(0,C.sw-dt);const lim=()=>lift||S.fold.st=='grab'?LB+16:0;
 if(C.down>0){C.down-=dt;C.mv=0;if(C.down<=0){C.hp=C.mx;ev(S,'up',{x:C.x,y:C.y})}}else{C.hp=Math.min(C.mx,C.hp+4*dt*S.m.hp);if(C.rt>0){C.rt-=dt;C.tx=C.px;C.ty=C.py;C.sk=Math.max(C.sk,.1);if(!C.rk||C.rk.dead||C.rk.st2>0||C.rk.ice>0||C.rk.st=='fling')C.rt=0}if(S.st_.fire&&C.mv&&(C.fa=(C.fa||0)-dt)<=0&&S.zn.length<40){C.fa=.22;S.zn.push({x:C.x,y:C.y,rx:27,ry:19,t:2.4,l:2.4,k:'fire',tr:1,d:26*pw(S)})}if(S.flip>0)C.tx=C.x,C.ty=C.y;const rr=1+.13*L(S,'arc'),hn=HR.n+2*L(S,'arc');C.ty=cl(C.ty,S.ar.lo,S.ar.hi);C.tx=cl(C.tx,30,360);const ty=Math.max(C.ty,lim()),dx=C.tx-C.x,dy=ty-C.y,d=Math.hypot(dx,dy);C.mv=d>3?1:0;if(d>3){const v=Math.min(d,(lift&&C.y<LB+10?420:205)*dt);C.x+=dx/d*v;C.y+=dy/d*v;if(C.sw<=0)face(C,dx,dy)}
  if(C.at<=0&&C.sk<=0&&!(S.flip>0&&S.hero!='kite')){const e=near(S,C.x,C.y,(S.hero=='kite'?HR.r:HR.r-8)*rr);if(e){C.at=HR.at/(1+.25*L(S,'spd'));C.sw=.3;face(C,e.x-C.x,e.y-C.y);let n=0;for(const o of[...S.en].sort((a,b)=>Math.hypot(a.x-C.x,a.y-C.y)-Math.hypot(b.x-C.x,b.y-C.y))){if(o.dead||o.st=='fling')continue;if(Math.hypot(o.x-C.x,(o.y-C.y)*1.25)-EN[o.k].r*.8<HR.r*rr&&n<hn+(S.sg&&S.hero=='kite'?2:0)){n++;if(S.hero=='kite'){S.shots.push({x:C.x+C.f*8,y:C.y-70,e:o,p:0,sp:5,d:hd*(S.sg?1.6:1),h:1,bn});continue}hurt(S,o,hd,{by:'cmd'});if(bn)o.burn=3;if(!o.bs&&!o.dead)o.push=Math.max(o.push||0,S.hero=='tail'?12:5)}}ev(S,S.hero=='kite'?'kshot':'slash',{x:C.x,y:C.y,ex:e.x,ey:e.y})}}}
 /* 그림자 인형: 가까운 적에게 스스로 달려듦 */
 for(const m of S.dolls){m.l-=dt;m.a=Math.min(1,m.a+dt*4);m.at-=dt;m.sw=Math.max(0,m.sw-dt);const e=near(S,m.x,m.y,260),q=e&&Math.hypot(e.x-m.x,(e.y-m.y)*1.25)-EN[e.k].r*.8;let tx=m.x,ty=m.y;if(e&&!e.fly&&q>22){tx=e.x;ty=e.y+10}else if(!e){ty=S.sg?S.ram.y-50:440}ty=Math.max(cl(ty,S.sg?438:300,S.ar.bk),lim());const dx=tx-m.x,dy=ty-m.y,d=Math.hypot(dx,dy);m.mv=d>4?1:0;if(d>4){const v=Math.min(d,(lift&&m.y<LB+10?420:125)*dt);m.x+=dx/d*v;m.y+=dy/d*v;if(m.sw<=0)face(m,dx,dy)}
  if(e&&q<30&&m.at<=0){m.at=.75;m.sw=.26;face(m,e.x-m.x,e.y-m.y);hurt(S,e,m.pw?13*m.pw:8*S.m.skp,{by:'doll'});ev(S,'poke',{x:e.x,y:e.y})}}
 /* 거인이 된 병사: 몰린 곳을 밟음 */if(S.giant){const G=S.giant;G.t-=dt;G.a=Math.min(1,G.a+dt*3);G.at-=dt;G.sw=Math.max(0,G.sw-dt);const F=S.en.filter(e=>!e.dead&&e.st!='fling'),b=near(S,G.x,G.y,400);let tx=G.x,ty=G.y;if(b){tx=b.x;ty=b.y+18}ty=Math.max(cl(ty,S.sg?448:330,S.ar.hi),lim());const dx=tx-G.x,dy=ty-G.y,d=Math.hypot(dx,dy);G.mv=d>6?1:0;if(d>6){const v=Math.min(d,(lift?380:95)*dt);G.x+=dx/d*v;G.y+=dy/d*v;if(G.sw<=0)face(G,dx,dy)}
  if(b&&d<52&&G.at<=0){G.at=G.fast?.45:.85;G.sw=.3;for(const o of F)if(Math.hypot(o.x-tx,(o.y-ty)*1.2)<64){hurt(S,o,(o.bs?55:42)*(G.pt||pw(S)),{by:'giant'});if(!o.dead&&!o.bs)o.push=24}ev(S,'gstomp',{x:tx,y:ty})}if(G.t<=0){ev(S,'gend',{x:G.x,y:G.y});S.giant=null}}
 for(const m of S.dolls)if(m.l<=0||m.down>0){m.rm=1;if(m.l<=0)ev(S,'undoll',{x:m.x,y:m.y})}S.dolls=S.dolls.filter(m=>!m.rm);
 /* 병사 여섯: 앞장을 따라다니며 알아서 찌름 */const P=[[-44,8],[44,8],[-78,24],[78,24],[-24,34],[24,34]];
 S.rsh=Math.max(0,(S.rsh||0)-dt);const rs=S.rsh>0;for(const m of S.sq){if(S.flip>0){m.mv=0;continue}m.at-=dt;m.sw=Math.max(0,m.sw-dt);if(m.down>0){m.down-=dt;m.mv=0;if(m.down<=0){m.hp=m.mx;m.x=195+(S.rnd()-.5)*50;m.y=S.ar.bk-6}continue}
  const e=near(S,m.x,m.y,rs?300:74),q=e&&Math.hypot(e.x-m.x,(e.y-m.y)*1.25)-EN[e.k].r*.8;let tx=cl((S.sg?S.ram.x:C.x)+P[m.i%6][0]*(1+Math.floor(m.i/6)*.35),24,366),ty=cl((S.sg?S.ram.y-62:C.y)+P[m.i%6][1]+Math.floor(m.i/6)*12,S.ar.lo,S.ar.bk);if(e&&!e.fly&&q>24&&e.y>(rs?S.ar.top:S.ar.lo-16)){tx=e.x;ty=e.y+12}else if(e&&q<=24){tx=m.x;ty=m.y}ty=Math.max(ty,lim());const dx=tx-m.x,dy=ty-m.y,d=Math.hypot(dx,dy);m.mv=d>4?1:0;if(d>4){const v=Math.min(d,(lift&&m.y<LB+10?400:rs?340:150)*dt);m.x+=dx/d*v;m.y+=dy/d*v;m.w+=dt;if(m.sw<=0)face(m,dx,dy)}
  if(e&&q<30&&m.at<=0){m.at=rs?.3:.85;m.sw=.26;face(m,e.x-m.x,e.y-m.y);if(rs&&!e.bs)e.push=Math.max(e.push||0,16);hurt(S,e,(rs?17:6)*S.m.sol*(1+.8*L(S,'spear')),{by:'sol'});ev(S,'poke',{x:e.x,y:e.y})}}
 /* 성벽 궁수: 날짐승 먼저 */S.arT-=dt;if(!S.sg&&S.arT<=0&&S.ph=='play'){S.arT=.5;const A=S.en.filter(e=>!e.dead&&e.st!='fling'&&e.y>250);if(A.length){A.sort((a,b)=>(b.fly?1e3:0)+b.y-(a.fly?1e3:0)-a.y);for(let i=0;i<S.m.arn+L(S,'arrows');i++){const e=A[Math.floor(S.rnd()*Math.min(6,A.length))];S.shots.push({x:[66,96,150,174,218,240,300,326][Math.floor(S.rnd()*8)],y:640,e,p:-i*.12,d:7*S.m.arch,ar:1})}ev(S,'arrow')}}
 /* 밀대에 탄 궁수 */if(S.sg&&S.arT<=0&&S.ph=='play'){S.arT=.42;const e=near(S,S.ram.x,S.ram.y-30,250);if(e)for(let i=0;i<S.m.arn+L(S,'arrows');i++)S.shots.push({x:S.ram.x+(S.rnd()-.5)*30,y:S.ram.y-60,e,p:-i*.12,sp:3.4,d:9*S.m.arch,ar:1})}
 S.shots=S.shots.filter(s=>{s.p+=dt*(s.sp||2.6);if(s.p>=1){if(!s.e.dead&&s.e.st!='fling'){hurt(S,s.e,s.d||7,{by:s.h?'cmd':'arrow'});if(s.bn)s.e.burn=3;const f=L(S,'farrow');if(f&&s.ar){ev(S,'pow',{x:s.e.x,y:s.e.y});blast(S,s.e.x,s.e.y,30+7*f,(4+4*f)*S.m.arch,'boom')}}if(s.ar&&S.c.meteor&&++S.an%8==0)drops(S,'meteor',.5,95*pw(S),70);return false}return true});
 S.en=S.en.filter(e=>!e.rm);
 if(S.ph=='play'){if(S.wall<=0){S.wall=0;S.ph='lose';ev(S,'lose')}else{const w=F.won(S);if(w===1){S.ph='win';ev(S,'win');for(const e of S.en)if(alive(e)&&!e.bs)hurt(S,e,1e6,{q:1})}else if(w!==0&&!S.sg&&S.pi>=S.plan.length&&!S.q.length&&!S.en.some(e=>!e.dead)){S.ph='win';ev(S,'win')}}}
 S.wf=Math.max(0,(S.wf||0)-dt);for(const m of[S.cmd,...S.sq,...S.dolls])m.fl=Math.max(0,(m.fl||0)-dt)}
const F=FIELD({hurt,ev,cl,alive,blast,EN,hurtWall,hitMan,cut,gateRaw:(S,d)=>{S.gate-=d;ev(S,'gatehit',{d,big:1})}});export const field=F;
/* 큰 힘 넷(power.js)에 이 파일의 도구를 건넴 */const B=PWR({hurt,ev,cl,fm,cut,after,alive,blast,C,W,gateHit,field:F,drops,doll,pair:(S,k)=>PAIR[S.hero]==k,startFold:S=>{S.fold.st='up';S.fold.t=0;S.fold.v=0}});export const power=B.power,canPower=B.can,steer=B.steer;
