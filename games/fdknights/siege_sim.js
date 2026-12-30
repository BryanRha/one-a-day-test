// 공성전(지키기) 규칙 · 그림 없음, 시험 도구와 같이 씀. 가로 u = -1..1, 깊이 z = 0(성벽) .. 1.3(먼 곳)
// 내가 끄는 돌격대(앞장 영웅 + 전사) · 스스로 싸우는 수비대(성탑 영웅 둘 · 성벽 위 궁수 · 성문 앞 방패병 · 투석기)
import{field,ROLE,RS,COMBO,CK}from'./crown_sim.js?v=6513e34373';
const cl=(v,a,b)=>v<a?a:v>b?b:v,hy=Math.hypot;
/* 적: 체력 · 빠르기 · 한 번 때리는 힘. eng = 공성 무기(화살이 잘 안 박힘) */
export const FOE={dog:{hp:6,v:.085,d:1.6,sc:1},fast:{hp:5,v:.13,d:1.3,sc:.92},iron:{hp:20,v:.062,d:2.6,sc:1.12},boar:{hp:46,v:.075,d:5,sc:1.1},
 ladder:{hp:100,v:.092,d:0,eng:1,r:.12},ram:{hp:300,v:.040,d:34,eng:1,r:.15},tower:{hp:420,v:.034,d:0,eng:1,r:.16},boss:{hp:1500,v:.05,d:30,r:.2},/* 함락전: 망루 · 길막이 말뚝 */watch:{hp:430,v:0,d:9,eng:1,r:.14},stake:{hp:130,v:0,d:0,eng:1,r:.13}};
/* 앞장 영웅마다 손맛: 달리는 빠르기 · 때리는 간격 · 힘 · 닿는 거리 · 버티는 힘 */
export const LEAD={lion:{v:1.05,cd:.62,d:10.5,reach:.24,w:.20,n:5,hp:150},bear:{v:.68,cd:1.15,d:10,reach:.24,w:.24,n:4,hp:200,kb:.06},eagle:{v:1.2,cd:.42,d:9.5,reach:.52,w:.05,n:0,hp:130,shot:1},fox:{v:1,cd:.95,d:9,reach:.55,w:.15,n:6,hp:90,shot:1,fire:1},stag:{v:1,cd:.8,d:6,reach:.45,w:0,n:0,hp:110,shot:1,heal:1}};
/* 스킬: 다시 차는 시간. 초상화를 누르면 씀 · 수비대는 다 찬 뒤 5초 안 누르면 저절로 */
export const SK={lion:{n:'함성',cd:14},eagle:{n:'일제 사격',cd:15},bear:{n:'방패벽',cd:16},fox:{n:'불바다',cd:15},stag:{n:'치유의 숲',cd:18},treb:{n:'투석',cd:13}};
export const POST=[{u:-.94,z:-.02},{u:.94,z:-.02},/* 넷째 기사는 성문 위 */{u:0,z:-.02}],GATE=.19,TZ=.13,/* 함락전 지원대 영웅 자리(우리 진영) */SPOST=[{u:-.36,z:-.04},{u:.36,z:-.04},{u:0,z:-.05}];
/* w = [때, 무엇, 가로, 수, 병사 종류]. 수레는 옆에서 옆으로 지나감: u 는 들어오는 쪽(-1 · 1), n = 병사 수, 다섯째 = 역할, 여섯째 = 깊이 */
/* treb = 투석기가 있는 자리. 자리마다 하나씩 늘어남: 다리 = 함성 · 사다리 / 숲 = 일제 사격 · 파성추 / 야영지 = 방패벽 · 투석기 · 공성탑 · 대장 / 요새 = 전부 */
export const STAGE={
 bridge:{gold:30,hm:1.6,gate:300,w:[
 [.3,'cage',-1,3,'a',.36],[1,'dog',.1,5],[6,'dog',-.5,6],[9,'cage',1,3,'w',.40],[11,'dog',.3,8],[16,'ladder',.62,1],[16.3,'dog',.6,6],[20,'cage',-1,4,'a',.44],[22,'dog',-.4,10],[27,'crate',1,'rate',0,.46],[28,'fast',.5,8],[32,'dog',-.1,11],[35,'cage',-1,4,'w',.46],[38,'fast',-.5,9],[40,'dog',.4,11]]},
 forest:{gold:45,hm:1.9,gate:380,w:[
 [.3,'cage',1,3,'w',.38],[1,'dog',0,8],[6,'dog',.5,8],[9,'cage',-1,4,'a',.46],[10,'dog',-.3,9],[14,'ladder',-.62,1],[14.3,'dog',-.6,8],[19,'ram',0,1],[19.4,'dog',.3,9],[23,'crate',1,'rate',0,.52],[25,'fast',-.6,10],[29,'cage',1,4,'t',.46],[31,'ladder',.62,1],[31.2,'dog',.6,10],[35,'boar',-.3,3],[37,'cage',-1,4,'w',.52],[39,'dog',.2,12],[43,'ladder',-.62,1],[43.2,'fast',-.6,10],[47,'dog',.4,12],[51,'fast',0,12]]},
 camp:{treb:1,gold:60,hm:2.1,gate:420,w:[
 [.4,'dog',0,8],[2,'cage',-1,3,'w',.42],[5,'dog',-.6,9],[8,'ladder',.62,1],[8.3,'dog',.6,8],[11,'crate',1,'rate',0,.60],[12.5,'dog',0,12],[16,'ram',0,1],[16.4,'dog',-.4,9],[19,'cage',1,4,'t',.5],[21,'fast',.7,10],[24,'ladder',-.62,1],[24.2,'dog',-.6,10],[25,'ladder',.62,1],[25.2,'dog',.6,10],[29,'cage',-1,5,'w',.62],[30,'iron',0,7],[33,'tower',.5,1],[33.6,'dog',.1,12],[34.5,'ladder',-.66,1],[37,'fast',-.6,10],[39,'cage',1,4,'a',.5],[40,'boar',-.4,4],[44,'boss','boar',1],[45,'dog',-.6,12],[49,'ladder',-.62,1],[49.2,'dog',-.6,9],[50,'ladder',.62,1],[50.2,'dog',.6,9],[52,'crate',-1,'fire',0,.55],[54,'fast',.4,12],[58,'iron',-.3,8]]},
 /* 산길: 양쪽 벼랑에 받침목으로 괴어 둔 바위(rocks = [가로, 깊이]). 돌격대를 붙이면 굴러 그 줄을 쓸어버림 */
 pass:{treb:1,gold:120,hm:3.9,gate:460,rocks:[[-1,.40],[1,.62]],w:[
 [.4,'dog',0,8],[2,'cage',1,4,'w',.30],[5,'dog',.5,9],[8,'fast',-.5,9],[11,'cage',-1,4,'a',.5],[12,'dog',0,12],[16,'ladder',-.62,1],[16.3,'dog',-.5,9],[20,'iron',.2,7],[23,'crate',1,'rate',0,.52],[24.5,'fast',.4,11],[28,'ram',0,1],[28.4,'dog',-.4,10],[32,'cage',1,5,'t',.5],[33,'ladder',.62,1],[33.3,'dog',.5,10],[37,'boar',-.3,4],[41,'dog',0,13],[44,'cage',-1,5,'w',.52],[46,'ladder',-.62,1],[46.2,'ladder',.62,1],[46.5,'fast',0,12],[51,'iron',-.2,8],[54,'crate',-1,'fire',0,.52],[56,'boss','phar',1],[57,'dog',.5,11],[61,'fast',-.5,11],[65,'ram',0,1],[65.4,'dog',.4,11],[69,'cage',1,5,'a',.5],[71,'iron',.2,8],[75,'dog',-.3,13]]},
 /* 함락전: gate = 우리 파성추, eg = 적 성문. 때는 지키기와 같은 표 · 규칙은 storm_sim.js */
 keep:{storm:1,treb:1,gold:90,hm:2.3,gate:460,eg:420,w:[
 [.6,'dog',0,7],[2.5,'cage',1,4,'t',.40],[5,'dog',.5,8],[9,'fast',-.5,8],[12,'crate',-1,'rate',0,.46],[14,'dog',0,10],[18,'iron',.2,5],[21,'cage',-1,5,'w',.42],[23,'fast',.6,10],[28,'dog',-.3,11],[31,'boar',.3,3],[34,'cage',1,5,'a',.5],[36,'dog',.4,11],[40,'iron',-.2,6],[43,'crate',1,'fire',0,.5],[45,'fast',0,11],[50,'dog',-.4,12],[53,'cage',-1,5,'t',.45],[55,'boar',0,4],[60,'dog',.4,12],[64,'iron',0,7],[68,'fast',-.4,12],[73,'dog',.2,13]]}};
