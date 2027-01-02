// 싸움 상황: 판마다 지형 · 목표 · 손으로 할 일이 다름. 규칙만(그림은 fieldview.js, 흉내 내는 손은 fieldbot.js)
import F2,{NEW}from'./field2.js?v=c5d3fcad';import F3,{NIGHT}from'./field3.js?v=c5d3fcad';
/* [이름, 이기는 조건, 할 일, 그림 칸(12부터는 u_icons2)] */
export const FU={rock:['절벽 바위','모두 막기','바위를 눌러 굴리기',0],folk:['피난민','피난민 여덟 구하기','사람이 없을 때 접기 · 가까이 가면 빨리 걸음',1],bell:['종 부수기','종 셋 부수기','접으면서 옆으로 끌어 적을 종에 던지기',2],fire:['기름과 불','모두 막기','기름을 긋고, 적이 밟으면 불붙이기',3],lane:['세 갈래 길','모두 막기','끌어올리는 쪽의 길만 접힘',4],dam:['둑','모두 막기','물이 찰 때까지 기다렸다 터뜨리기',5],trap:['덫','모두 막기','발자국이 보이는 길에 덫 놓기',6],nail:['쇠말뚝','모두 막기','말뚝이 있으면 못 접음 · 먼저 부수기',7],shade:['용의 그림자','모두 막기','그림자를 적에게 끌고 가서 피하기',8],moat:['끊어진 다리','길을 메우고 성문 부수기','뽑은 탑을 틈에 던져 다리 놓기',9],wheel:['쇠사슬 문','바퀴 둘을 깨고 성문 부수기','뽑은 탑을 두 바퀴에 잇달아 던지기',10],seal:['빛의 봉인','사제를 잡고 성문 부수기','사제 셋이 쓰러진 사이에 성문 치기',11],dive:['나는 대장','떨어뜨려 잡기','적을 던져 맞히면 떨어짐',2],cart:['공물 수레','수레 넷 잡기','수레가 땅 위에 올 때 접기 · 화약 수레는 보내기',12],sack:['하늘 자루','자루 여덟 받기','떨어지는 자루 밑으로 영웅 끌기',13],deer:['사슴 몰이','사슴 일곱 들이기','위에서 다가가 성문으로 몰기 · 접으면 흩어짐',14],link:['별 잇기','모두 막기','별에서 별로 손가락으로 잇기',15],pull:['별 끌어내리기','끌어내려 잡기','줄을 누르고 있기 · 별이 빛나면 떼기',16],xbow:['성문 쇠뇌','쇠뇌를 막고 성문 부수기','쇠뇌가 겨누면 뽑은 탑으로 밀대 앞 막기',17],web:['별실','모두 막기','적 위에서 실을 그어 끊기 · 금빛 실은 두기',20],beam:['달빛 거울','모두 막기','거울을 누른 채 겨누기 · 수정에 비추면 셋으로',21],tilt:['기우는 땅','모두 막기','좌우로 번갈아 기울여 적을 떨어뜨리기',22],bob:['별추','성문 부수기','별추가 성문 위에 올 때 누르기',23]};
export const LX=[88,195,302],GAPY=520;
/* 종류마다 적이 얼마나 더 오나 */const UM={rock:1.3,folk:.62,bell:.95,fire:1.28,lane:1.4,dam:1.3,trap:1.5,nail:1.1,shade:1.35,dive:.6,sack:.8,deer:.5,link:1.5,pull:.62,web:.7,beam:1.45,tilt:1.5};
const EV=(globalThis.process?.env?.UM||'').split(',').filter(Boolean);for(const q of EV){const[k,v]=q.split(':');UM[k]=+v}
/* 판마다 맞춘 값 */const NMU={2:1.2,3:.8,11:1.32,14:.78,19:1.3,20:.52,24:1.02,26:.54,28:.6,29:.68,32:.33,...Object.fromEntries((globalThis.process?.env?.NMU||'').split(',').filter(Boolean).map(q=>q.split(':').map(Number)))};
/* 별밤은 따로 */const NML={2:+(globalThis.process?.env?.A2||1.25),14:+(globalThis.process?.env?.A14||1.25),24:+(globalThis.process?.env?.A24||1.15),6:.42,11:.72,15:.55,22:.55,32:.6,...Object.fromEntries((globalThis.process?.env?.NML||'').split(',').filter(Boolean).map(q=>q.split(':').map(Number)))};
const FMU={11:+(globalThis.process?.env?.F11||2.1),20:.72,24:.72,29:.66,33:.42};
const UR=+(globalThis.process?.env?.UR||.1);
export default function(E){const{hurt,ev,cl,alive,blast,EN,hurtWall,hitMan,cut}=E;const Z=F2({...E,fall:(S,e)=>fall(S,e)}),Y=F3(E);
const U=S=>S.u,has=(S,k)=>S.f.st&&S.f.st.includes(k);
/* ── 파도: 상황마다 줄 서는 모양이 다름 ── */
function plan(n,P,rnd){const u=n.u;if(!u||n.k=='o'||n.k=='g')return P;
 if(u=='cart')return P.filter((p,i)=>p[1]!='gate'&&i%2==0).map(p=>[p[0],p[1],Math.round(p[2]*.8),p[3],p[4]]);
 const m=(UM[u]||1)*(1+(n.r>1?UR:0)*(n.r-1))*(n.tw?{nail:.65,lane:.7,folk:.9}[n.u]||1:n.k=='x'?{nail:.4,dam:.55,lane:.7,shade:.8,trap:.8}[n.u]||1:n.lap?NML[n.i+1]||1:n.fk?FMU[n.i+1]||1:NMU[n.i+1]||1);let Q=P.map(p=>EN[p[1]].boss?p:[p[0],p[1],Math.max(1,Math.round(p[2]*m)),p[3],p[4]]);
 if(u=='bell'||u=='dive'||u=='pull'){/* 끝날 때까지 계속 옴 */const L=Q.filter(p=>!EN[p[1]].boss),end=L[L.length-1][0]+2.5;for(let j=1;j<4;j++)for(const p of L)Q.push([p[0]+end*j,p[1],Math.round(p[2]*(1+j*.35)),p[3],p[4]])}
 if(u=='lane'){let j=0;Q=Q.map(p=>{if(EN[p[1]].boss)return p;const a=p[1]=='tur'?j++:j+1,l=(a*2+Math.floor(a/3))%3;return[p[0],p[1],p[2],LX[l],32]});if(n.three)Q.push([14,'btime',1,LX[0],0],[26,'bwave',1,LX[2],0],[38,'bgiant',1,LX[1],0])}
 if(u=='trap'){const X=[80,150,240,310];let j=Math.floor(rnd()*4);Q=Q.map(p=>{if(EN[p[1]].boss)return p;if(p[1]=='tur')j=(j+1+Math.floor(rnd()*3))%4;return[p[0]+3.5,p[1],p[2],X[j],20]})}
 if(u=='dam')Q=Q.map((p,i)=>EN[p[1]].boss?p:[p[0],p[1],p[2],i%2?92:298,42]);
 if(u=='rock')Q=Q.map(p=>p[1]=='tur'?[p[0],p[1],p[2],195,165]:p);
 return Q}
function init(S){const n=S.node,u=S.u=n.u||'',f=S.f={px:195,uses:0,t:0};
 if(u=='rock')f.sl=[0,1,2,3,4,5].map(i=>({i,sd:i%2,x:i%2?372:18,y:306+Math.floor(i/2)*70,cd:i<2?0:1.5+i,n:0})),f.roll=[];
 if(u=='folk'){f.v=[];f.out=0;f.all=12;f.need=8;f.ok=0;f.lost=0;f.nx=2.2;f.s2=[10,12]}
 if(u=='bell'){f.posts=LX.map((x,i)=>({x:i==0?70:i==2?320:195,y:238,hp:16+n.r*3,mx:16+n.r*3,r:5+i*3,i}));f.hits=[]}
 if(u=='dive')f.hits=[];
 if(u=='fire'){f.oil=null;f.cd=1;f.lit=0}
 if(u=='lane')f.ln=1;
 if(u=='dam'){f.lv=.25;f.fl=null;f.cd=0}
 if(u=='trap'){f.n=4;f.nt=6;f.k=0;f.tr=[]}
 if(u=='nail'){f.nx=1.2;f.w=0}
 if(u=='shade')f.sh={x:195,y:300,t:6.5,lk:0};
 if(u=='cart'){f.nx=3;f.c=0;f.all=10;f.got=0;f.need=4;f.s2=[5,7]}
 if(u=='moat'){f.fill=0;f.need=n.r?3:2;if(n.r>2&&!n.ft)f.pr3=[104,195,286].map(x=>({x,on:0,t:0})),f.xb=1}
 if(u=='wheel')f.wh=[{x:92,on:1,t:0},{x:298,on:1,t:0}];
 if(u=='seal')f.nx=1;
 Z.init(S);Y.init(S);/* 지면 받아야 할 수가 하나씩 줄어듦(셋까지) */if(f.s2)f.need-=Math.min(3,S.o.ls||0);if(S.sg&&u)f.grow=1}
const props=(S,k)=>S.en.filter(e=>e.k==k&&!e.dead);
function add(S,k,x,y,o={}){const c=EN[k];const e={id:S.id++,k,x,y,gx:x,bs:0,au:0,hp:c.hp*S.hpm,mx:c.hp*S.hpm,at:1,w:S.rnd()*9,sw:0,st:'go',a:0,pr:1,...o};S.en.push(e);S.total++;return e}
/* 접을 수 있나 · 어느 땅이 접히나 */
const canFold=S=>!(S.u=='nail'&&S.en.some(e=>e.k=='stake'&&!e.dead));
const laneOf=e=>e.gx<142?0:e.gx<249?1:2;
const inLane=(S,e)=>S.u!='lane'||laneOf(e)==S.f.ln;
function aim(S,x){if(x==null)return;S.f.px=cl(x,20,370);/* 줄을 바꾸면 들던 땅을 내려놓고 새 줄을 듦 */if(S.u=='lane'){S.f.lw=x<142?0:x<249?1:2;if(S.fold.p<.12)S.f.ln=S.f.lw}}
/* 땅을 꺾는 순간: 날아가는 적을 겨눈 쪽으로 · 땅 위의 피난민은 함께 날아감 */
function snap(S,L){const f=S.f;Z.snap(S);if(S.u=='folk')for(const v of f.v)if(v.y>268&&v.y<474&&!v.gone){v.gone=1;v.ft=0;v.fx=(v.x-195)*2;v.fy=-330;f.lost++;ev(S,'folklost',{x:v.x,y:v.y,by:'fold'})}
 if(!f.hits||!L.length)return;const tx=f.px;let ty=236,T=null;if(S.u=='bell'){T=f.posts.filter(p=>p.hp>0).sort((a,b)=>Math.abs(a.x-tx)-Math.abs(b.x-tx))[0];if(!T||Math.abs(T.x-tx)>62+70*(f.ms||0))T=null}else{const b=S.en.find(e=>e.bs&&e.up&&!e.dead);if(b&&Math.abs(b.x-tx)<66+60*(f.ms||0))T=b}
 /* 빗나갈수록 다음에는 더 잘 맞음 */f.ms=T?0:(f.ms||0)+1;const X=T?T.x:tx;for(const e of L){const v=cl((470-e.back)/198),by=470-v*290;e.cam=0;e.fx=(X+(S.rnd()-.5)*40-e.x)/.5;e.fy=(ty-by-142)/.5;e.rv*=1.4;e.aimed=1}
 f.hits.push({t:.5,n:L.length,T,x:X});f.uses++}
/* 적이 맞은 피해를 바꿈: 떠 있는 대장은 거의 안 다침 */const dmg=(S,e,d,by)=>e.k=='priest'&&by=='hand'?Math.max(d,e.mx):e.up?d*.05:(S.u=='dive'||S.u=='pull')&&e.bs&&e.dn>0?d*2.3:EN[e.k].pr&&e.k!='cart'&&!['cmd','sol','doll','hero','rift','hand','giant'].includes(by)?d*.3:d;
/* 성문이 지금 다치나 */const gate=S=>S.u=='wheel'?!S.f.wh.some(w=>w.on):S.u=='seal'?!S.en.some(e=>e.k=='priest'&&!e.dead)&&S.f.first>0:S.u=='moat'?S.f.fill>=S.f.need:true;
const ramStop=S=>S.u=='moat'&&S.f.fill<S.f.need?572:474;
/* 뽑은 탑을 놓는 자리: 다리 · 바퀴 */
/* 지금 맞혀야 할 것 가운데 x 에 가장 가까운 것. 성문이 잠긴 동안 휙 던지거나 성문 쪽에 놓은 탑은 헛되이 버리지 않고 여기로 감 */
function goal(S,x){const f=S.f;if(!S.sg||S.open)return null;if(S.u=='moat'){if(f.fill>=f.need)return null;if(f.pr3){const p=f.pr3.filter(p=>!p.on).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];return{x:p.x,y:GAPY,sp:p}}return{x:195,y:GAPY,sp:'gap'}}const near=A=>A.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];if(S.u=='wheel'){const w=near(f.wh.filter(w=>w.on));return w?{x:w.x,y:404,sp:w}:null}if(S.u=='seal'){const e=near(S.en.filter(e=>e.k=='priest'&&!e.dead));return e?{x:e.x,y:e.y,sp:null}:null}return null}
function hand(S,h){const f=S.f;if(Z.hand(S,h))return true;if(h.auto||h.ty<446){/* 다리와 쇠뇌가 함께 나오는 판은 겨눠 놓은 탑만 다리가 됨 */if(f.pr3&&h.auto&&f.fill<f.need)f.au=(f.au||0)+1;/* 휙 던지기만 해도 끝은 나게: 다섯 번에 한 번은 다리로 */const q=f.pr3&&h.auto&&f.au%5?null:goal(S,h.auto?h.fx:h.tx);if(!q)return false;h.tx=q.x;h.ty=q.y;h.sp=q.sp;h.gate=0;return true}if(f.pr3&&f.fill<f.need&&h.ty>470&&h.ty<570){const p=f.pr3.find(p=>!p.on&&Math.abs(h.tx-p.x)<46);if(p){h.tx=p.x;h.ty=GAPY;h.sp=p;h.gate=0;return true}return false}if(S.u=='moat'&&f.fill<f.need&&Math.abs(h.tx-195)<80&&h.ty>470&&h.ty<570){h.tx=195;h.ty=GAPY;h.sp='gap';h.gate=0;return true}return false}
function handHit(S,h){const f=S.f,q=h.sp;h.sp=null;if(!q||Z.handHit(S,q))return;f.uses++;if(f.pr3){q.on=1;q.t=0;f.fill++;ev(S,'bridge',{n:f.fill,all:f.fill>=f.need,x:q.x})}else if(q=='gap'){f.fill++;ev(S,'bridge',{n:f.fill,all:f.fill>=f.need})}else{q.on=0;/* 미렌 숲: 둘을 잇달아 부숴야 함 */q.tt=S.node.r==2&&!S.node.tw?9:26;q.t=q.tt;q.fx=(q.fx||0)+1;const all=!f.wh.some(w=>w.on);ev(S,'wheel',{x:q.x,all})}}
/* ── 누르기: 바위 ── */
function tap(S,x,y){const f=S.f;if(S.ph!='play'||S.pick)return false;if(S.u=='rock'&&S.fold.p<.05){let b=null,d=46;for(const s of f.sl){const q=Math.hypot(s.x-x,(s.y-14-y));if(q<d)d=q,b=s}if(b){if(b.cd>0)return'no';b.cd=9.5;f.uses++;f.roll.push({x:b.x,y:b.y,v:b.sd?-1:1,h:new Set(),t:0,n:0});ev(S,'rolls',{x:b.x,y:b.y});return true}}return false}
/* ── 상황 단추: 기름 · 둑 · 덫 ── */
function dev(S){const f=S.f;if(S.u=='fire')return f.oil&&!f.lit?{k:'light',nm:'불붙이기',rd:1,q:1}:{k:'oil',nm:'기름 긋기',rd:f.cd<=0&&!f.lit,q:1-f.cd/7,dr:1};if(S.u=='dam')return{k:'dam',nm:'둑 터뜨리기',rd:!f.fl&&f.lv>.2,q:f.lv,full:f.lv>=1};if(S.u=='trap')return{k:'trap',nm:['가시 덫','구덩이','덩굴 덫'][f.k%3],rd:f.n>0,q:f.n>=4?1:1-f.nt/5,n:f.n,dr:1};return null}
function use(S,P){const f=S.f,D=dev(S);if(!D||!D.rd||S.ph!='play'||S.pick)return false;
 if(D.k=='dam'){f.fl={t:0,lv:f.lv,h:new Set(),y:240,n:0};f.lv=0;f.uses++;ev(S,'flood',{lv:f.fl.lv});return true}
 if(D.k=='light'){f.lit=4.6;f.uses++;let n=0;for(let i=0;i<f.oil.length;i+=2){const[x,y]=f.oil[i];S.zn.push({x,y,rx:30,ry:22,t:4.4,l:4.4,k:'oil',d:26*S.hpm,a:i*.012})}for(const e of S.en)if(onOil(f,e)){n++;e.burn=2}ev(S,'ignite',{n,P:f.oil});return true}
 if(D.k=='oil'){/* 350 만큼 그을 수 있음 */const L=[];let q=0;for(const p of P||[]){const x=cl(p[0],24,366),y=cl(p[1],230,548),a=L[L.length-1];if(!a){L.push([x,y]);continue}const d=Math.hypot(x-a[0],y-a[1]),m=Math.floor(d/13);for(let j=1;j<=m&&q<350;j++){L.push([a[0]+(x-a[0])*j/m,a[1]+(y-a[1])*j/m]);q+=13}}if(L.length<4)return false;f.oil=L;ev(S,'oil',{});return true}
 if(D.k=='trap'){const p=P&&P[P.length-1];if(!p||p[1]>556||p[1]<222)return false;const x=cl(p[0],36,354),y=cl(p[1],240,545);f.n--;f.uses++;f.tr.push({k:f.k%3,x,y,n:[3,6,1][f.k%3],cd:.3,a:0,h:new Set()});f.k++;ev(S,'trapset',{x,y});return true}
 return false}
