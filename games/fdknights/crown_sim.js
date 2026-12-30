// 되찾는 왕국 · 싸움 규칙(그림 없음, 시험 도구와 같이 씀). 가로 u = -1..1, 깊이 z = 0(성벽) .. 1.3(먼 곳)
// 세 역할: w 전사 = 성벽 앞에서 가까운 적에게 뛰어들어 벰 · a 궁수 = 성벽 뒤에서 멀리 쏨 · t 탱커 = 맨 앞에서 적을 막아 세움
const cl=(v,a,b)=>v<a?a:v>b?b:v;
export const MOB={dog:{hp:4,v:.086,d:1.9,sc:1},fast:{hp:3,v:.135,d:1.6,sc:.92},iron:{hp:14,v:.064,d:3,sc:1.12},boar:{hp:30,v:.072,d:5,sc:1.1},crow:{hp:7,v:.105,d:0,sc:1},boss:{hp:420,v:.062,d:26,sc:3.5}};
export const ROLE={lion:'w',eagle:'a',bear:'t',fox:'a',stag:'a'},RN={w:'전사',a:'궁수',t:'탱커'},RS=['t','w','a'];
/* 영웅: 때리는 간격 · 힘 · 굵기 · 뚫는 수 · 터지는 넓이 · 큰 기술 간격 */
export const HERO={lion:{cd:.95,d:5.5,ult:12},eagle:{cd:.9,d:3.4,r:.05,p:3,s:0,ult:13},bear:{cd:2.4,d:4,ult:15},fox:{cd:1.3,d:4.2,r:.07,p:0,s:.24,ult:14},stag:{cd:1.5,d:2.6,r:.06,p:0,s:0,ult:13}};
/* 합동 기술: 짝이 둘 다 다 찼을 때 한쪽을 누르면 둘이 함께 씀. 이름은 여섯 모드의 합동 기술과 같음 */
export const COMBO={pack:{k:['lion','bear'],n:'방패와 대검',d:'온 길을 밀어내고 한 번에 벤다'},blaze:{k:['eagle','fox'],n:'불화살',d:'불비가 온 길에 쏟아진다'},ember:{k:['lion','fox'],n:'불꽃 칼춤',d:'불길이 성벽에서 끝까지 달려간다'},light:{k:['bear','stag'],n:'빛의 방패',d:'성벽을 고치고 잠시 무너지지 않는다'},ray:{k:['eagle','stag'],n:'빛의 화살',d:'가장 튼튼한 적부터 꿰뚫는다'}};
export const CK=Object.keys(COMBO),combos=l=>CK.filter(c=>COMBO[c].k.every(k=>l.includes(k)));
const V0=.075,CAP=44,REACH=.98;
/* 막는 줄 깊이 · 전사가 뛰어드는 깊이 · 방패 하나의 체력 · 곰의 방패 체력 */
export const FZ=.20,WR=.47,TH=24,BG=90;
/* 싸움터: L = 길 수, w = [때, 길, 무엇, 수, 병사 종류] */
export const STAGE={
 bridge:{hm:2.9,vm:1.1,rm:.012,wm:2.2,L:2,gold:30,w:[[.2,0,'cage',2,'a'],[1.5,1,'dog',5],[6,1,'cage',3,'w'],[7,0,'dog',8],[11,1,'dog',7],[12.5,0,'bell',1,'a'],[16,1,'fast',9],[18,0,'crate','rate'],[21,1,'cage',4,'w'],[22.5,0,'dog',11],[27,1,'dog',9],[29,0,'cage',5,'a'],[32,1,'iron',5],[33,1,'dog',11],[35,0,'dog',14],[38,1,'fast',9]]},
 forest:{hm:2.8,vm:1.1,rm:.018,L:3,gold:45,w:[[.2,1,'cage',3,'t'],[1,0,'dog',5],[3,2,'cage',3,'a'],[6,2,'dog',7],[7,1,'crow',2],[9,0,'crate','rate'],[11,1,'dog',8],[13,2,'bell',1,'w'],[14.5,0,'dog',8],[18,1,'cage',4,'t'],[19,2,'fast',9],[22,0,'iron',5],[24,1,'crate','fire'],[25,2,'dog',12],[28,0,'cage',5,'w'],[29,1,'crow',4],[31,2,'iron',5],[33,1,'dog',14],[36,2,'bell',1,'a'],[37,0,'dog',14],[41,1,'iron',5],[42,2,'fast',14],[44,0,'dog',12]]},
 camp:{hm:3.6,vm:1.15,rm:.02,L:2,gold:60,boss:1,w:[[.2,1,'cage',4,'t'],[1,0,'dog',10],[5,1,'boar',2],[7,0,'crate','fire'],[9,1,'dog',15],[11,0,'cage',4,'w'],[14,1,'bell',1,'a'],[15,0,'boar',4],[19,1,'dog',18],[21,0,'cage',5,'t'],[23,1,'crate','rate'],[25,0,'iron',6],[27,1,'boss','boar'],[31,0,'dog',12],[33,1,'dog',12],[36,1,'cage',6,'w'],[38,0,'boar',2],[41,1,'fast',14],[43,0,'bell',1,'a'],[46,0,'dog',12],[48,1,'iron',6],[51,0,'fast',10]]},
 keep:{hm:3.3,vm:1.15,rm:.024,L:3,gold:90,boss:1,w:[[.2,1,'cage',4,'t'],[1,0,'dog',10],[3,2,'cage',4,'a'],[6,1,'iron',5],[8,0,'crate','rate'],[9,2,'dog',15],[12,1,'bell',1,'w'],[13,0,'boar',4],[16,2,'crow',6],[17,0,'cage',5,'t'],[19,1,'dog',18],[22,2,'crate','fire'],[23,0,'iron',8],[26,1,'cage',6,'w'],[28,2,'fast',20],[31,1,'boss','phar'],[34,0,'dog',18],[36,2,'bell',1,'a'],[39,0,'boar',4],[42,2,'dog',18],[45,0,'crate','pierce'],[46,2,'iron',8],[50,0,'cage',6,'w'],[53,2,'fast',20],[57,0,'dog',18]]}};