/* 침공: 부를 때마다 적 · 공성 무기 · 대장이 달라짐(같은 번호는 늘 같은 판) */
export function raid(n){let z=n*7919+17;const R=()=>(z=z*16807%2147483647,(z&65535)/65536),pick=a=>a[Math.floor(R()*a.length)],mix=[['dog','fast','iron'],['dog','boar','fast'],['dog','iron','boar']][n%3],num={dog:[9,13],fast:[9,13],iron:[6,8],boar:[3,5]},w=[],put=(t,k,u)=>{const[a,b]=num[k];w.push([t,k,u,Math.round(a+(b-a)*Math.min(1,t/50)*(.6+R()*.4))])};
 let sd=R()<.5?-1:1;/* 떼: 4초마다 */for(let t=.4,i=0;t<66;t+=4.2,i++)put(t,i%3==0?'dog':pick(mix),(R()-.5)*1.3);
 /* 공성 무기: 8초마다, 옆자리는 번갈아 */const E=['ladder',pick(['ram','ladder']),'tower','ladder',pick(['ram','tower']),'ladder'];E.forEach((k,i)=>{const t=8+i*8.6+R()*2;sd=-sd;w.push([t,k,k=='ram'?0:sd*(k=='tower'?.5:.62),1]);put(t+.3,'dog',k=='ram'?.4*sd:sd*.6)});if(n>2)w.push([33,'ladder',sd*.62,1],[33.4,'ladder',-sd*.62,1]);
 /* 수레 */[['cage',4,'t'],['crate','rate',0],['cage',5,'w'],['cage',4,'a'],['crate','fire',0],['cage',5,'t']].forEach((q,i)=>w.push([2+i*9.5,q[0],i%2?1:-1,q[1],q[2],.42+R()*.2]));
 w.push([36+R()*4,'boss',n%2?'phar':'boar',1]);w.sort((a,b)=>a[0]-b[0]);return{treb:1,gid:n%2?'camp':'keep',hm:2.1*1.08**(n-1),gate:460,gold:50+n*15,w}}
