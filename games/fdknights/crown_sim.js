// 되찾는 왕국 · 싸움 규칙(그림 없음, 시험 도구와 같이 씀). 가로 u = -1..1, 깊이 z = 0(성벽) .. 1.3(먼 곳)
const cl=(v,a,b)=>v<a?a:v>b?b:v;
export const MOB={dog:{hp:4,v:.086,d:1.9,sc:1},fast:{hp:3,v:.135,d:1.6,sc:.92},iron:{hp:17,v:.064,d:3,sc:1.12},boar:{hp:30,v:.072,d:5,sc:1.1},crow:{hp:7,v:.105,d:0,sc:1},boss:{hp:420,v:.062,d:26,sc:3.5}};
/* 영웅: 쏘는 간격 · 힘 · 굵기 · 뚫는 수 · 터지는 넓이 · 큰 기술 간격 */
export const HERO={lion:{cd:1.0,d:3.2,r:.15,p:2,s:0,ult:12},eagle:{cd:.9,d:3.4,r:.05,p:3,s:0,ult:13},bear:{cd:1.05,d:2.6,r:.10,p:0,s:0,ult:15},fox:{cd:1.3,d:4.2,r:.07,p:0,s:.24,ult:14}};
const V0=.075,CAP=44,REACH=.98;
/* 싸움터: L = 길 수, w = [때, 길, 무엇, 수] · 길 -1 은 모든 길 */
export const STAGE={
 bridge:{hm:1.3,rm:0.012,wm:2.2,L:2,gold:30,w:[[.2,0,'cage',2],[1.5,1,'dog',4],[6,1,'cage',3],[7,0,'dog',6],[11,1,'dog',5],[12.5,0,'bell',1],[16,1,'fast',7],[18,0,'crate','rate'],[21,1,'cage',4],[22.5,0,'dog',8],[27,1,'dog',7],[29,0,'cage',5],[32,1,'iron',3],[33,1,'dog',8],[35,0,'dog',10],[38,1,'fast',7]]},
 forest:{hm:2.05,rm:0.02,L:3,gold:45,w:[[.2,1,'cage',2],[1,0,'dog',5],[3,2,'cage',3],[6,2,'dog',7],[7,1,'crow',2],[9,0,'crate','rate'],[11,1,'dog',8],[13,2,'bell',1],[14.5,0,'dog',8],[18,1,'cage',4],[19,2,'fast',9],[22,0,'iron',4],[24,1,'crate','fire'],[25,2,'dog',12],[28,0,'cage',5],[29,1,'crow',4],[31,2,'iron',4],[33,1,'dog',14],[36,2,'bell',1],[37,0,'dog',14],[41,1,'iron',5],[42,2,'fast',14],[44,0,'dog',12]]},
 camp:{hm:1.65,rm:0.025,L:2,gold:60,boss:1,w:[[.2,1,'cage',3],[1,0,'dog',7],[5,1,'boar',2],[7,0,'crate','fire'],[9,1,'dog',10],[11,0,'cage',4],[14,1,'bell',1],[15,0,'boar',3],[19,1,'dog',12],[21,0,'cage',5],[23,1,'crate','rate'],[25,0,'iron',5],[27,1,'boss','boar'],[31,0,'dog',14],[34,1,'cage',6],[37,0,'boar',3],[41,0,'bell',1],[43,1,'dog',12],[48,1,'fast',9]]},
 keep:{hm:1.8,rm:0.028,L:3,gold:90,boss:1,w:[[.2,1,'cage',3],[1,0,'dog',8],[3,2,'cage',4],[6,1,'iron',4],[8,0,'crate','rate'],[9,2,'dog',12],[12,1,'bell',1],[13,0,'boar',3],[16,2,'crow',5],[17,0,'cage',5],[19,1,'dog',14],[22,2,'crate','fire'],[23,0,'iron',6],[26,1,'cage',6],[28,2,'fast',16],[31,1,'boss','phar'],[34,0,'dog',14],[36,2,'bell',1],[39,0,'boar',3],[42,2,'dog',14],[45,0,'crate','pierce'],[46,2,'iron',6],[50,0,'cage',6],[53,2,'fast',16],[57,0,'dog',14]]}};