/* 침공: 부를 때마다 길 수 · 섞이는 적 · 대장이 달라짐(뿌리가 같으면 늘 같은 판) */
export function raid(n){let z=n*7919+17;const R=()=>(z=z*16807%2147483647,(z&65535)/65536),L=n%2?3:2,mix=[['dog','fast','crow'],['dog','boar','fast'],['dog','iron','boar']][n%3],num={dog:[10,17],fast:[8,14],crow:[3,6],boar:[2,4],iron:[4,7]},w=[[.2,L-1,'cage',4,'t']],pr=[['cage',4,'a'],['crate','rate'],['cage',5,'w'],['bell',1,'a'],['crate','fire'],['cage',5,'t'],['bell',1,'w'],['cage',6,'a']];let pl=L-1,q=0;
 for(let t=1,i=0;t<54;t+=3.1,i++){let l=Math.floor(R()*L);if(l==pl)l=(l+1)%L;const k=i%3==0?'dog':mix[Math.floor(R()*3)],[a,b]=num[k];w.push([t,l,k,Math.round(a+(b-a)*Math.min(1,t/45)*(.7+R()*.3))]);if(i%2==1&&q<pr.length){let c=Math.floor(R()*L);if(c==l)c=(c+1)%L;w.push([t+1.4,c,...pr[q++]])}pl=l}
 w.push([26,Math.floor(R()*L),'boss',n%2?'phar':'boar']);w.sort((a,b)=>a[0]-b[0]);return{hm:3.1*1.17**n,vm:1.15,rm:.02,L,gold:50+n*15,boss:1,bhp:n%2?520:330,w}}
/* 이긴 자리 더 세게: 별 하나마다 체력과 떼가 커지고 상도 커짐 */
export const HARD=[1,1.45,2.0,2.7];
export const lane=(L,i)=>-1+(2*i+1)/L;
export const sum=m=>m.w+m.a+m.t;
export function make(id,A={},rnd=Math.random){let d=A.stage||STAGE[id];const st=A.star||0;if(st)d={...d,w:d.w.map(q=>MOB[q[2]]&&q[2]!='boss'?[q[0],q[1],q[2],Math.round(q[3]*(1+.12*st))]:q)};
 /* 물방앗간 보급 수레: 가장 모자란 역할이 실려 옴 */if(A.sup){const m={w:1,a:2,t:0,...A.men},l=RS.slice().sort((a,b)=>m[a]-m[b])[0];d={...d,w:[...d.w,[3.6,Math.floor(rnd()*d.L),'cage',A.sup,l,1]].sort((a,b)=>a[0]-b[0])}}
 const W=100*(d.wm||1.25)+(A.wall||0);
 const fm=field({w:1,a:2,t:0,...A.men});return{id,d,L:d.L,t:0,rnd,wi:0,x:0,tx:0,m:fm.m,get men(){return sum(this.m)},arm:(A.arm||0)+fm.arm,hero:(A.hero||['lion']).map((k,i)=>({k,r:ROLE[k],cd:.3+i*.23,u:7+i*3,n:0,gp:BG,dn:0})),cdw:[],cda:[],tb:1.4,td:0,wall:Array(d.L).fill(W),wmx:W,hm:(A.hm??d.hm??1)*HARD[st],star:st,cn:A.cannon||0,cnt:5,buff:0,ward:0,co:null,rm:A.rm??d.rm??.006,mob:[],pz:[],sh:[],ev:[],wb:[],fb:{t:-1,n:0},w:{rate:0,fire:0,pierce:0,...A.w},slam:null,over:0,kill:0,got:0,lost:0,id2:0,miss:0,by:{w:0,a:0,t:0},held:0}}