export const sum=m=>m.w+m.a+m.t;
export const MAXW=16;
/* 낙석: 굴러가는 빠르기 · 닿는 폭 · 힘 · 다시 괴는 시간 · 굴릴 만한 적 수 */
export const ROLL={v:1.7,r:.15,d:62,cd:13,n:4,u:1.2};
/* 세기 조절판: 궁수 한 발 · 궁수 사거리 · 성탑 힘 · 투석기 저절로 · 적 수 */
export const TUNE={a:1.5,ar:.72,tw:.6,tb:9,n:1.35};
/* 별 하나마다 적이 튼튼해지고 떼가 커짐 */const HARD={bridge:[4.5,7,10],forest:[3.6,4.6,5.6],camp:[2.8,3.2,3.6],keep:[2.9,3.4,3.9],pass:[4.2,4.7,5.2]};
export function make(id,A={},rnd=Math.random){let d=A.stage||STAGE[id];const st=A.star||0;if(st)d={...d,hm:HARD[id][st-1],w:d.w.map(q=>FOE[q[1]]&&!FOE[q[1]].eng&&q[1]!='boss'?[q[0],q[1],q[2],Math.round(q[3]*(1+.1*st))]:q)};
 /* 물방앗간 보급 수레: 가장 모자란 역할이 실려 옴 */if(A.sup){const m={w:1,a:2,t:0,...A.men},l=RS.slice().sort((a,b)=>m[a]-m[b])[0];d={...d,w:[...d.w,[4,'cage',-(d.w.find(q=>q[1]=='cage')||[0,0,1])[2],A.sup,l,.52]].sort((a,b)=>a[0]-b[0])}}
 const M0={w:2,a:4,t:2,...A.men},/* 성문 앞 방패병은 적어도 셋 */fm=field({...M0,t:Math.max(3,M0.t)}),h=(A.hero||['lion']).slice(0,4),L=LEAD[h[0]],G=Math.round(d.gate*(1+(A.wall||0)/100));
 return{id,d,siege:1,t:0,rnd,wi:0,m:{...fm.m},get men(){return sum(this.m)},arm:(A.arm||0)+fm.arm,x:0,z:.4,tx:0,tz:.4,hp:L.hp,mhp:L.hp,down:0,lk:h[0],
  hero:h.map((k,i)=>({k,cd:.4,sk:i?5+i*2:3,mx:SK[k].cd,full:0,post:i-1})),treb:{on:d.treb?1:0,cn:A.cannon||0,cd:3,sk:8,mx:SK.treb.cd,arm:0},gate:G,gmx:G,hm:A.hm??d.hm,mob:[],pz:[],sh:[],fire:[],ev:[],cdw:[],cda:[],wp:[],buff:0,shield:0,rain:null,td:0,wd:0,w:{rate:0,fire:0,pierce:0,...A.w},over:0,kill:0,got:0,lost:0,miss:0,rk:(d.rocks||[]).map(([u,z])=>({u,z,cd:0,n:0})),rl:[],id2:0,wall:[1],wmx:1,L:1,by:{lead:0,w:0,a:0,t:0,tower:0,treb:0},casts:0,star:st}}
export const say=(S,e)=>S.ev.push(e);
export const isEng=m=>!!FOE[m.k].eng;
export function hurt(S,m,d,by,big){if(m.hp<=0)return;if(isEng(m)){if(by=='a')d*=.22;else if(by=='treb')d*=2.2;else if(by=='fire')d*=2.2;else if(by=='lead'||by=='w')d*=1.35}else if(m.k=='iron'&&by=='a')d*=.4;if(m.st>0)d*=1.5;
 S.by[by=='fire'?'tower':by]+=Math.min(d,m.hp);m.hp-=d;m.hit=0;m.fl=.07;say(S,{k:'hit',u:m.u,z:m.z,d,by,m,big});if(m.hp<=0){S.kill++;say(S,{k:'die',m,by});if(m.k=='ladder'||m.k=='tower'){/* 사다리가 부서지면 오르던 적도 떨어짐 */for(const o of S.mob)if(o.on==m){o.on=null;o.up=0;o.z=.09;o.st=1.6;hurt(S,o,8,by)}}}}