export const lane=(L,i)=>-1+(2*i+1)/L;
export function make(id,A={},rnd=Math.random){const d=STAGE[id],W=100*(d.wm||1.25)+(A.wall||0);
 return{id,d,L:d.L,t:0,rnd,wi:0,x:0,tx:0,men:A.men??3,arm:A.arm||0,hero:(A.hero||['lion']).map((k,i)=>({k,cd:.3+i*.23,u:7+i*3,n:0})),mcd:[],wall:Array(d.L).fill(W),wmx:W,hm:A.hm??d.hm??1,rm:A.rm??d.rm??.006,mob:[],pz:[],sh:[],ev:[],wb:[],w:{rate:0,fire:0,pierce:0},slam:null,over:0,kill:0,got:0,lost:0,id2:0,miss:0}}
/* 부대 자리: 영웅은 앞줄, 병사는 뒤로 여러 줄 */
export const cols=n=>Math.min(9,Math.max(3,Math.ceil(Math.sqrt(n*2.4))));
export function slot(S,i){const c=cols(S.men),r=Math.floor(i/c),k=Math.min(c,S.men-r*c);return{u:((i%c)-(k-1)/2)*.175,r}}
export const hslot=(S,i)=>(i-(S.hero.length-1)/2)*.30;
export const half=S=>Math.max(cols(S.men)*.0875*(S.men?1:0),S.hero.length*.15);
const hurt=(S,m,d,sp)=>{if(m.hp<=0)return;m.hp-=d;m.hit=0;m.fl=.07;S.ev.push({k:'hit',u:m.u,z:m.z,d});if(m.hp<=0){S.kill++;S.ev.push({k:'die',m})}};
const join=(S,n,u,z,w)=>{const a=Math.min(n,CAP-S.men);S.men+=a;S.got+=a;S.ev.push({k:'join',n:a,u,z,w})};
function hitPz(S,p,d){if(p.gone)return;p.hit=0;if(p.k=='bell'){p.acc+=d;while(p.acc>=p.need&&p.n<24){p.acc-=p.need;p.n++;p.need=3.2+p.n*.55;S.ev.push({k:'ding',p})}return}
 p.hp-=d;S.ev.push({k:'chip',u:p.u,z:p.z});if(p.hp<=0){p.gone=1;S.ev.push({k:'open',p});if(p.k=='cage')join(S,p.n,p.u,p.z,'cage');else{S.w[p.n]++;S.ev.push({k:'arm',w:p.n})}}}
function boom(S,u,z,r,d,x){S.ev.push({k:'boom',u,z,r});for(const m of S.mob)if(m!==x&&Math.abs(m.u-u)<r&&Math.abs(m.z-z)<r*.75)hurt(S,m,d);}
/* 영웅의 큰 기술 */
function ult(S,h,u){S.ev.push({k:'ult',h:h.k,u});if(h.k=='lion')S.sh.push({u,z:0,v:.95,d:14,r:.36,p:99,h:'lionU',seen:new Set});
 else if(h.k=='eagle')S.rain={t:2.4,n:0};
 else if(h.k=='bear'){for(let i=0;i<S.L;i++)S.wall[i]=Math.min(S.wmx,S.wall[i]+S.wmx*.28);for(const m of S.mob)if(m.z<.3&&m.k!='boss'){m.z+=.16;hurt(S,m,4)}}
 else if(h.k=='fox'){const l=S.mob.filter(m=>m.hp>0&&m.z<1.05).sort((a,b)=>b.mx-a.mx||a.z-b.z)[0];if(l)S.sh.push({u:l.u,z:l.z,v:0,d:16,r:0,p:0,h:'meteor',fall:.55})}}