/* ── 자리: 탱커 앞줄(가운데 곰) · 전사(가운데 사자) · 성벽 뒤 궁수(앞에 독수리 · 여우) ── */
const has=(S,r)=>S.hero.some(h=>h.r==r);
export const cols=n=>Math.min(9,Math.max(3,Math.ceil(Math.sqrt(n*2.4))));
const row=(n,i,c,g,mid)=>{const r=Math.floor(i/c),k=Math.min(c,n-r*c),q=(i%c)-(k-1)/2;return{r,u:q*g+(mid?(q<0||q==0&&r%2?-1:1)*mid:0)}};
const colT=S=>Math.min(8,Math.max(2,S.m.t)),colW=S=>Math.min(8,Math.max(2,S.m.w));
export const slotA=(S,i)=>row(S.m.a,i,cols(S.m.a),.175,0);
export const slotW=(S,i)=>{const p=row(S.m.w,i,colW(S),.185,has(S,'w')?.13:0);p.z=.085-p.r*.035;return p};
export const slotT=(S,i)=>{const p=row(S.m.t,i,colT(S),.19,has(S,'t')?.15:0);p.z=FZ-.02-p.r*.04;return p};
export const hslot=(S,i)=>{const h=S.hero[i];if(h.r!='a')return{u:0,z:h.r=='t'?FZ:.10};const l=S.hero.filter(q=>q.r=='a');return{u:(l.indexOf(h)-(l.length-1)/2)*.36,z:0}};
export const bearUp=S=>S.hero.some(h=>h.r=='t'&&h.dn<=0);
/* 막는 넓이(가운데서 한쪽) */
export const cover=S=>S.m.t||bearUp(S)?Math.min(colT(S),S.m.t)*.095+(has(S,'t')?.17:0)+.05:0;
export const half=S=>Math.max(Math.min(cols(S.m.a),S.m.a)*.0875,Math.min(colW(S),S.m.w)*.0925+(has(S,'w')?.13:0),cover(S),.15);
const hurt=(S,m,d,by,q)=>{if(m.hp<=0)return;if(by=='a'){if(m.k=='iron'){d*=.35;S.ev.push({k:'ting',u:m.u,z:m.z})}else if(m.k=='crow')d*=1.6}if(m.st>0)d*=1.7;S.by[by]+=Math.min(d,m.hp);m.hp-=d;m.hit=0;m.fl=.07;S.ev.push({k:'hit',u:m.u,z:m.z,d,by,q});if(m.hp<=0){S.kill++;S.ev.push({k:'die',m,by})}};
/* 벽 깎기: 길마다 속도 한도(모아 둔 몫 34% + 초당 16%) → 온전한 벽이 갑자기 무너지지 않고 달려갈 틈이 4초는 생김 */const batter=(S,L,d)=>{if(S.ward>0)return;const k=S.wk||(S.wk={}),b=k[L]||(k[L]={n:S.wmx*.34,t:S.t});b.n=Math.min(S.wmx*.34,b.n+(S.t-b.t)*S.wmx*.16);b.t=S.t;const x=Math.min(d,b.n);b.n-=x;S.wall[L]-=x};
const join=(S,n,r,u,z,w)=>{const a=Math.max(0,Math.min(n,CAP-S.men));S.m[r]+=a;S.got+=a;if(a)S.ev.push({k:'join',n:a,r,u,z,w});/* 자리가 다 차면 남는 몫은 성벽 수리 */if(a<n)for(let i=0;i<S.L;i++)if(S.wall[i]>0){S.wall[i]=Math.min(S.wmx,S.wall[i]+(n-a)*3);S.ev.push({k:'mend',L:i})}};
/* 출전은 32명까지: 넘는 병사는 비율대로 줄이고 그만큼 공격력으로 바꿈 */const FIELD=32;export const field=m=>{const n=sum(m);if(n<=FIELD)return{m:{...m},arm:0};const o={};let k=0;for(const r of RS)k+=o[r]=Math.floor(m[r]*FIELD/n);for(const r of RS.slice().sort((a,b)=>m[b]-m[a]))if(k<FIELD&&m[r]>o[r]){o[r]++;k++}return{m:o,arm:(n/FIELD-1)/.22*.7}};
const lose=(S,r,n)=>{n=Math.min(n,S.m[r]);S.m[r]-=n;S.lost+=n;return n};
function hitPz(S,p,d){if(p.gone)return;p.hit=0;if(p.k=='bell'){p.acc+=d;while(p.acc>=p.need&&p.n<24){p.acc-=p.need;p.n++;p.need=3.2+p.n*.55;S.ev.push({k:'ding',p})}return}
 p.hp-=d;S.ev.push({k:'chip',u:p.u,z:p.z});if(p.hp<=0){p.gone=1;S.ev.push({k:'open',p});if(p.k=='cage')join(S,p.n,p.r,p.u,p.z,'cage');else{S.w[p.n]++;S.ev.push({k:'arm',w:p.n})}}}