const join=(S,n,r,u,z)=>{const room=Math.max(0,44-S.men),a=Math.min(n,r=='w'?Math.min(room,MAXW-S.m.w):room);S.m[r]+=Math.max(0,a);S.got+=Math.max(0,a);say(S,{k:'join',n,r,u,z});if(a<n)mend(S,(n-Math.max(0,a))*8)};
const mend=(S,v)=>{S.gate=Math.min(S.gmx,S.gate+v);say(S,{k:'mend'})};
export const lose=(S,r,n,u,z)=>{n=Math.min(n,S.m[r]);if(n<=0)return 0;S.m[r]-=n;S.lost+=n;say(S,{k:'fall',r,n,u,z});return n};
/* 돌격대 전사 자리: 앞장 뒤 쐐기꼴 */
export const wslot=i=>{let j=i,row=1;while(j>=row+1){j-=row+1;row++}return{u:(j-row/2)*.2,z:-.02-row*.046}};
export const tcols=n=>Math.max(1,Math.min(7,n));
export const tslot=(S,i)=>{/* 함락전: 파성추 양옆에서 밂 */if(S.storm){const s=i%2?1:-1,j=i>>1,c=S.shield>0?3:2;return{u:s*(.21+(j%c)*.12),z:Math.max(.02,S.ram.z+(S.shield>0?.07:.01)-Math.floor(j/c)*.055)}}const c=tcols(S.m.t),r=Math.floor(i/c),n=Math.min(c,S.m.t-r*c),wide=S.shield>0?.17:.125;return{u:((i%c)-(n-1)/2)*wide,z:TZ-r*.045}};
export const cover=S=>S.m.t?(tcols(S.m.t)*(S.shield>0?.17:.125))/2+.05:0;
/* 성벽 위 궁수: 왼쪽 · 오른쪽 반씩, 성문 위는 비움 */
export const aslot=(S,i)=>{if(S.storm){const s=i%2?1:-1,j=i>>1,r=Math.floor(j/5);return{u:s*(.10+(j%5)*.15+(r%2)*.07),z:-.03-r*.03,s}}/* 기사가 없는 성탑은 궁수가 올라가 지킴 */const e=Math.max(0,3-S.hero.length);if(i<e){const u=POST[2-e+i].u;return{u,z:-.02,s:u>0?1:-1,tw:1}}i-=e;const s=i%2?1:-1,j=i>>1,c=5,r=Math.floor(j/c);return{u:s*(.27+(j%c)*.112+(r%2)*.05),z:-.03-r*.03,s}};
export function spawn(S,e){const[,k,u,n,r,q]=e,R=S.rnd;
 if(k=='cage'||k=='crate'){const hp=k=='cage'?22+n*7+S.t*.9:34+S.t*.9;S.pz.push({k,n,r,u:u*1.25,z:q,dir:-u,hp,mx:hp,hit:9,t:0});say(S,{k:'cart'});return}
 if(k=='boss'){const hp=FOE.boss.hp*S.hm;S.mob.push({i:S.id2++,k,look:u,u:0,z:1.28,hp,mx:hp,t:0,hit:9,fl:0,st:0,cd:0,sl:4});say(S,{k:'boss',look:u});return}
 const F=FOE[k];if(F.eng){const hp=F.hp*S.hm;S.mob.push({i:S.id2++,k,u,c:u,z:1.28,hp,mx:hp,t:0,hit:9,fl:0,st:0,cd:1});say(S,{k:'eng',w:k,u});return}
 const N=Math.round(n*TUNE.n),per=Math.min(7,Math.ceil(Math.sqrt(N*1.6)));for(let i=0;i<N;i++){const row=Math.floor(i/per),m=Math.min(per,N-row*per),hp=F.hp*S.hm*(1+S.t*.012);S.mob.push({i:S.id2++,k,u:cl(u+((i%per)-(m-1)/2)*.13+(R()-.5)*.05,-1.05,1.05),z:1.28+row*.07+R()*.02,hp,mx:hp,t:R()*9,hit:9,fl:0,st:0,cd:R()*.6})}}
/* 가장 몰린 곳 */
export function crowd(S,rad,z0=.1,z1=1.05,eng=1){let b=null,v=0;for(const m of S.mob)if(m.hp>0&&!m.on&&m.z>z0&&m.z<z1&&(eng||m.k!='watch'&&m.k!='stake')){let q=isEng(m)?5:m.k=='boss'?6:0;for(const o of S.mob)if(o.hp>0&&hy(o.u-m.u,(o.z-m.z)*1.3)<rad)q++;if(q>v){v=q;b=m}}return b}
function blast(S,u,z,r,d,by,kb=0){say(S,{k:'boom',u,z,r,by});for(const m of S.mob)if(m.hp>0&&!m.on&&hy(m.u-u,(m.z-z)*1.3)<r+(FOE[m.k].r||0)*.6){hurt(S,m,d,by);if(kb&&!isEng(m)&&m.k!='boss')m.kb=kb}}
const rock=(S,u,z,big)=>{S.sh.push({h:'rock',u,z,fall:big?.75:.95,T:big?.75:.95,big});S.treb.arm=.5;say(S,{k:'throw',big,u})};
/* 합동 기술: 짝이 둘 다 다 찼을 때 한쪽을 누르면 둘이 함께 쓰고 덤이 붙음 */
export const joint=(S,i)=>{const h=S.hero[i],up=j=>S.hero[j].sk<=0&&(j>0||S.down<=0);if(!h||!up(i))return null;for(const c of CK){const k=COMBO[c].k;if(!k.includes(h.k))continue;const j=S.hero.findIndex(q=>q.k!=h.k&&k.includes(q.k));if(j>=0&&up(j))return[c,j]}return null};
function bonus(S,c){const L=S.mob.filter(m=>m.hp>0&&!m.on);S.cos=(S.cos||0)+1;say(S,{k:'combo',c});
 if(c=='pack')for(const m of L){if(m.z>1)continue;if(m.k=='boss'){if(m.ph=='warn'||m.ph=='dash'){m.ph='stun';m.st=3}}else if(!isEng(m)){m.st=Math.max(m.st,2.2);m.kb=.16}hurt(S,m,m.k=='boss'?60:18,'lead',1)}
 if(c=='blaze'&&S.rain){S.rain.tot*=1.7;S.rain.r=.44;S.rain.f=1}
 if(c=='ember')for(const z of[.2,.5,.8])S.fire.push({u:S.x,z,r:.25,t:4,n:0});
 if(c=='light'){S.shield=9;mend(S,S.gmx*.2)}
 if(c=='ray')for(const m of L.filter(m=>m.z<1.2).sort((a,b)=>b.hp-a.hp).slice(0,7)){say(S,{k:'beam',u:m.u,z:m.z});hurt(S,m,m.k=='boss'?150:60,'tower',1)}}