const onOil=(f,e)=>f.oil&&!e.fly&&!e.bs&&alive(e)&&f.oil.some((p,i)=>i%2==0&&Math.abs(p[0]-e.x)<30&&Math.abs(p[1]-e.y)<22);
/* 이 적이 지금 걷는 빠르기에 곱함 */const slow=(S,e)=>S.u=='fire'&&!S.f.lit&&onOil(S.f,e)?.4:S.u=='beam'?Y.slow(S,e):1;
/* 이겼나: 0 아직 · 1 이김 · null 평소 규칙대로 */
const u3=S=>NIGHT.includes(S.u);
function won(S){const f=S.f;if(NEW.includes(S.u)){const w=Z.won(S);if(w!==null)return w}if(u3(S))return Y.won(S);if(S.u=='bell')return f.posts.every(p=>p.hp<=0)?1:0;if(S.u=='dive')return f.bd?1:0;if(S.u=='folk')return f.out>=f.all&&f.v.length==0?null:0;if(S.u=='cart')return f.c>=f.all&&!S.en.some(e=>e.k=='cart'&&!e.dead)?f.got>=f.need?1:(Z.lose(S,'수레를 너무 많이 보냈어요'),0):0;return null}
function step(S,dt){const f=S.f,u=S.u;f.t+=dt;Z.step(S,dt);if(!u)return;Y.step(S,dt);
 if(f.grow)for(const w of S.tws)if(!w.on&&!S.open&&(w.gr=(w.gr??9.5)-dt)<=0){w.on=1;w.p=0;w.gr=9.5;ev(S,'regrow',{x:w.x,y:w.y})}
 if(u=='rock'){for(const s of f.sl)s.cd=Math.max(0,s.cd-dt);for(const r of f.roll){r.t+=dt;r.x+=r.v*(150+r.t*620)*dt;for(const e of S.en)if(alive(e)&&!e.fly&&!r.h.has(e.id)&&Math.abs(e.x-r.x)<34&&Math.abs(e.y-r.y)<34+(e.bs?20:0)&&!r.rm){r.h.add(e.id);if(e.k=='clam'&&!(e.ice>0)&&!(e.st2>0)&&!(e.lock>0)&&!(e.flo>0)){r.rm=1;e.st2=.9;ev(S,'rockstop',{x:e.x,y:e.y,n:r.n});continue}cut(S,e);hurt(S,e,150*S.hpm*(e.bs?.9:1),{by:'rock',big:1});if(e.dead){r.n++;S.best=Math.max(S.best,r.n)}else e.st2=1.4;ev(S,'bump',{x:e.x,y:e.y})}if(r.x<-50||r.x>440){r.rm=1;ev(S,'rollend',{n:r.n,x:r.x,y:r.y})}}f.roll=f.roll.filter(r=>!r.rm)}
 if(u=='folk'){if(f.out<f.all&&(f.nx-=dt)<=0){f.nx=7.6;for(let i=0;i<3;i++){f.v.push({i:f.out++,x:150+i*45+(S.rnd()-.5)*20,gx:95+i*100,y:212-i*5,hp:4.2+S.node.r*1.8,w:S.rnd()*6})}ev(S,'folk',{})}
  for(const v of f.v){if(v.gone){v.ft+=dt;continue}const C=S.cmd,led=C.down<=0&&Math.hypot(v.x-C.x,v.y-C.y)<105;v.led=led;let n=0;for(const e of S.en)if(alive(e)&&!e.pr&&Math.hypot(e.x-v.x,(e.y-v.y)*1.2)<EN[e.k].r+13&&!(e.ice>0)&&!(e.st2>0)&&!(e.lock>0))n++;v.hn=n;if(n){v.hp-=dt*Math.min(3,n)*.8;v.fl=.1}v.fl=Math.max(0,(v.fl||0)-dt);v.w+=dt*(led?1.8:1);v.y+=(led?74:n?20:37)*(.55+.45*(v.y-206)/368)*dt;v.x+=(v.gx-v.x)*dt*.4;if(v.hp<=0){v.gone=1;v.ft=0;v.fx=v.fy=0;f.lost++;ev(S,'folklost',{x:v.x,y:v.y})}else if(v.y>566){v.rm=1;f.ok++;ev(S,'folkok',{x:v.x,y:v.y})}}
  f.v=f.v.filter(v=>!v.rm&&!(v.gone&&v.ft>1.2));if(f.lost>f.all-f.need&&S.ph=='play'){S.ph='lose';f.why='피난민을 너무 많이 잃었어요';ev(S,'lose')}}
 if(f.hits)f.hits=f.hits.filter(h=>{if((h.t-=dt)>0)return true;const T=h.T;if(!T){ev(S,'miss',{x:h.x});return false}if(u=='bell'){T.hp=Math.max(0,T.hp-h.n);ev(S,'posthit',{x:T.x,y:T.y,n:h.n,dead:T.hp<=0,left:f.posts.filter(p=>p.hp>0).length})}else if(T.up){T.hitn=(T.hitn||0)+h.n;ev(S,'posthit',{x:T.x,y:T.y,n:h.n,boss:1});if(T.hitn>=T.need)fall(S,T)}return false});
 if(u=='bell')for(const p of f.posts)if(p.hp>0&&(p.r-=dt)<=0){p.r=11;p.rg=1;S.haste=Math.max(S.haste,2.6);ev(S,'ring',{x:p.x,y:p.y})}else p.rg=Math.max(0,(p.rg||0)-dt);
 if(u=='dive'){const b=S.en.find(e=>e.bs);if(b&&!f.b){f.b=b;b.up=1;b.need=13+S.node.r;b.hitn=0;b.ft0=6}const e=f.b;if(e){if(e.dead){if(!f.bd){f.bd=1;for(const o of S.en)if(alive(o))hurt(S,o,1e6,{q:1})}}else if(e.up&&S.pi>=S.plan.length&&!S.q.length&&!S.en.some(o=>o!==e&&alive(o)))fall(S,e);else if(e.up){f.bt=(f.bt||0)+dt;e.y+=(262-e.y)*Math.min(1,dt*2);e.x=195+Math.sin(f.bt*.62)*122;e.mv=1;e.w+=dt;if((e.ft0-=dt)<=0){e.ft0=5.2;S.spit={x:e.x,y:e.y-70,t:0,tx:cl(e.x+(S.rnd()-.5)*120,60,330)};e.sw=.42;ev(S,'spit',{x:e.x,y:e.y})}}else if((e.dn-=dt)<=0){e.up=1;e.hitn=0;e.ft0=4;ev(S,'rise',{x:e.x,y:e.y})}}
  if(S.spit){S.spit.t+=dt;if(S.spit.t>=1){hurtWall(S,7);ev(S,'boom',{x:S.spit.tx,y:585});S.spit=null}}}
 if(u=='fire'){if(f.lit>0){f.lit-=dt;if(f.lit<=0){f.lit=0;f.oil=null;f.cd=7}}else if(!f.oil)f.cd=Math.max(0,f.cd-dt)}
 if(u=='dam'){if(f.fl){const w=f.fl;w.t+=dt;w.y=240+w.t*460;const hw=62+118*w.lv;for(const e of S.en)if(alive(e)&&!e.fly&&!w.h.has(e.id)&&Math.abs(e.x-195)<hw*(.6+.4*cl((e.y-206)/300))&&e.y<w.y&&e.y>w.y-130){w.h.add(e.id);cut(S,e);hurt(S,e,(14+165*w.lv*w.lv)*S.hpm*(e.bs?1.4:1),{by:'flood',big:1});if(e.dead){w.n++;S.best=Math.max(S.best,w.n)}else if(!e.bs){/* 물이 모자라면 살아남은 적이 성벽까지 떠내려옴 */e.y=Math.min(548,e.y+70*(1.3-w.lv));e.st2=.7}}if(w.t>.95){ev(S,'floodend',{n:w.n,lv:w.lv});f.fl=null}}else f.lv=Math.min(1,f.lv+dt/12.5)}
 if(u=='trap'){if(f.n<4&&(f.nt-=dt)<=0){f.nt=4.6;f.n++}if(f.n>=4)f.nt=4.6;/* 앞으로 올 길 */f.nxt=[];for(let i=S.pi;i<S.plan.length&&S.plan[i][0]<S.t+3.6;i++)f.nxt.push({x:S.plan[i][3],t:S.plan[i][0]-S.t,k:S.plan[i][1]});
  for(const t of f.tr){t.cd-=dt;t.a=Math.min(1,t.a+dt*4);if(t.cd>0||t.n<=0)continue;const R=t.k==2?64:34,A=S.en.filter(e=>alive(e)&&!e.fly&&!(e.lock>0)&&Math.hypot(e.x-t.x,(e.y-t.y)*1.3)<R);if(t.k==0&&A.length){t.cd=.75;t.n--;t.up=.3;for(const e of A.slice(0,9)){hurt(S,e,82*S.hpm,{by:'trap',big:1})}ev(S,'trapgo',{x:t.x,y:t.y,k2:0})}
   else if(t.k==1){for(const e of A)if(!e.bs&&t.n>0&&Math.hypot(e.x-t.x,(e.y-t.y)*1.3)<27&&!t.h.has(e.id)){t.h.add(e.id);t.n--;e.sink=1;hurt(S,e,1e6,{q:1,by:'trap'});ev(S,'trapgo',{x:t.x,y:t.y,k2:1})}}
   else if(t.k==2&&A.filter(e=>Math.hypot(e.x-t.x,(e.y-t.y)*1.3)<40).length>=3){t.n=0;t.hold=3.4;for(const e of A){e.lock=e.bs?1.2:3.4;e.lx=t.x+(e.x-t.x)*.5;e.ly=t.y+(e.y-t.y)*.5;cut(S,e)}ev(S,'trapgo',{x:t.x,y:t.y,k2:2})}}
  for(const t of f.tr){t.up=Math.max(0,(t.up||0)-dt);if(t.hold>0)t.hold-=dt;if(t.n<=0&&!(t.hold>0))t.out=(t.out||0)+dt}f.tr=f.tr.filter(t=>!(t.out>.4))}
 if(u=='nail'){const A=props(S,'stake'),done=S.pi>=S.plan.length&&!S.q.length;if(!A.length&&!done&&(f.nx-=dt)<=0){f.nx=9.5;f.w++;const m=S.node.r>1&&S.node.k!='b'?4:3,a=(S.rnd()-.5)*.9;/* 한 줄로 이어지게 박힘: 땅 가르기로 한 번에 벨 수 있음 */for(let i=0;i<m;i++){const q=(i-(m-1)/2)/(m-1)*2;add(S,'stake',195+q*122,cl(418+q*a*70+(S.rnd()-.5)*8,366,458),{hp:EN.stake.hp*S.hpm,drop:.35})}ev(S,'stakes',{})}
  if(f.had&&!A.length)ev(S,'freed',{});f.had=A.length}
 if(u=='shade'){const s=f.sh,C=S.cmd;s.t-=dt;if(s.t>1.15){const dx=C.x-s.x,dy=C.y-s.y,d=Math.hypot(dx,dy)||1,v=Math.min(d,92*dt);s.x+=dx/d*v;s.y+=dy/d*v}else if(!s.lk){s.lk=1;ev(S,'shadelock',{x:s.x,y:s.y})}
  if(s.t<=0){let n=0;for(const e of S.en)if(alive(e)&&Math.hypot(e.x-s.x,(e.y-s.y)*1.25)<98){cut(S,e);hurt(S,e,210*S.hpm*(e.bs?1.2:1),{by:'shade',big:1});if(e.dead)n++;else e.st2=1.2}S.best=Math.max(S.best,n);const near=C.down<=0&&Math.hypot(C.x-s.x,(C.y-s.y)*1.25)<72;if(near)hitMan(S,C,1e4);for(const m of S.sq)if(!(m.down>0)&&Math.hypot(m.x-s.x,m.y-s.y)<70)hitMan(S,m,45);if(s.y>500)hurtWall(S,9);S.zn.push({x:s.x,y:s.y,rx:74,ry:50,t:2.6,l:2.6,k:'fire',d:16*S.hpm});ev(S,'shadehit',{x:s.x,y:s.y,n,hero:near});if(n)f.uses++;s.t=6;s.lk=0}}
 if(u=='cart'){if(f.c<f.all&&(f.nx-=dt)<=0){f.nx=3.7;const sd=f.c%2,y=[330,410,300,440,360,420,310,390][f.c%8],pw=f.c==2||f.c==6?1:0;add(S,'cart',sd?424:-34,y,{sd,pw,v:(58+f.c*4.4)*(sd?-1:1)});f.c++;ev(S,'cartin',{y,sd})}for(const e of S.en)if(e.k=='cart'){if(e.dead){if(!e.got){e.got=1;if(e.pw){f.got=Math.max(0,f.got-1);S.bq.push({x:e.x,y:e.back||e.y,r:120,d:90*S.hpm,t:.05,k:'boom'});ev(S,'cartboom',{x:e.x,y:e.back||e.y,n:f.got})}else{f.got++;S.kill+=7;ev(S,'cartget',{x:e.x,y:e.y,n:f.got})}}}else if(e.st!='fling'&&!(e.ice>0)&&!(e.st2>0)&&!(e.flo>0)&&!(e.lock>0)){e.x+=e.v*dt;e.w+=dt;if(e.x<-46||e.x>436)e.rm=1}}}
 if(u=='wheel'&&!S.open){const on=f.wh.filter(w=>w.on).length;for(const w of f.wh)/* 고치는 것은 바퀴마다 한 번뿐 */if(!w.on&&on&&w.fx<(w.tt<20?4:2)){if((w.t-=dt)<=0){w.on=1;ev(S,'wheelfix',{x:w.x})}}}
 if(u=='seal'&&!S.open){const A=props(S,'priest');if(!f.first||(!A.length&&(f.nx-=dt)<=0)){f.nx=19;f.fx=null;f.first=(f.first||0)+1;/* 오래 걸리면 사제가 줄어듦 */for(const[x,y]of(f.first%2?[[48,474],[342,474],[48,560]]:[[342,560],[48,500],[342,462]]).slice(0,f.first>4?1:f.first>2?2:3))add(S,'priest',x,y);ev(S,'sealup',{})}/* 셋이 한꺼번에 쓰러져 있어야 열림: 남은 사제가 쓰러진 사제를 일으킴 */const G=f.pr||=[];for(const e of A)if(!G.includes(e))G.push(e);f.pr=G.filter(e=>{if(!e.dead)return true;if(!A.length)return false;e.rz=(e.rz??24)-dt;if(e.rz>0)return true;add(S,'priest',e.x,e.y);ev(S,'heal2',{x:e.x,y:e.y});return false});if(f.had&&!A.length)ev(S,'sealdown',{});f.had=A.length}}
function fall(S,e){e.up=0;e.dn=9;e.y=372;e.st2=6.5;e.hitn=0;e.x=cl(e.x,90,300);S.f.uses++;S.cd.fold=Math.min(S.cd.fold,1.5);ev(S,'fall',{x:e.x,y:e.y})}
return{x:Z,y:Y,goal,plan,init,step,canFold,inLane,aim,snap,dmg,gate,ramStop,hand,handHit,tap,dev,use,slow,won,laneOf}}