function boom(S,u,z,r,d,x){S.ev.push({k:'boom',u,z,r});for(const m of S.mob)if(m!==x&&Math.abs(m.u-u)<r&&Math.abs(m.z-z)<r*.75)hurt(S,m,d,'a');}
/* 방패 피해: 곰이 먼저 나눠 받고, 넘치면 방패병이 쓰러짐 */
function guard(S,d,u){const b=S.hero.find(h=>h.r=='t'&&h.dn<=0);if(b){const q=S.m.t?.45:1;b.gp-=d*q;d*=1-q;if(b.gp<=0){b.dn=6;b.gp=0;S.ev.push({k:'bearDown'})}}S.td+=d;while(S.td>=TH&&S.m.t>0){S.td-=TH;lose(S,'t',1);S.ev.push({k:'fall',u})}if(!S.m.t)S.td=0}
/* 영웅의 큰 기술: 다 차면 눌러서 쓰고, 안 누르면 조금 뒤 저절로 */
export const mates=(S,i)=>{const k=S.hero[i].k;return CK.filter(c=>COMBO[c].k.includes(k)).map(c=>[c,S.hero.findIndex(q=>q.k==COMBO[c].k.find(j=>j!=k))]).filter(e=>e[1]>=0)};
export const joint=(S,i)=>{const h=S.hero[i];if(h.u>0||h.dn>0)return null;return mates(S,i).find(e=>S.hero[e[1]].u<=0&&S.hero[e[1]].dn<=0)||null};
function together(S,c,i,j){for(const q of[i,j])S.hero[q].u=HERO[S.hero[q].k].ult+3;S.co={c,t:0,n:0,hit:new Set};S.cos=(S.cos||0)+1;S.ev.push({k:'combo',c});const L=S.mob.filter(m=>m.hp>0);
 if(c=='pack'){S.hero.find(h=>h.k=='bear').gp=BG;S.td=0;for(const m of L)if(m.z<1.15){if(m.k!='boss')m.kb=.22;m.st=Math.max(m.st||0,m.k=='boss'?1.2:2.4);m.rush=0;hurt(S,m,m.k=='boss'?60:18,'w',1)}}
 if(c=='light'){S.ward=5;for(let q=0;q<S.L;q++)S.wall[q]=Math.min(S.wmx,S.wall[q]+S.wmx*.3);for(const m of L)if(m.z<.6){if(m.k!='boss')m.kb=.2;m.st=Math.max(m.st||0,1.6);hurt(S,m,12,'t')}}
 if(c=='ray')for(const m of L.filter(m=>m.z<1.2).sort((a,b)=>b.hp-a.hp).slice(0,7)){S.ev.push({k:'beam',u:m.u,z:m.z});hurt(S,m,m.k=='boss'?150:60,'a')}return true}
/* 불비 · 불길은 몇 초에 걸쳐 */
function stepCo(S,dt){const q=S.co;if(!q)return;q.t+=dt;if(q.c=='blaze'){q.n+=dt*15;while(q.n>=1){q.n--;const l=S.mob.filter(m=>m.hp>0&&m.z<1.12),m=l[Math.floor(S.rnd()*l.length)],u=m?m.u:S.rnd()*1.6-.8,z=m?m.z:S.rnd()*.8+.15;S.ev.push({k:'arrow',u,z,f:1});boom(S,u,z,.17,m&&m.k=='boss'?8:6)}if(q.t>3)S.co=null}
 else if(q.c=='ember'){q.z=q.t*.95;for(const m of S.mob)if(m.hp>0&&!q.hit.has(m)&&m.z<q.z){q.hit.add(m);hurt(S,m,m.k=='boss'?70:22,'w',1);if(m.k!='boss')m.kb=.05}if(q.t>1.3)S.co=null}else if(q.t>1)S.co=null}