export function cast(S,i,at,auto){const J=auto||i=='treb'||S.over?null:joint(S,i);if(J&&cast1(S,i,at)){if(cast1(S,J[1]))bonus(S,J[0]);return true}return cast1(S,i,at,auto)}
/* 스킬. i = 영웅 차례, 'treb' = 투석기(겨눈 자리) */
function cast1(S,i,at,auto){if(S.over)return false;if(i=='treb'){if(!S.treb.on||S.treb.sk>0)return false;const c=at||crowd(S,.3);if(!c)return false;S.treb.sk=S.treb.mx;S.treb.full=0;S.casts++;rock(S,c.u,c.z,1);say(S,{k:'cast',h:'treb'});return true}
 const h=S.hero[i];if(!h||h.sk>0||(i==0&&S.down>0))return false;const L=S.mob.filter(m=>m.hp>0);if(!L.length&&h.k!='stag')return false;/* 겨눌 곳이 없으면 아껴 둠 */const c=h.k=='eagle'?crowd(S,.32,-.1,1.25,0):h.k=='fox'?crowd(S,.28,-.1,1.25,0):1;if(!c)return false;h.sk=h.mx;h.full=0;S.casts++;
 if(h.k=='lion'){S.buff=6;const u=i?0:S.x,z=i?(S.storm?S.ram.z+.1:.2):S.z;for(const m of L)if(!isEng(m)&&hy(m.u-u,m.z-z)<.5){if(m.k=='boss'){if(m.ph=='warn'){m.ph='stun';m.st=3;say(S,{k:'cancel',u:m.u,z:m.z})}}else{m.st=Math.max(m.st,1.3);m.kb=.06}}}
 else if(h.k=='eagle'){S.rain={t:1.5,n:0,tot:14+S.m.a*3.2,u:c.u,z:c.z,r:.30}}
 else if(h.k=='bear')S.shield=7;
 else if(h.k=='fox'){S.fire.push({u:c.u,z:Math.max(.12,c.z-.08),r:.27,t:5,n:0})}
 else if(h.k=='stag'){mend(S,S.gmx*.2);S.hp=S.mhp;S.down=0;const k=['w','a','t'].sort((a,b)=>S.m[a]-S.m[b])[0];join(S,3,k,0,.05)}
 say(S,{k:'cast',auto,h:h.k,i,u:i?(S.storm?SPOST:POST)[h.post].u:S.x,z:i?0:S.z,at:S.rain&&h.k=='eagle'?S.rain:h.k=='fox'?S.fire[S.fire.length-1]:null});return true}
/* 가까운 적 하나(닿는 거리 안) */
const near=(S,u,z,r,f)=>{let b=null,v=9;for(const m of S.mob){if(m.hp<=0||f&&!f(m))continue;const q=hy(m.u-u,m.on?.06-z:m.z-z)-(FOE[m.k].r||0);if(q<r&&q<v){v=q;b=m}}return b};
const cart=(S,u,z,r)=>S.pz.find(p=>!p.gone&&hy(p.u-u,p.z-z)<r+.07);
function hitCart(S,p,d){p.hp-=d;p.hit=0;say(S,{k:'chip',u:p.u,z:p.z});if(p.hp<=0){p.gone=1;say(S,{k:'open',p});if(p.k=='cage')join(S,p.n,p.r,p.u,p.z);else{S.w[p.n]++;say(S,{k:'arm',w:p.n})}}}
export function step(S,dt){if(S.over)return;S.t+=dt;const W=S.d.w;while(S.wi<W.length&&W[S.wi][0]<=S.t)spawn(S,W[S.wi++]);troops(S,dt);if(S.rk.length)rocks(S,dt);foes(S,dt)}
/* 산길 낙석: 벼랑 밑에 앞장이 닿고 그 줄에 적이 모였을 때만 굴러감(빈 길에 헛쓰지 않게) */
function rocks(S,dt){for(const k of S.rk){if(k.cd>0){k.cd-=dt;if(k.cd<=0)say(S,{k:'prop',u:k.u,z:k.z});continue}k.n=0;for(const m of S.mob)if(m.hp>0&&!m.on&&Math.abs(m.u)<1.1&&Math.abs(m.z-k.z)<ROLL.r)k.n+=isEng(m)||m.k=='boss'?ROLL.n:1;if(k.n>=ROLL.n&&S.down<=0&&hy(k.u*.92-S.x,k.z-S.z)<.2){k.cd=ROLL.cd;k.n=0;S.rolls=(S.rolls||0)+1;S.rl.push({u:k.u*ROLL.u,z:k.z,d:-k.u,hit:new Set,n:0,t:0});say(S,{k:'roll',u:k.u,z:k.z})}}
 for(const b of S.rl){b.t+=dt;b.u+=b.d*ROLL.v*dt;for(const m of S.mob)if(m.hp>0&&!m.on&&!b.hit.has(m.i)&&Math.abs(m.z-b.z)<ROLL.r+(FOE[m.k].r||0)*.4&&Math.abs(m.u-b.u)<.16){b.hit.add(m.i);b.n++;const B=m.k=='boss';say(S,{k:'crush',u:m.u,z:m.z,b:B});hurt(S,m,(B?170:ROLL.d)*(1+.22*S.arm),'treb',1);if(m.hp<=0)continue;if(B){/* 대장도 넘어짐 */if(m.ph!='stun'){m.ph='stun';m.st=3}}else if(!isEng(m)){m.kb=.14;m.st=1.2}else m.cd=Math.max(m.cd,1.5)}if(Math.abs(b.u)>ROLL.u+.05&&b.u*b.d>0){b.gone=1;say(S,{k:'rolled',u:b.u,z:b.z,n:b.n})}}S.rl=S.rl.filter(b=>!b.gone)}
