// 함락전(요새) 규칙: 파성추를 성문까지 데려가 문을 부수고, 튀어나온 대장을 잡으면 깃발이 바뀜. 우리 편 움직임은 siege_sim.js 와 같음
// S.gate = 우리 파성추 체력(다하면 짐), S.eg = 적 성문. 파성추는 스스로 가지만 적이 달라붙거나 말뚝이 막으면 멈춤 → 내가 돌격대로 길을 엶
import*as R from'./siege_sim.js?v=8c0907ee15';
const hy=Math.hypot,cl=(v,a,b)=>v<a?a:v>b?b:v,{say,lose,hurt,FOE}=R;
export const WZ=.90,HZ=.79;
/* 세기 조절판: 파성추 빠르기 · 문 때리는 힘 · 파성추가 맞는 몫 */
export const TUNE={v:.0165,bang:36,share:.34};
/* 우리 사다리: 파성추가 at 까지 오면 걸림. 돌격대가 곁에 있으면 near, 아니면 slow 빠르기로 오름 → 다 오르면 그쪽 성벽을 차지(망루 꺾임 · 뛰어내리는 적 half 만큼 줄어듦 · 위에서 활) */
export const LAD={u:.62,z:.80,at:.30,near:.10,slow:.012,half:.25};
const eng=(S,k,u,z,q=1)=>{const hp=FOE[k].hp*S.hm*q;S.mob.push({i:S.id2++,k,u,c:u,z,hp,mx:hp,t:0,hit:9,fl:0,st:0,cd:2+S.rnd()*2,lb:7+(u>0?4:0)})};
export function make(id,A={},rnd=Math.random){const S=R.make(id,A,rnd);S.storm=1;S.ram={u:0,z:.08,mv:0,hit:0};S.lads=0;S.lad=[-1,1].map(s=>({s,u:s*LAD.u,p:0,near:0,done:0,cd:.5}));S.ph='push';S.z=S.tz=.37;S.eg=S.egm=S.d.eg*S.hm/1.75;S.bn=[];S.lob=[];S.cdg=1;S.loop=0;for(const u of[-1.1,1.1])eng(S,'watch',u,WZ-.02);eng(S,'stake',0,.45);eng(S,'stake',0,.65);return S}
/* 돌격대가 맞음 */
const beat=(S,d,w)=>{if(S.down>0)return;const h=S.m.w&&w?.5:0;S.wd+=d*h;S.hp-=d*(1-h)*(S.lk=='bear'?.6:1);if(S.wd>26){S.wd=0;lose(S,'w',1,S.x,S.z)}if(S.hp<=0){S.down=6;say(S,{k:'down',u:S.x,z:S.z})}};
const ramHit=(S,d)=>{S.gate-=d;S.ram.hit=.2;say(S,{k:'gate',u:0,z:S.ram.z})};
export function step(S,dt){if(S.over)return;S.t+=dt;const rnd=S.rnd,M=S.ram;let W=S.d.w;
 /* 문이 안 깨지면 적이 더 세게 계속 나옴 */if(S.wi>=W.length&&S.ph!='boss'){S.loop++;const L=S.d.w.filter(q=>FOE[q[1]]).slice(-6),b=L[0][0];S.d={...S.d,w:[...W,...L.map(q=>[S.t+2+q[0]-b,q[1],q[2],Math.round(q[3]*1.12)])]};W=S.d.w}
 while(S.wi<W.length&&W[S.wi][0]<=S.t){const n=S.mob.length,q=W[S.wi++];if(S.ph=='boss'&&FOE[q[1]]&&S.mob.length>14)continue;R.spawn(S,q);/* 성벽 위에서 뛰어내림 */for(let i=n;i<S.mob.length;i++){const m=S.mob[i];m.z=.80+rnd()*.05;m.u=cl(m.u,-.9,.9);m.jp=.5+(i-n)*.035}/* 차지한 성벽 쪽은 뛰어내리는 적이 줄어듦 */if(S.lad.some(l=>l.done))S.mob=S.mob.filter((m,i)=>i<n||!S.lad.some(l=>l.done&&l.s*m.u>0)||rnd()>=LAD.half)}
 R.troops(S,dt);if(M.hit>0)M.hit-=dt;
 /* ── 파성추 ── */let near=0,block=0;for(const m of S.mob){if(m.at==2)near++;if(m.k=='stake'&&m.hp>0&&m.z>M.z&&m.z-M.z<.12)block=1}S.near=near;M.block=block;M.mv=0;
 if(S.ph=='push'){if(!block){const v=TUNE.v*(1+.03*Math.min(12,S.m.t))*(near?near<5?.45:.1:1)*(S.buff>0?1.5:1);M.z+=v*dt;M.mv=v>.006?1:0}if(M.z>=HZ){M.z=HZ;S.ph='gate';S.cdg=1;say(S,{k:'reach'})}}
 else if(S.ph=='gate'){if(near<7&&(S.cdg-=dt)<=0){S.cdg=1.5/(S.buff>0?1.4:1);const d=TUNE.bang*(1+.03*Math.min(12,S.m.t))*(1+.1*S.arm);S.eg-=d;M.bang=.35;say(S,{k:'bang',d});if(S.eg<=0){S.eg=0;S.ph='boss';say(S,{k:'breach'});for(const m of S.mob)if(!R.isEng(m)&&m.hp>0){m.st=Math.max(m.st,1.4);m.at=0}const hp=FOE.boss.hp*S.hm*.8;S.boss={i:S.id2++,k:'boss',look:'phar',u:0,z:WZ+.02,hp,mx:hp,t:0,hit:9,fl:0,st:0,cd:0,sl:3.5};S.mob.push(S.boss);say(S,{k:'boss',look:'phar'})}}}
 /* 대장전: 파성추는 뒤로 빠져 자리를 비움 */else M.z+=(.34-M.z)*Math.min(1,dt*1.4);if(M.bang>0)M.bang-=dt;
 ladders(S,dt);
 /* ── 적 ── */let bite=0;for(const m of S.mob){m.t+=dt;m.hit+=dt;m.fl-=dt;if(m.st>0)m.st-=dt;if(m.hp<=0||m.k=='stake')continue;
  if(m.k=='watch'){watch(S,m,dt);continue}if(m.k=='boss'){boss(S,m,dt);continue}
  if(m.jp>0){m.jp-=dt;continue}if(m.kb>0){const k=Math.min(m.kb,dt*.7);m.kb-=k;m.z=Math.min(.88,m.z+k);continue}if(m.st>0)continue;const q=FOE[m.k];
  if(S.down<=0&&hy(m.u-S.x,m.z-S.z)<.15){m.at=3;m.cd-=dt;m.tf=S.x>m.u?1:-1;if(m.cd<=0){m.cd=.75;if(bite++<7){m.lg=.25;beat(S,q.d,1);say(S,{k:'clash',u:m.u,z:m.z})}}continue}
  /* 빠른 개는 나를, 나머지는 파성추를 노림 */const me=S.down<=0&&(m.k=='fast'||m.i%5==0),tu=me?S.x:((m.i*7%9)-4)*.062,tz=me?S.z:Math.min(.87,M.z+.10+(m.i%3)*.035),a=tu-m.u,b=tz-m.z,l=hy(a,b);
  if(l>.035){m.at=0;const v=q.v*(m.k=='boar'?1.5:1.15)*dt;m.u+=a/l*Math.min(l,v);m.z+=b/l*Math.min(l,v);if(Math.abs(a)>.05)m.tf=a>0?1:-1}
  else if(!me){m.at=2;m.cd-=dt;if(m.cd<=0){m.cd=.75;m.lg=.25;const d=q.d*(S.shield>0?.25:1);if(S.m.t){R.guard(S,q.d*(1-TUNE.share),m.u);ramHit(S,d*TUNE.share)}else ramHit(S,d);say(S,{k:'clash',u:m.u,z:m.z})}}}
 /* 날아온 뼈 · 돌 */for(const b of S.bn){b.t+=dt;if(b.t>=b.T){b.dead=1;if(b.me){if(hy(S.x-b.tu,S.z-b.tz)<.13)beat(S,b.d,1)}else ramHit(S,b.d*(S.shield>0?.3:1));say(S,{k:'bone',u:b.tu,z:b.tz})}}S.bn=S.bn.filter(b=>!b.dead);
 for(const b of S.lob){b.t-=dt;if(b.t<=0){b.dead=1;say(S,{k:'boom',u:b.u,z:b.z,r:.19,by:'foe'});if(S.down<=0&&hy(S.x-b.u,(S.z-b.z)*1.2)<.19){beat(S,46,0);lose(S,'w',2,S.x,S.z)}else say(S,{k:'dodge'})}}S.lob=S.lob.filter(b=>!b.dead);
 S.mob=S.mob.filter(m=>m.hp>0);R.carts(S,dt);
 if(S.gate<=0){S.gate=0;S.over=-1;say(S,{k:'break'})}else if(S.boss&&S.boss.hp<=0){S.over=1;for(const m of S.mob)say(S,{k:'die',m,by:'lead',u:m.u,z:m.z});S.mob=[];S.lob=[];S.bn=[];say(S,{k:'win'})}S.wall[0]=S.gate/S.gmx}