export function cast(S,i){const h=S.hero[i];if(!h||h.u>0||h.dn>0||S.over)return false;const J=joint(S,i);if(J)return together(S,J[0],i,J[1]);h.u=HERO[h.k].ult;const u=S.x+hslot(S,i).u;S.ev.push({k:'ult',h:h.k,u});
 if(h.k=='lion')S.sh.push({u,z:.08,v:.95,d:15,r:.40,p:99,h:'lionU',by:'w',seen:new Set});
 else if(h.k=='eagle')S.rain={t:2.4,n:0};
 else if(h.k=='bear'){h.gp=BG;S.td=0;for(let j=0;j<S.L;j++)S.wall[j]=Math.min(S.wmx,S.wall[j]+S.wmx*.22);for(const m of S.mob)if(m.z<.48&&m.k!='boss'){m.kb=.30;m.st=Math.max(m.st||0,1.2);hurt(S,m,5,'t')}}
 else if(h.k=='stag'){S.buff=5;for(let j=0;j<S.L;j++)S.wall[j]=Math.min(S.wmx,S.wall[j]+S.wmx*.15)}
 else if(h.k=='fox'){const l=S.mob.filter(m=>m.hp>0&&m.z<1.05).sort((a,b)=>b.mx-a.mx||a.z-b.z)[0];S.sh.push({u:l?l.u:u,z:l?l.z:.6,v:0,d:17,r:0,p:0,h:'meteor',fall:.55})}return true}
function spawn(S,L,k,n,r,sup){const c=lane(S.L,L),w=.72/S.L;
 if(k=='cage'||k=='crate'||k=='bell'){const hp=k=='cage'?6+n*3.4+S.t*(.45+n*.14):k=='crate'?16+S.t*1.25:0;S.pz.push({k,n,r,L,u:c,z:1.28,hp:Math.round(hp),mx:Math.round(hp),hit:9,acc:0,need:3,t:0,sup});return}
 if(k=='boss'){const hp=(S.d.bhp||(S.id=='keep'?620:330))*S.hm;S.mob.push({i:S.id2++,k:'boss',look:n,L,u:c,c,z:1.28,hp,mx:hp,t:0,hit:9,fl:0,cd:4,st:0,sc:MOB.boss.sc});S.ev.push({k:'boss',look:n});return}
 const q=MOB[k],per=Math.max(2,Math.round(5-S.L*.67+(k=='iron'||k=='boar'?-1:0)));
 for(let i=0;i<n;i++){const r=Math.floor(i/per),m=Math.min(per,n-r*per),hp=q.hp*S.hm*(1+S.t*S.rm);S.mob.push({i:S.id2++,k,L,u:c+((i%per)-(m-1)/2)*(2*w/per)*1.05+(S.rnd()-.5)*.03,c,z:1.28+r*.062+(S.rnd())*.016,hp,mx:hp,t:S.rnd()*9,hit:9,fl:0,st:0,cd:S.rnd()*.6,sc:q.sc})}}
/* 뛰어들어 베기: 가장 가까운 적과 그 옆까지 · 앞에 수레가 있으면 수레를 */
function slash(S,who,u,near,d,wide,max){let t=null,b=9;for(const m of S.mob){if(m.hp<=0||m.k=='crow'||m.z>WR+(m.k=='boss'?.06:0)||Math.abs(m.u-u)>near)continue;const v=m.z+Math.abs(m.u-u)*.5-(m.k=='iron'?.10:0)-(m.st>0?.2:0);if(v<b){b=v;t=m}}
 if(!t){for(const p of S.pz)if(!p.gone&&p.z<WR&&Math.abs(p.u-u)<near){S.ev.push({k:'slash',who,u:p.u,z:p.z});hitPz(S,p,d*.8);return true}return false}
 S.ev.push({k:'slash',who,u:t.u,z:t.z,big:t.k=='boss'});let n=0;const f=1+.25*S.w.fire;hurt(S,t,d*f,'w',1);for(const m of S.mob)if(m!==t&&m.hp>0&&m.k!='crow'&&Math.abs(m.u-t.u)<wide&&Math.abs(m.z-t.z)<wide*.6&&n++<max)hurt(S,m,d*.6*f,'w',1);return true}
