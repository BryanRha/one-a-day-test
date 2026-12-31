// 큰 힘 넷: 땅 가르기 · 용 부르기 · 숲 깨우기 · 하늘 떨어뜨리기, 그리고 이어 쓰기 셋. 규칙만(그림은 powerview.js)
export const PWK=['fold','rift','dragon','forest','skyfall'],PCD={rift:13,dragon:17,forest:18,skyfall:23},PST={rift:6,dragon:7.5,forest:7,skyfall:9};
const PV=(globalThis.process?.env?.PV||'92,84,105,96').split(',').map(Number),HALF=44;
export default function(E){const{gateHit,hurt,ev,cl,fm,cut,after,alive,blast,C,startFold,W}=E;
const seg=(R,x,y)=>{const dx=R.x1-R.x0,dy=(R.y1-R.y0)*1.3,L=dx*dx+dy*dy||1,u=cl(((x-R.x0)*dx+(y-R.y0)*1.3*dy)/L);return Math.hypot(x-R.x0-dx*u,(y-R.y0)*1.3-dy*u)};
const ground=(S,e)=>alive(e)&&!e.fly&&!(e.flo>0),pm=S=>fm(S)*(S.m.big||1)*(S.wet>0?1.4:1);
/* 가장 몰린 곳 */function crowd(S,r){let b=null,n=0;for(const e of S.en){if(!alive(e)||e.up||e.y<S.ar.top+10)continue;let q=0;for(const o of S.en)if(alive(o)&&Math.hypot(o.x-e.x,(o.y-e.y)*1.2)<r)q+=o.bs?4:o.k=='gate'?2:1;if(q>n)n=q,b=e}return b}
const lim=(S,p)=>[cl(p[0],16,374),cl(p[1],S.ar.top+6,S.sg?690:600)];
const can=(S,k)=>k!='fold'&&S.pws.includes(k)&&S.ph=='play'&&!S.pick&&S.cd[k]<=0;
/* 손가락이 그린 길을 받아 힘을 씀. 그린 것이 너무 짧으면 가장 몰린 곳으로 */
function power(S,k,P=[],free){if(!free&&!can(S,k))return false;P=P.map(p=>lim(S,p));let len=0;for(let i=1;i<P.length;i++)len+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const b=crowd(S,k=='forest'?100:80);if(len<46){if(!b&&!P.length&&k!='skyfall')return false;const x=P.length?P[0][0]:b?b.x:W/2,y=P.length?P[0][1]:b?b.y:400;P=k=='rift'?[[24,y+4],[366,y+4]]:k=='dragon'?[[x,Math.min(y+130,S.sg?690:600)],[x,Math.max(S.ar.top,y-150)]]:[[x,y]];len=k=='dragon'?280:0}
 const pw=pm(S)*(free||1);
 if(k=='rift'){let a=P[0],z=P[P.length-1],d=Math.hypot(z[0]-a[0],z[1]-a[1])||1;if(d<230){const g=(230-d)/2/d;a=lim(S,[a[0]-(z[0]-a[0])*g,a[1]-(z[1]-a[1])*g]);z=lim(S,[z[0]+(z[0]-a[0])*g,z[1]+(z[1]-a[1])*g])}S.rift={x0:a[0],y0:a[1],x1:z[0],y1:z[1],t:0,n:0,pw,sd:S.rnd()*99};ev(S,'rift',{r:S.rift})}
 else if(k=='dragon'){/* 고르게 나눈 길. 들어오고 나가는 길을 앞뒤에 붙임 */const L=[P[0]];let q=0,mx=640;for(let i=1;i<P.length&&q<mx;i++){const a=L[L.length-1],d=Math.hypot(P[i][0]-a[0],P[i][1]-a[1]);if(d<14)continue;const m=Math.ceil(d/14);for(let j=1;j<=m&&q<mx;j++){L.push([a[0]+(P[i][0]-a[0])*j/m,a[1]+(P[i][1]-a[1])*j/m]);q+=d/m}}if(L.length<2)L.push([L[0][0],L[0][1]-20]);S.drg={L,i:-22,n:0,pw,fz:0,lv:0,hit:new Set()};ev(S,'dragon',{d:S.drg})}
 else if(k=='forest'){let x=0,y=0;if(P.length>2){let a=1e9,c=-1e9,d=1e9,f=-1e9;for(const p of P){a=Math.min(a,p[0]);c=Math.max(c,p[0]);d=Math.min(d,p[1]);f=Math.max(f,p[1])}x=(a+c)/2;y=(d+f)/2;S.tr0=cl(((c-a)+(f-d)*1.3)/4,78,122)}else{x=P[0][0];y=P[0][1];S.tr0=100}S.tree={x,y,r:S.tr0,t:0,n:0,pw};ev(S,'forest',{t:S.tree})}
 else{S.sky={t:0,p:free?0:cl(S.skp||0),pw,cr:0};S.skp=0;if(!free&&!S.sg&&S.t-(S.mk.fold??-99)<7&&S.fold.st=='idle'){S.sky.cr=1;startFold(S)}ev(S,'sky',{cr:S.sky.cr})}
 if(!free)S.cd[k]=PCD[k]*(S.rush?.55:1)/(1+.25*C(S,'quick'));S.mk[k]=S.t;return true}
const combo=(S,k,x,y)=>{S.cb=(S.cb||0)+1;ev(S,'combo',{k2:k,x,y})};
/* 틈에 용의 불이 닿으면 용암이 흐름 */function lava(S,R){if(R.lava)return;R.lava=1;const n=6;for(let i=0;i<=n;i++){const x=R.x0+(R.x1-R.x0)*i/n,y=R.y0+(R.y1-R.y0)*i/n;S.zn.push({x,y,rx:38,ry:26,t:6,l:6,k:'lava',d:17*R.pw});blast(S,x,y,44,26*R.pw,'fire')}combo(S,'lava',(R.x0+R.x1)/2,(R.y0+R.y1)/2)}
/* 숲에 불이 붙음 */function wild(S,T){if(T.fire)return;T.fire=1;S.zn.push({x:T.x,y:T.y,rx:T.r*1.35,ry:T.r*.95,t:6,l:6,k:'lava',d:20*T.pw});blast(S,T.x,T.y,T.r*1.5,64*T.pw,'fire');for(const e of S.en)if(alive(e)&&Math.hypot(e.x-T.x,e.y-T.y)<T.r*1.5)e.burn=4;combo(S,'wildfire',T.x,T.y)}
function hitGate(S,d){if(S.sg&&!S.open)gateHit(S,d,1)}
function step(S,dt){
 const R=S.rift;if(R){R.t+=dt;if(R.t<1.25){for(const e of S.en){if(!ground(S,e)||e.rf==R)continue;if(R.t>.1&&seg(R,e.x,e.y)<HALF+(e.bs?18:0)){e.rf=R;cut(S,e);hurt(S,e,PV[0]*R.pw*(e.bs?1.35:1)*(e.ice>0?2:1),{by:'rift',big:1});if(e.dead){R.n++;e.sink=1;e.dt=0}else{e.st2=1.7;e.push=0}}}}
  if(R.t>=1.25&&!R.shut){R.shut=1;for(const e of S.en)if(ground(S,e)&&seg(R,e.x,e.y)<HALF+34){hurt(S,e,26*R.pw,{q:1,by:'rift'});e.st2=Math.max(e.st2||0,1);if(e.dead)R.n++}S.best=Math.max(S.best,R.n);ev(S,'riftshut',{r:R,n:R.n});if(S.sg&&Math.min(R.y0,R.y1)<486)hitGate(S,8);after(S,(R.x0+R.x1)/2,(R.y0+R.y1)/2,150,46,R.n);for(const z of S.zn)if(z.dg&&seg(R,z.x,z.y)<60){lava(S,R);break}}if(R.t>7)S.rift=null}
 const D=S.drg;if(D){const a=Math.max(0,Math.floor(D.i));D.i+=dt*36;const b=Math.floor(D.i);for(let j=a;j<=Math.min(b,D.L.length-1);j++){const[x,y]=D.L[j];if(j<=D.lj)continue;D.lj=j;for(const e of S.en)if(alive(e)&&!D.hit.has(e.id)&&Math.hypot(e.x-x,(e.y-y)*1.15)<64+(e.bs?20:0)){D.hit.add(e.id);hurt(S,e,PV[1]*D.pw*(e.bs?1.6:1),{by:'dragon',big:1});if(e.dead)D.n++;else{e.burn=3.5;e.st2=Math.max(e.st2||0,.5)}}
   if(j%4==1)S.zn.push({x,y,rx:44,ry:30,t:4.2,l:4.2,k:'fire',dg:1,d:15*D.pw});if(S.sg&&y<452&&!D.gt){D.gt=1;hitGate(S,9)}if(S.rift&&!S.rift.lava&&seg(S.rift,x,y)<56)lava(S,S.rift);if(S.tree&&!S.tree.fire&&Math.hypot(S.tree.x-x,S.tree.y-y)<S.tree.r+16)wild(S,S.tree)}
  if(D.i>D.L.length+26){S.best=Math.max(S.best,D.n);ev(S,'dragonend',{n:D.n});S.drg=null}}
 const T=S.tree;if(T){const t0=T.t;T.t+=dt;if(t0<.28&&T.t>=.28){T.A=[];for(const e of S.en)if(alive(e)&&!(e.flo>0)&&!e.up&&Math.hypot(e.x-T.x,(e.y-T.y)*1.3)<T.r+(e.bs?20:8)){cut(S,e);e.flo=e.f0=1.75;e.fh=e.bs?70:150;e.fd=PV[2]*T.pw*(e.bs?1.4:1);T.A.push(e)}ev(S,'grabbed',{t:T,n:T.A.length})}
  for(const e of T.A||[])if(e.flo>0&&!e.bs){e.x+=(T.x+(e.x-T.x)*.72-e.x)*Math.min(1,dt*1.6)}
  if(T.A&&!T.done&&T.t>2.08){T.done=1;T.n=T.A.filter(e=>e.dead).length;S.best=Math.max(S.best,T.n);ev(S,'treeend',{t:T,n:T.n});after(S,T.x,T.y,T.r,T.r*.7,T.n)}
  if(T.t>.4&&!T.fire)for(const z of S.zn)if(z.dg&&Math.hypot(z.x-T.x,z.y-T.y)<T.r+16){wild(S,T);break}
  if(T.t>6.5)S.tree=null}
 const K=S.sky;if(K){K.t+=dt;if(!K.hit){K.v=(K.v||.3)+dt*3.6;if(!(K.cr&&K.p>.55&&S.fold.st=='up'))K.p+=K.v*dt;if(K.p>=1){K.p=1;K.hit=K.t;let n=0;const d=PV[3]*K.pw*(K.cr?1.9:1);for(const e of S.en){if(!alive(e))continue;cut(S,e);e.flo=0;hurt(S,e,d*(e.bs?1.5:1),{by:'sky',big:1});if(e.dead){n++;e.flat=1}else{e.st2=2.1;if(e.fly)e.st2=1.4}}K.n=n;S.best=Math.max(S.best,n);hitGate(S,K.cr?20:15);ev(S,'skyhit',{n,cr:K.cr});if(K.cr)combo(S,'crush',W/2,400);after(S,195,400,185,110,n)}}
  else if(K.t-K.hit>1.5)S.sky=null}
 /* 살려 준 이들이 마지막 땅에 군대를 끌고 옴 */if(S.al&&S.al.length&&S.ph=='play'){const q=S.sg?1-S.gate/S.gmx:S.kill/Math.max(1,S.total);if(q>[.3,.5,.7][S.an2||0]&&S.en.length>5&&!S.rift&&!S.drg&&!S.tree){const k=S.al.shift();S.an2=(S.an2||0)+1;ev(S,'ally',{k2:k});if(k=='time'){const b=crowd(S,120),x=b?b.x:195;for(let i=0;i<14;i++)S.herd.push({orc:1,x:cl(x+(i%5-2)*44+(S.rnd()-.5)*20,24,366),y:S.ar.bk+20+Math.floor(i/5)*36+S.rnd()*14,t:0,h:new Set(),w:S.rnd()*5})}else if(k=='wave')power(S,'dragon',[[60,560],[120,430],[260,330],[330,240]],.8);else power(S,'forest',[],.8)}}}
return{power,step,can,crowd,seg}}