function spawn(S,L,k,n){const c=lane(S.L,L),w=.72/S.L;
 if(k=='cage'||k=='crate'||k=='bell'){const hp=k=='cage'?6+n*3.6+S.t*(.45+n*.14):k=='crate'?16+S.t*1.25:0;S.pz.push({k,n,L,u:c,z:1.28,hp:Math.round(hp),mx:Math.round(hp),hit:9,acc:0,need:3,t:0});return}
 if(k=='boss'){const hp=(S.id=='keep'?640:400)*S.hm;S.mob.push({i:S.id2++,k:'boss',look:n,L,u:c,c,z:1.28,hp,mx:hp,t:0,hit:9,fl:0,cd:4,sc:MOB.boss.sc});S.ev.push({k:'boss',look:n});return}
 const q=MOB[k],per=Math.max(2,Math.round(5-S.L*.67+(k=='iron'||k=='boar'?-1:0)));
 for(let i=0;i<n;i++){const r=Math.floor(i/per),m=Math.min(per,n-r*per),hp=q.hp*S.hm*(1+S.t*S.rm);S.mob.push({i:S.id2++,k,L,u:c+((i%per)-(m-1)/2)*(2*w/per)*1.05+(S.rnd()-.5)*.03,c,z:1.28+r*.062+(S.rnd())*.016,hp,mx:hp,t:S.rnd()*9,hit:9,fl:0,cd:S.rnd()*.6,sc:q.sc})}}