/* 대장 멧돼지: 멀리서 발을 구르다 길을 따라 돌진 → 방패로 막으면 넘어져 크게 맞음 */
function charge(S,m,dt){const bz=Math.max(.40,.62-S.t*.002);
 if(m.ph=='warn'){m.pt-=dt;if(m.pt<=0){m.ph='dash';S.ev.push({k:'dash',u:m.u})}return true}
 if(m.ph=='dash'){m.z-=1.7*dt;const c=cover(S);if(m.z<=FZ+.07&&!m.past){if(Math.abs(m.u-S.x)<c+.14&&(S.m.t>=2||bearUp(S))){m.z=FZ+.07;m.ph='stun';m.st=3.4;guard(S,18,m.u);/* 막은 보람: 충격에 다른 길의 적까지 넘어짐 */for(const o of S.mob)if(o!==m&&o.k!='crow'){o.st=Math.max(o.st||0,3);o.rush=0;if(o.z<.5)o.kb=.07}S.ev.push({k:'block',u:m.u,z:m.z,big:1});return true}m.past=1}
  if(m.z<=.05){m.z=.05;batter(S,m.L,46);S.ev.push({k:'crash',u:m.u,L:m.L});if(Math.abs(m.u-S.x)<half(S)+.1){const n=lose(S,'w',2);if(n)S.ev.push({k:'fall',u:m.u,n})}m.ph='back';m.past=0}return true}
 if(m.ph=='stun'){if(m.st<=0)m.ph='back';return true}
 if(m.ph=='back'){m.z+=.34*dt;if(m.z>=bz){m.z=bz;m.ph=null;m.sl=4.6}return true}
 if(m.z<=bz){m.z=bz;m.sl=(m.sl??1.2)-dt;if(m.sl<=0&&!S.slam){m.turn=(m.turn||0)+1;if(m.turn%3==0){m.sl=3.2;S.slam={u:S.x,r:.34,t:1.35,m};S.ev.push({k:'warn'})}else{m.ph='warn';m.pt=1.7;S.ev.push({k:'charge',u:m.u,L:m.L})}}return true}
 return false}