function ladders(S,dt){if(!S.lads){if(S.ph=='push'&&S.ram.z>=LAD.at){S.lads=1;say(S,{k:'lift'})}return}
 for(const l of S.lad){if(l.done){if((l.cd-=dt)<=0){l.cd=.55;let b=null,v=.55;for(const m of S.mob){if(m.hp<=0||R.isEng(m)||m.jp>0)continue;const q=hy(m.u-l.u,m.z-WZ);if(q<v){v=q;b=m}}if(b)S.sh.push({h:'man',u:l.u*1.3,z:WZ-.06,to:b,v:1.6,d:5*(1+.22*S.arm),by:'a',s:0})}continue}if(S.ph=='boss')continue;l.near=S.down<=0&&S.m.w>0&&hy(S.x-l.u,S.z-LAD.z)<.26?1:0;l.p+=(l.near?LAD.near*(1+.04*S.m.w):LAD.slow)*dt;if(l.p>=1){l.p=1;l.done=1;l.near=0;S.took=(S.took||0)+1;say(S,{k:'take',s:l.s,u:l.u,z:WZ});for(const m of S.mob)if(m.k=='watch'&&m.u*l.s>0&&m.hp>0)hurt(S,m,9e5,'w')}}}
/* 망루: 뼈다귀를 던지고, 가끔 큰 돌(떨어질 자리가 보여 피할 수 있음) */
function watch(S,m,dt){m.cd-=dt;m.lb-=dt;if(m.cd<=0){m.cd=1.7;const me=S.down<=0&&S.z>.34&&S.rnd()<.5,tu=me?S.x:(S.rnd()-.5)*.1,tz=me?S.z:S.ram.z;m.th=.3;S.bn.push({u:m.u,z:m.z,tu,tz,t:0,T:.75,me,d:FOE.watch.d})}
 if(m.lb<=0){m.lb=9;if(S.down<=0){m.th=.4;S.lob.push({u:S.x,z:S.z,u0:m.u,t:1.35,T:1.35});say(S,{k:'lob',u:m.u,z:m.z})}}}