export function step(S,dt){if(S.over)return;S.t+=dt;const R=S.rnd;
 while(S.wi<S.d.w.length&&S.d.w[S.wi][0]<=S.t){const[,L,k,n]=S.d.w[S.wi++];spawn(S,L,k,n)}
 const hw=Math.min(.8,half(S)),lim=Math.max(.34,1.1-hw);S.tx=cl(S.tx,-lim,lim);const dx=S.tx-S.x;S.x+=cl(dx,-dt*3.1,dt*3.1)*Math.min(1,.35+Math.abs(dx)*6);
 /* 쏘기 */const rt=1/(1+.28*S.w.rate),pw=1+.22*S.arm;
 for(let i=0;i<S.hero.length;i++){const h=S.hero[i],q=HERO[h.k],u=S.x+hslot(S,i);h.cd-=dt;h.u-=dt;if(h.cd<=0){h.cd+=q.cd*rt;h.n++;S.ev.push({k:'atk',hero:i});for(const o of h.k=='eagle'?[-.03,.03]:[0])S.sh.push({u:u+o+(R()-.5)*.09,z:.01,v:1.05,d:q.d*pw*(h.k=='eagle'?.62:1),r:q.r,p:q.p+S.w.pierce,s:q.s,h:h.k,seen:q.p?new Set:null})}
  if(h.u<=0&&S.mob.some(m=>m.z<1)){h.u=q.ult;ult(S,h,u)}}
 for(let i=0;i<S.men;i++){S.mcd[i]=(S.mcd[i]??R()*.7)-dt;if(S.mcd[i]<=0){S.mcd[i]+=.72*rt;const p=slot(S,i);S.ev.push({k:'atk',man:i});S.sh.push({u:S.x+p.u+(R()-.5)*.18/* 병사 사이 틈에 선 적도 맞게 */,z:.0-p.r*.02,v:1.15,d:pw,r:.028,p:S.w.pierce,s:S.w.fire?.07+.035*S.w.fire:0,h:S.w.fire?'fire':'man',seen:S.w.pierce?new Set:null})}}
 if(S.rain){S.rain.t-=dt;S.rain.n+=dt*20;while(S.rain.n>=1){S.rain.n--;const l=S.mob.filter(m=>m.hp>0&&m.z<1.1);if(!l.length)break;const m=l[Math.floor(R()*l.length)];hurt(S,m,3.2);S.ev.push({k:'arrow',u:m.u,z:m.z})}if(S.rain.t<=0)S.rain=null}
 /* 날아가는 것 */
 for(const s of S.sh){if(s.fall){s.fall-=dt;if(s.fall<=0){boom(S,s.u,s.z,.42,s.d);s.dead=1}continue}const z0=s.z;s.z+=s.v*dt;if(s.z>REACH){s.dead=1;continue}
  let best=null,bz=9;for(let pass=0;pass<4;pass++){best=null;bz=9;for(const m of S.mob){if(m.hp<=0||m.z<z0-.03||m.z>s.z||m.z>=bz)continue;const w=(m.k=='boss'?.21:m.k=='boar'||m.k=='iron'?.06:.048)+s.r;if(Math.abs(m.u-s.u)>w||s.seen&&s.seen.has(m))continue;best=m;bz=m.z}
   for(const p of S.pz){if(p.gone||p.z<z0-.03||p.z>s.z||p.z>=bz||Math.abs(p.u-s.u)>.13+s.r*.5||s.seen&&s.seen.has(p))continue;best=p;bz=p.z}
   if(!best)break;if(best.need!==undefined)hitPz(S,best,s.d);else hurt(S,best,s.d);if(s.s)boom(S,s.u,bz,s.s,s.d*.6,best);
   if(s.p-->0&&s.seen){s.seen.add(best);continue}s.dead=1;break}}
 S.sh=S.sh.filter(s=>!s.dead);
 /* 적 */
 for(const m of S.mob){m.t+=dt;m.hit+=dt;m.fl-=dt;if(m.hp<=0)continue;const q=MOB[m.k];if(m.k=='crow')m.u=m.c+Math.sin(m.t*1.9)*.62/S.L;
  if(m.k=='boar'&&m.z<.55)m.rush=Math.min(1,(m.rush||0)+dt*1.4);
  if(m.z>.035)m.z-=q.v*(1+(m.rush||0)*1.5)*dt*(m.k=='boss'?m.z<.34?.12:m.z<.5?.5:1:1);
  else if(m.k=='crow'){m.hp=0;m.off=1;if(S.men){S.men--;S.lost++;S.ev.push({k:'snatch',u:m.u})}}
  else{m.z=.03;m.cd-=dt;m.at=1;if(m.cd<=0){m.cd=.62;const b=S.wb[m.L]||(S.wb[m.L]={t:-1,n:0});if(S.t-b.t>.62){b.t=S.t;b.n=0}/* 앞줄 여섯만 성벽에 닿음 */if(b.n++>=6&&m.k!='boss'&&m.k!='boar')continue;S.wall[m.L]-=q.d*(m.rush>.6?2:1);m.rush=0;m.lg=.25;S.ev.push({k:'wall',L:m.L,u:m.u})}}
  if(m.k=='boss'&&m.z<.95){m.sl=(m.sl??3)-dt;if(m.sl<=0){m.sl=S.id=='keep'?5.2:6;S.slam={u:S.x,r:.34,t:1.35,m};S.ev.push({k:'warn'})}}}
 if(S.slam){S.slam.t-=dt;if(S.slam.m.hp<=0)S.slam=null;else if(S.slam.t<=0){let n=0;for(let i=0;i<S.men;i++)if(Math.abs(S.x+slot(S,i).u-S.slam.u)<S.slam.r)n++;n=Math.min(n,Math.ceil(S.men*.16));S.men-=n;S.lost+=n;S.ev.push({k:'slam',u:S.slam.u,n});S.slam=null}}
 S.mob=S.mob.filter(m=>m.hp>0);
 for(const p of S.pz){p.t+=dt;p.hit+=dt;if(p.gone)continue;p.z-=V0*dt;if(p.z<=.03){p.gone=1;if(p.k=='bell'&&Math.abs(S.x-p.u)<half(S)*.6+.5/S.L)join(S,p.n,p.u,0,'bell');else{S.miss++;S.ev.push({k:'miss',p})}}}
 S.pz=S.pz.filter(p=>!p.gone);
 for(let i=0;i<S.L;i++)if(S.wall[i]<=0){S.wall[i]=0;S.over=-1;S.ev.push({k:'break',L:i});return}
 if(S.wi>=S.d.w.length&&!S.mob.length){S.over=1;S.ev.push({k:'win'})}}
/* 성에 남는 병사: 싸움이 끝난 뒤 다음 싸움을 몇 명으로 시작하나 */
export const keepMen=S=>Math.floor(S.men/6);