/* 우리 편 전부: 두 싸움(지키기 · 함락)이 함께 씀 */
export function troops(S,dt){const R=S.rnd;
 for(const k of['buff','shield'])if(S[k]>0)S[k]-=dt;const rt=1/((1+.25*S.w.rate)*(S.buff>0?1.6:1)),pw=(1+.22*S.arm)*(S.buff>0?1.3:1),L=LEAD[S.lk];
 /* ── 돌격대 ── */if(S.down>0){S.down-=dt;S.z+=(.06-S.z)*Math.min(1,dt*3);S.x+=(0-S.x)*Math.min(1,dt*3);if(S.down<=0){S.hp=S.mhp;S.tx=S.x;S.tz=S.z=.12;say(S,{k:'up'})}}
 else{S.tx=cl(S.tx,-.95,.95);S.tz=cl(S.tz,.09,S.storm?.86:1.0);const a=S.tx-S.x,b=S.tz-S.z,l=hy(a,b*1.2);if(l>.004){const q=Math.min(1,L.v*dt/l);S.x+=a*q;S.z+=b*q}S.mv=l>.02?1:0;
  /* 성문 곁에서는 숨을 돌림 */if(S.storm?hy(S.x,S.z-S.ram.z)<.24:S.z<.17)S.hp=Math.min(S.mhp,S.hp+S.mhp*.09*dt);
  const h=S.hero[0];h.cd-=dt;if(h.cd<=0){const p=cart(S,S.x,S.z,L.reach*(L.shot?.8:1)),t=near(S,S.x,S.z,L.reach);
   if(p&&(!t||hy(t.u-S.x,t.z-S.z)>.13)){h.cd=L.cd*rt;hitCart(S,p,L.d*pw*1.25);say(S,{k:'slash',who:'h',u:p.u,z:p.z})}
   else if(t){h.cd=L.cd*rt;if(L.shot){S.sh.push({h:S.lk,u:S.x,z:S.z,to:t,v:1.9,d:L.d*pw,by:L.fire?'fire':'lead',s:L.w});say(S,{k:'shoot',who:'h'})}
    else{say(S,{k:'slash',who:'h',u:t.u,z:t.on?.05:t.z,big:1});let n=0;for(const m of S.mob)if(m.hp>0&&(m==t||n<L.n&&hy(m.u-t.u,(m.on?.06:m.z)-(t.on?.06:t.z))<L.w)){if(m!=t)n++;hurt(S,m,L.d*pw*(m==t?1:.75),'lead',1);if(L.kb&&!isEng(m)&&m.k!='boss')m.kb=L.kb}}}else h.cd=.06}
  if(L.heal&&(S.ht=(S.ht||0)-dt)<=0){S.ht=1;mend(S,4);S.hp=Math.min(S.mhp,S.hp+5)}}
 /* 전사: 자리에서 가까운 적에게 뛰어들어 벰 */for(let i=0;i<S.m.w;i++){const q=wslot(i),w=S.wp[i]||(S.wp[i]={u:S.x+q.u,z:S.z+q.z}),k=Math.min(1,dt*(7-Math.min(3,i*.25)));w.u+=(cl(S.x+q.u,-1.05,1.05)-w.u)*k;w.z+=(Math.max(.05,S.z+q.z)-w.z)*k;S.cdw[i]=(S.cdw[i]??R()*.6)-dt;if(S.cdw[i]>0)continue;const p=cart(S,w.u,w.z,.17),t=near(S,w.u,w.z,.19);if(t&&(!p||i%3)){S.cdw[i]=.8*rt*(.9+R()*.2);say(S,{k:'slash',who:'w'+i,u:t.u,z:t.on?.05:t.z});hurt(S,t,3.6*pw*(1+.25*S.w.fire),'w')}else if(p){S.cdw[i]=.8*rt;say(S,{k:'slash',who:'w'+i,u:p.u,z:p.z});hitCart(S,p,3.6*pw)}else S.cdw[i]=.08+R()*.05}
 /* ── 수비대 ── */for(let i=1;i<S.hero.length;i++){const h=S.hero[i],P=(S.storm?SPOST:POST)[h.post];h.cd-=dt;if(h.cd>0)continue;const t=near(S,P.u,.1,.95,m=>!m.on||h.k!='bear');if(!t){h.cd=.1;continue}const q=LEAD[h.k];h.cd=(h.k=='bear'?1.6:h.k=='lion'?1.3:q.cd*1.7)*rt;S.sh.push({h:h.k=='bear'||h.k=='lion'?'spear':h.k,u:P.u,z:.02,to:t,v:1.6,d:(h.k=='bear'||h.k=='lion'?9:q.d)*TUNE.tw*pw,by:q.fire?'fire':'tower',s:q.fire?.14:0});say(S,{k:'shoot',who:'p'+i});if(q.heal)mend(S,3)}
 /* 궁수: 올라온 적이 있는 쪽은 활을 못 쏨 */S.top=[0,0];for(const m of S.mob)if(m.up>=1)S.top[m.u>0?1:0]++;for(let i=0;i<S.m.a;i++){S.cda[i]=(S.cda[i]??R()*.8)-dt;if(S.cda[i]>0)continue;const p=aslot(S,i);if(S.top[p.s>0?1:0]){S.cda[i]=.3;continue}const t=near(S,p.u,.05,p.tw?.95:TUNE.ar,m=>!m.on&&(i%4==0||!isEng(m)));if(!t){S.cda[i]=.12;continue}S.cda[i]=1.0*rt*(.9+R()*.2);S.sh.push({h:S.w.fire?'fire':'man',u:p.u,z:.02,to:t,v:1.6,d:TUNE.a*pw,by:'a',s:0});say(S,{k:'shoot',who:'a'+i})}
 /* 방패병: 막아 세운 적을 밀침 */S.tb=(S.tb||0)-dt;if(S.m.t&&S.tb<=0){const l=S.mob.filter(m=>m.hp>0&&m.at==2);if(l.length){S.tb=1.5*rt;const n=Math.min(l.length,S.m.t);for(let i=0;i<S.m.t;i++)say(S,{k:'bash',who:'t'+i});for(let i=0;i<n;i++){if(!isEng(l[i]))l[i].kb=.05;hurt(S,l[i],3*pw,'t')}}else S.tb=.12}
 /* 투석기: 스스로 천천히, 다 차면 누르고 겨눠 큰 바위 */const B=S.treb;B.arm-=dt;B.cd-=dt;B.sk-=dt*(1+.12*B.cn);if(B.on&&B.cd<=0){const c=crowd(S,.2,.3);if(c){B.cd=6*rt;rock(S,c.u,c.z,0)}else B.cd=.4}
 for(let i=0;i<S.hero.length;i++){const h=S.hero[i];h.sk-=dt;if(i&&h.sk<=0){h.full+=dt;if(h.full>5&&S.mob.filter(m=>m.z<.95).length>4)cast(S,i,null,1)}}
 if(S.rain){const q=S.rain;q.t-=dt;q.n+=dt/1.5*q.tot;while(q.n>=1){q.n--;const l=S.mob.filter(m=>m.hp>0&&!m.on&&hy(m.u-q.u,m.z-q.z)<q.r+.1),m=l.length?l[Math.floor(R()*l.length)]:null;say(S,{k:'arrow',u:m?m.u:q.u+(R()-.5)*q.r*2,z:m?m.z:q.z+(R()-.5)*q.r});if(m)hurt(S,m,5.5*pw,q.f?'fire':'a')}if(q.t<=0)S.rain=null}
 for(const f of S.fire){f.t-=dt;f.n-=dt;if(f.n<=0){f.n=.4;for(const m of S.mob)if(m.hp>0&&hy(m.u-f.u,(m.on?.06:m.z)-f.z)<f.r+(FOE[m.k].r||0)*.5)hurt(S,m,4*pw,'fire')}}S.fire=S.fire.filter(f=>f.t>0);
 /* ── 날아가는 것 ── */for(const s of S.sh){if(s.h=='rock'){s.fall-=dt;if(s.fall<=0){s.dead=1;blast(S,s.u,s.z,s.big?.34:.19,(s.big?46:TUNE.tb)*pw*(1+.35*S.treb.cn),'treb',s.big?.16:.05)}continue}const m=s.to;if(m.hp<=0){s.dead=1;continue}const a=m.u-s.u,b=(m.on?.05:m.z)-s.z,l=hy(a,b),q=s.v*dt;s.a=Math.atan2(b,a);if(l<=q+.02){s.dead=1;hurt(S,m,s.d,s.by);if(s.s)for(const o of S.mob)if(o!==m&&o.hp>0&&hy(o.u-m.u,o.z-m.z)<s.s)hurt(S,o,s.d*.55,s.by)}else{s.u+=a/l*q;s.z+=b/l*q}}S.sh=S.sh.filter(s=>!s.dead)}