/* 대장: 겨눈 뒤 파성추로 돌진. 함성으로 끊거나 방패로 받으면 넘어짐 */
function boss(S,m,dt){const M=S.ram;if(m.ph=='stun'){if(m.st<=0)m.ph='back';return}
 if(m.ph=='warn'){m.pt-=dt;if(m.pt<=0){m.ph='dash';say(S,{k:'dash',u:m.u})}return}
 if(m.ph=='dash'){m.z-=1.1*dt;const bear=S.lk=='bear'&&S.down<=0&&Math.abs(S.x-m.u)<.2&&Math.abs(S.z-m.z)<.1,at=m.z<=M.z+.12;if(bear||at&&(S.shield>0||S.m.t>=7)){m.ph='stun';m.st=4;R.guard(S,40,m.u);say(S,{k:'block',u:m.u,z:m.z});return}
  if(!m.hitS&&S.down<=0&&hy(S.x-m.u,S.z-m.z)<.14){m.hitS=1;beat(S,45,0);say(S,{k:'slam',u:S.x,z:S.z})}if(at){ramHit(S,S.gmx*.10);if(S.m.t)lose(S,'t',Math.min(2,S.m.t),0,M.z);say(S,{k:'gate',u:0,z:M.z,big:2});m.ph='back'}return}
 if(m.ph=='back'){m.hitS=0;m.z+=.3*dt;if(m.z>=.74){m.ph=null;m.sl=4.5}return}
 if(m.z>.74){m.z-=.12*dt;return}/* 옆으로 나를 따라옴 */if(S.down<=0)m.u+=cl(cl(S.x,-.45,.45)-m.u,-.12*dt,.12*dt);const n=S.down<=0&&hy(S.x-m.u,S.z-m.z)<.28;m.cd-=dt;if(n&&m.cd<=0){m.cd=1.5;m.lg=.3;beat(S,16,1);say(S,{k:'slam',u:S.x,z:S.z})}
 m.sl-=dt;if(m.sl<=0){m.ph="warn";m.pt=1.8;m.sl=7;say(S,{k:'charge',u:m.u})}}