export function step(S,dt){if(S.over)return;S.t+=dt;const R=S.rnd;
 while(S.wi<S.d.w.length&&S.d.w[S.wi][0]<=S.t){const[,L,k,n,r,q]=S.d.w[S.wi++];spawn(S,L,k,n,r,q)}
 const hw=Math.min(.8,half(S)),lim=Math.max(.42,1.12-hw);S.tx=cl(S.tx,-lim,lim);const dx=S.tx-S.x;S.x+=cl(dx,-dt*3.1,dt*3.1)*Math.min(1,.35+Math.abs(dx)*6);
 if(S.buff>0)S.buff-=dt;if(S.ward>0)S.ward-=dt;stepCo(S,dt);
 /* 본성 대포: 가장 몰린 곳에 */if(S.cn&&(S.cnt-=dt)<=0){const l=S.mob.filter(m=>m.hp>0&&m.z<1&&m.z>.25);if(l.length){S.cnt=8.5;let b=l[0],bv=0;for(const m of l){const v=l.filter(o=>Math.abs(o.u-m.u)<.28&&Math.abs(o.z-m.z)<.2).length+(m.k=='boss'?6:0);if(v>bv){bv=v;b=m}}S.sh.push({u:b.u,z:b.z,v:0,d:7+5*S.cn,r:0,p:0,h:'ball',fall:.55});S.ev.push({k:'cannon'})}else S.cnt=.5}
 const rt=1/((1+.28*S.w.rate)*(S.buff>0?1.5:1)),pw=1+.22*S.arm,cv=cover(S);
 /* 영웅 */for(let i=0;i<S.hero.length;i++){const h=S.hero[i],q=HERO[h.k],u=S.x+hslot(S,i).u;if(h.dn>0){h.dn-=dt;if(h.dn<=0){h.gp=BG;S.ev.push({k:'bearUp'})}continue}if(h.k=='bear')h.gp=Math.min(BG,h.gp+5*dt);h.cd-=dt;h.u-=dt;
  /* 짝이 곧 다 차면 조금 더 기다림 */if(h.u<-(mates(S,i).some(e=>S.hero[e[1]].dn<=0&&S.hero[e[1]].u<4)?8:4)&&S.mob.some(m=>m.z<1))cast(S,i);if(h.cd>0)continue;
  if(h.k=='lion'){if(slash(S,'h'+i,u,.34,q.d*pw,.20,4))h.cd=q.cd*rt;else h.cd=.08}
  else if(h.k=='bear'){const l=S.mob.filter(m=>m.hp>0&&m.k!='boss'&&m.k!='crow'&&m.z<FZ+.13&&m.z>.1&&Math.abs(m.u-u)<.34);if(l.length){h.cd=q.cd*rt;S.ev.push({k:'bash',who:'h'+i,u,z:FZ+.05,big:1});for(const m of l){m.kb=.12;m.st=Math.max(m.st||0,.5);hurt(S,m,q.d*pw,'t')}}else h.cd=.1}
  else{h.cd+=q.cd*rt;S.ev.push({k:'atk',who:'h'+i});if(h.k=='stag'){/* 부대가 선 길의 성벽을 고침 */let j=0;for(let q=1;q<S.L;q++)if(Math.abs(lane(S.L,q)-S.x)<Math.abs(lane(S.L,j)-S.x))j=q;if(S.wall[j]<S.wmx){S.wall[j]=Math.min(S.wmx,S.wall[j]+S.wmx*.022);S.ev.push({k:'mend',L:j})}}for(const o of h.k=='eagle'?[-.03,.03]:[0])S.sh.push({u:u+o+(R()-.5)*.09,z:.01,v:1.05,d:q.d*pw*(h.k=='eagle'?.62:1),r:q.r,p:q.p+S.w.pierce,s:q.s,h:h.k,by:'a',seen:q.p?new Set:null})}}
 /* 궁수: 멀리 쏨 */for(let i=0;i<S.m.a;i++){S.cda[i]=(S.cda[i]??R()*.7)-dt;if(S.cda[i]<=0){S.cda[i]+=.68*rt;const p=slotA(S,i);S.ev.push({k:'atk',who:'a'+i});S.sh.push({u:S.x+p.u+(R()-.5)*.18,z:-p.r*.02,v:1.15,d:1.25*pw,r:.028,p:S.w.pierce,s:S.w.fire?.07+.035*S.w.fire:0,h:S.w.fire?'fire':'man',by:'a',seen:S.w.pierce?new Set:null})}}
 /* 전사: 가까이 오면 뛰어들어 벰 */for(let i=0;i<S.m.w;i++){S.cdw[i]=(S.cdw[i]??R()*.6)-dt;if(S.cdw[i]<=0)S.cdw[i]=slash(S,'w'+i,S.x+slotW(S,i).u,.26,2.5*pw,.12,1)?.85*rt*(.9+R()*.2):.08+R()*.06}
 /* 탱커: 막아 세운 적을 방패로 밀침 */S.tb-=dt;if(S.m.t&&S.tb<=0){const l=S.mob.filter(m=>m.hp>0&&m.at==2);if(l.length){S.tb=1.9*rt;const n=Math.min(S.m.t,l.length);for(let i=0;i<S.m.t;i++)S.ev.push({k:'bash',who:'t'+i,u:S.x+slotT(S,i).u,z:FZ+.03});l.sort((a,b)=>a.z-b.z);for(let i=0;i<Math.min(l.length,n*2);i++){l[i].kb=.055;hurt(S,l[i],1.4*pw,'t')}}else S.tb=.1}
 if(S.rain){S.rain.t-=dt;S.rain.n+=dt*20;while(S.rain.n>=1){S.rain.n--;const l=S.mob.filter(m=>m.hp>0&&m.z<1.1);if(!l.length)break;const m=l[Math.floor(R()*l.length)];hurt(S,m,3.4,'a');S.ev.push({k:'arrow',u:m.u,z:m.z})}if(S.rain.t<=0)S.rain=null}
 /* 날아가는 것 */
 for(const s of S.sh){if(s.fall){s.fall-=dt;if(s.fall<=0){boom(S,s.u,s.z,.42,s.d);s.dead=1}continue}const z0=s.z;s.z+=s.v*dt;if(s.z>REACH){s.dead=1;continue}
  let best=null,bz=9;for(let pass=0;pass<4;pass++){best=null;bz=9;for(const m of S.mob){if(m.hp<=0||m.z<z0-.03||m.z>s.z||m.z>=bz)continue;const w=(m.k=='boss'?.21:m.k=='boar'||m.k=='iron'?.06:.048)+s.r;if(Math.abs(m.u-s.u)>w||s.seen&&s.seen.has(m))continue;best=m;bz=m.z}
   for(const p of S.pz){if(p.gone||p.z<z0-.03||p.z>s.z||p.z>=bz||Math.abs(p.u-s.u)>.13+s.r*.5||s.seen&&s.seen.has(p))continue;best=p;bz=p.z}
   if(!best)break;if(best.need!==undefined)hitPz(S,best,s.d);else hurt(S,best,s.d,s.by);if(s.s)boom(S,s.u,bz,s.s,s.d*.6,best);
   if(s.p-->0&&s.seen){s.seen.add(best);continue}s.dead=1;break}}
 S.sh=S.sh.filter(s=>!s.dead);
 /* 적 */S.held=0;
 for(const m of S.mob){m.t+=dt;m.hit+=dt;m.fl-=dt;if(m.st>0)m.st-=dt;if(m.hp<=0)continue;const q=MOB[m.k];
  if(m.kb>0){const k=Math.min(m.kb,dt*.9);m.kb-=k;m.z+=k;continue}
  if(m.k=='boss'&&m.look=='boar'){if(charge(S,m,dt))continue}
  else if(m.st>0)continue;
  if(m.k=='crow')m.u=m.c+Math.sin(m.t*1.9)*.62/S.L;
  if(m.k=='boar'&&m.z<.6)m.rush=Math.min(1,(m.rush||0)+dt*1.4);
  /* 방패 줄 앞에서 멈춤 */const fz=FZ+.045+(m.i%3)*.032,hold=cv&&m.k!='boss'&&m.k!='crow'&&Math.abs(m.u-S.x)<cv&&m.z<=fz&&m.z>.13;
  if(hold){S.held++;m.at=2;if(m.rush>.5){m.rush=0;m.st=1.8;m.kb=.05;guard(S,6,m.u);hurt(S,m,6,'t');S.ev.push({k:'block',u:m.u,z:m.z});continue}m.cd-=dt;if(m.cd<=0){m.cd=.62;if(S.t-S.fb.t>.62){S.fb.t=S.t;S.fb.n=0}if(S.fb.n++<8){guard(S,q.d,m.u);m.lg=.25;S.ev.push({k:'clash',u:m.u,z:m.z})}}continue}m.at=0;
  if(m.z>.035)m.z-=q.v*(S.d.vm||1)*(1+(m.rush||0)*1.5)*dt*(m.k=='boss'?m.z<.34?.12:m.z<.5?.5:1:1);
  else if(m.k=='crow'){m.hp=0;m.off=1;S.kill++;const r=S.m.a?'a':S.m.w?'w':'t';if(lose(S,r,1))S.ev.push({k:'snatch',u:m.u})}
  else{m.z=.03;m.cd-=dt;m.at=1;if(m.cd<=0){m.cd=.62;const b=S.wb[m.L]||(S.wb[m.L]={t:-1,n:0});if(S.t-b.t>.62){b.t=S.t;b.n=0}/* 앞줄 여섯만 성벽에 닿음 */if(b.n++>=6&&m.k!='boss'&&m.k!='boar')continue;batter(S,m.L,q.d*(m.rush>.6?2.4:1));m.rush=0;m.lg=.25;S.ev.push({k:'wall',L:m.L,u:m.u})}}
  if(m.k=='boss'&&m.z<.95){m.sl=(m.sl??3)-dt;if(m.sl<=0){m.sl=5.2;S.slam={u:S.x,r:.34,t:1.35,m};S.ev.push({k:'warn'})}}}
 if(S.slam){S.slam.t-=dt;if(S.slam.m.hp<=0)S.slam=null;else if(S.slam.t<=0){let n=0;const q=S.slam;if(Math.abs(S.x-q.u)<q.r+half(S)*.4){const k=S.m.t>=3||bearUp(S)?.09:.18;for(const r of['w','a'])n+=lose(S,r,Math.ceil(S.m[r]*k));guard(S,20,q.u)}S.ev.push({k:'slam',u:q.u,n});S.slam=null}}
 S.mob=S.mob.filter(m=>m.hp>0);
 for(const p of S.pz){p.t+=dt;p.hit+=dt;if(p.gone)continue;p.z-=V0*dt;if(p.z<=.03){p.gone=1;if(p.k=='bell'&&Math.abs(S.x-p.u)<half(S)*.6+.5/S.L)join(S,p.n,p.r,p.u,0,'bell');else{S.miss++;S.ev.push({k:'miss',p})}}}
 S.pz=S.pz.filter(p=>!p.gone);
 for(let i=0;i<S.L;i++)if(S.wall[i]<=0){S.wall[i]=0;S.over=-1;S.ev.push({k:'break',L:i});return}
 if(S.wi>=S.d.w.length&&!S.mob.length){S.over=1;S.ev.push({k:'win'})}}
/* 성에 남는 병사: 싸움이 끝난 뒤 종류마다 여섯에 하나 */
export const keepMen=S=>{const o={w:Math.floor(S.m.w/6),a:Math.floor(S.m.a/6),t:Math.floor(S.m.t/6)};if(!sum(o)&&S.men>5)o[S.m.w>S.m.a?'w':'a']=1;return o};
export const addMen=(a,b)=>({w:a.w+(b.w||0),a:a.a+(b.a||0),t:a.t+(b.t||0)});
/* 진 뒤 도움: 두 명씩, 탱커 · 궁수 · 전사 차례로 */
export const aid=f=>{const o={w:0,a:0,t:0},n=Math.min(8,f*2);for(let i=0;i<n;i++)o['taw'[i%3]]++;return o};