/* ── 지키기의 적 ── */
function foes(S,dt){const R=S.rnd,W=S.d.w;const cv=cover(S),lads=S.mob.filter(m=>m.hp>0&&m.lean);let bite=0;
 for(const m of S.mob){m.t+=dt;m.hit+=dt;m.fl-=dt;if(m.st>0)m.st-=dt;if(m.hp<=0)continue;const q=FOE[m.k];
  if(m.k=='boss'){boss(S,m,dt,cv);continue}
  if(m.k=='ladder'||m.k=='tower'){if(m.lean){if(m.k=='tower'&&(m.cd-=dt)<=0&&(m.n=(m.n||0)+1)<=9){m.cd=1.3;S.mob.push({i:S.id2++,k:'dog',u:m.u,z:.05,hp:6*S.hm,mx:6*S.hm,t:0,hit:9,fl:0,st:0,cd:1,on:m,up:.55})}continue}m.z-=q.v*dt;if(m.z<=.055){m.z=.055;m.lean=1;m.cd=1;say(S,{k:'lean',u:m.u,w:m.k})}continue}
  if(m.on){/* 사다리를 오름 → 성벽 위에서 궁수를 덮침 → 궁수가 없으면 성 안으로 */if(m.on.hp<=0&&m.up<1){m.on=null;m.up=0;continue}if(m.up<1){if(!(m.st>0))m.up+=dt/1.25;if(m.up>=1){m.up=1;m.cd=1.2;say(S,{k:'top',u:m.u})}continue}m.cd-=dt;if(m.cd<=0){m.cd=1.5;m.lg=.25;if(S.m.a)lose(S,'a',1,m.u,0);else{S.gate-=7;say(S,{k:'gate',u:m.u})}}continue}
  if(m.kb>0){const k=Math.min(m.kb,dt*.7);m.kb-=k;m.z+=k;continue}if(m.st>0)continue;
  if(m.k=='ram'){const block=cv&&m.z<=TZ+.12;/* 방패벽이 서 있으면 못 지나감 */if(block&&(S.shield>0||S.m.t>=6)){m.at=2;m.cd-=dt;if(m.cd<=0){m.cd=1.6;guard(S,16,m.u)}continue}m.at=0;if(m.z>.07)m.z-=q.v*dt;else if((m.cd-=dt)<=0){m.cd=1.7;S.gate-=q.d;m.lg=.3;say(S,{k:'gate',u:0,big:1})}continue}
  /* 돌격대와 붙음 */const dl=hy(m.u-S.x,m.z-S.z);if(S.down<=0&&dl<.15){m.at=3;m.cd-=dt;m.tf=S.x>m.u?1:-1;if(m.cd<=0){m.cd=.75;if(bite++<7){m.lg=.25;/* 전사가 반쯤 나눠 받음 */const w=S.m.w?.5:0;S.wd+=q.d*w;S.hp-=q.d*(1-w)*(S.lk=='bear'?.6:1);if(S.wd>26){S.wd=0;lose(S,'w',1,S.x,S.z)}say(S,{k:'clash',u:m.u,z:m.z});if(S.hp<=0){S.down=6;say(S,{k:'down',u:S.x,z:S.z})}}}continue}
  if(m.at==3)m.at=0;const hold=cv&&Math.abs(m.u)<cv&&m.z<=TZ+.055+(m.i%3)*.03&&m.z>.07;
  if(hold){m.at=2;m.cd-=dt;if(m.cd<=0){m.cd=.7;m.lg=.25;guard(S,q.d,m.u);say(S,{k:'clash',u:m.u,z:m.z})}continue}m.at=0;
  /* 가까운 사다리로, 아니면 성문으로 */let g=0,ld=null;for(const l of lads)if(m.z<.5&&Math.abs(l.u-m.u)<.5&&m.k!='boar'&&S.mob.reduce((n,o)=>n+(o.on==l&&o.up<1),0)<5){ld=l;g=l.u}if(m.gu===undefined)m.gu=(R()-.5)*GATE*1.5;const T=ld?g:m.gu,z0=ld?.075:.04,sp=q.v*dt*(m.k=='boar'&&m.z<.6?1.8:1);
  if(m.z>z0){const a=T-m.u,f=m.z<.55?1.5:.35;m.u+=cl(a,-sp*f,sp*f);if(!(m.z<.12&&Math.abs(a)>.12))m.z-=sp}else if(ld){if(Math.abs(m.u-ld.u)<.06){m.on=ld;m.up=0;m.u=ld.u}else m.u+=cl(ld.u-m.u,-sp*1.5,sp*1.5)}else if((m.cd-=dt)<=0){m.cd=.8;m.lg=.25;if(bite++<9){S.gate-=q.d;say(S,{k:'gate',u:m.u})}}}
 S.mob=S.mob.filter(m=>m.hp>0);carts(S,dt);

 if(S.gate<=0){S.gate=0;S.over=-1;say(S,{k:'break'})}/* 적 없이 걸려만 있는 사다리 · 다 쏟아낸 공성탑만 남으면 끝난 것 */else if(S.wi>=W.length&&S.mob.every(m=>m.lean&&(m.k=='ladder'||m.n>9))){S.over=1;say(S,{k:'win'})}S.wall[0]=S.gate/S.gmx}
export function carts(S,dt){for(const p of S.pz){p.t+=dt;p.hit+=dt;if(p.gone)continue;p.u+=p.dir*.105*dt;if(p.dir*p.u>1.28){p.gone=1;S.miss++;say(S,{k:'miss',p})}}S.pz=S.pz.filter(p=>!p.gone);}
/* 방패병이 맞는 몫 */export function guard(S,d,u){if(S.shield>0)d*=.25;S.td+=d;while(S.td>=24&&S.m.t>0){S.td-=24;lose(S,'t',1,u,TZ)}}
/* 대장 멧돼지: 성문으로 돌진. 함성으로 끊거나 방패로 받으면 넘어져 크게 맞음 */
function boss(S,m,dt,cv){if(m.ph=='stun'){if(m.st<=0)m.ph='back';return}
 if(m.ph=='warn'){m.pt-=dt;if(m.pt<=0){m.ph='dash';say(S,{k:'dash',u:m.u})}return}
 if(m.ph=='dash'){m.z-=1.3*dt;const lead=S.lk=='bear'&&S.down<=0&&Math.abs(S.x-m.u)<.2&&Math.abs(S.z-m.z)<.1;if(lead||m.z<=TZ+.09&&(S.shield>0||S.m.t>=7)&&cv){m.ph='stun';m.st=4;guard(S,40,m.u);say(S,{k:'block',u:m.u,z:m.z});return}if(S.down<=0&&hy(S.x-m.u,S.z-m.z)<.14&&!m.hitS){m.hitS=1;S.hp-=45;say(S,{k:'slam',u:S.x,z:S.z});if(S.hp<=0){S.down=6;say(S,{k:'down',u:S.x,z:S.z})}}if(m.z<=.09){S.gate-=S.gmx*.17;if(S.m.t)lose(S,'t',Math.min(2,S.m.t),0,TZ);say(S,{k:'gate',u:m.u,big:2});m.ph='back';m.hitS=0}return}
 if(m.ph=='back'){m.z+=.3*dt;if(m.z>=.62){m.ph=null;m.sl=5}return}
 if(m.z>.62){m.z-=.09*dt;return}const near=S.down<=0&&hy(S.x-m.u,S.z-m.z)<.28;m.cd-=dt;if(near&&m.cd<=0){m.cd=1.6;m.lg=.3;S.hp-=12*(S.lk=='bear'?.6:1);S.wd+=10;if(S.wd>26){S.wd=0;lose(S,'w',1,S.x,S.z)}say(S,{k:'slam',u:S.x,z:S.z});if(S.hp<=0){S.down=6;say(S,{k:'down',u:S.x,z:S.z})}}
 m.sl-=dt;if(m.sl<=0){m.ph='warn';m.pt=2;m.sl=6;say(S,{k:'charge',u:m.u})}}
export const roleOf=k=>ROLE[k];
