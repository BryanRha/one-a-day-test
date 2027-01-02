// 별밤에만 나오는 싸움 상황 넷: 별실 끊기 · 달빛 거울 · 기우는 땅 · 별추. 규칙만(그림은 fieldview3.js, 흉내 손은 fieldbot.js)
export const NIGHT=['web','beam','tilt','bob'],MIR=[195,586],BOBY=236;
const SX=[74,134,195,256,316];
export default function(E){const{hurt,ev,cl,alive,blast,EN,cut,gateRaw}=E;
function init(S){const u=S.u,f=S.f;
 if(u=='web'){f.th=[];f.wv=0;f.wm=7;f.nx=1.4;f.sv=0;f.ct=0;f.id=0}
 if(u=='beam'){f.m={a:-Math.PI/2,ta:-Math.PI/2,en:1,on:0,n:0,tk:0,lk:0};f.cr=[{x:112,y:424,p:0},{x:282,y:368,p:2.4}]}
 if(u=='tilt'){f.tl=0;f.tp=0;f.en=1;f.lk=0;f.kn=0;f.sg=0}
 if(u=='bob'){f.a=-1.2;f.hn=0;f.cd=1.2;f.dp=null}}
const bobX=f=>195+Math.sin(f.a)*128;
/* ── 별실: 그은 선이 실을 지났나. 고치보다 위여야 끊김 ── */
function slash(S,x0,y0,x1,y1){const f=S.f;if(S.u!='web'||S.ph!='play'||S.pick)return 0;let n=0;for(const t of f.th){if(t.cut||(x0-t.x)*(x1-t.x)>0||x0==x1)continue;const y=y0+(y1-y0)*(t.x-x0)/(x1-x0);if(y>t.y-t.h-(t.g?78:30))continue;t.cut=1;t.v=60;n++;if(!t.g)f.uses++;ev(S,'webcut',{x:t.x,y:t.y-t.h-70,g:t.g})}return n}
/* ── 거울: 지금 빛이 지나는 길. 수정에 닿으면 셋으로 갈라짐 ── */
function rays(S){const f=S.f,m=f.m,[mx,my]=MIR,dx=Math.cos(m.a),dy=Math.sin(m.a),y0=my-44;let hit=null,d=620;for(const c of f.cr){const q=(c.x-mx)*dx+(c.y-y0)*dy,o=Math.abs((c.x-mx)*dy-(c.y-y0)*dx);if(q>40&&o<21&&q<d)d=q,hit=c}const L=[[mx,y0,mx+dx*d,y0+dy*d]];if(hit)for(const a of[-.5,0,.5])L.push([hit.x,hit.y,hit.x+Math.cos(m.a+a)*380,hit.y+Math.sin(m.a+a)*380]);f.hc=hit;return L}
const onRay=(r,e,w)=>{const dx=r[2]-r[0],dy=r[3]-r[1],l=Math.hypot(dx,dy),q=((e.x-r[0])*dx+(e.y-14-r[1])*dy)/l;return q>0&&q<l&&Math.abs((e.x-r[0])*dy-(e.y-14-r[1])*dx)/l<w};
const aimAt=(S,x,y)=>{S.f.m.ta=cl(Math.atan2(Math.min(y,MIR[1]-60)-(MIR[1]-44),x-MIR[0]),-Math.PI+.2,-.2)};
/* ── 별추 ── */function drop(S){const f=S.f;if(S.u!='bob'||S.ph!='play'||S.pick||S.open||f.cd>0||f.dp)return false;f.dp={x:bobX(f),t:0};f.uses++;ev(S,'bobdrop',{x:f.dp.x});return true}
function spawn(S,x,y,n){for(let i=0;i<n;i++){const c=EN.tur,hp=c.hp*S.hpm,a=i/n*6.28;S.en.push({id:S.id++,k:'tur',fly:0,x:cl(x+Math.cos(a)*24,38,352),gx:cl(x+Math.cos(a)*40,44,346),y:y+Math.sin(a)*14,bs:0,au:0,hp,mx:hp,at:c.at*.5,w:S.rnd()*9,sw:0,st:'go',a:.4,st2:.8})}}
function step(S,dt){const u=S.u,f=S.f;
 if(u=='web'){if(f.wv<f.wm&&(f.nx-=dt)<=0){f.nx=5;const k=f.wv++,m=[2,2,3,3,3,4,4][k],P=SX.slice();for(let i=0;i<m;i++){const x=P.splice(Math.floor(S.rnd()*P.length),1)[0]+(S.rnd()-.5)*16,g=k%2==1&&!i?1:0,n=g?0:5+(S.node.r>1?1:0);S.total+=n;f.th.push({id:f.id++,x,y:330+S.rnd()*150,h:400+i*46,vy:55+k*2,g,n,v:0,w:S.rnd()*6})}ev(S,'webin',{k})}
  for(const t of f.th){if(t.cut){t.v+=1500*dt;t.h-=t.v*dt}else t.h-=t.vy*dt;if(t.h>0)continue;t.rm=1;if(t.g){if(t.cut){ev(S,'cradlelost',{x:t.x,y:t.y})}else{f.sv++;S.cd.fold=Math.max(0,S.cd.fold-4);S.wall=Math.min(S.wmx,S.wall+S.wmx*.06);f.uses++;ev(S,'cradleok',{x:t.x,y:t.y})}continue}
   if(t.cut){const k0=S.kill;S.kill+=t.n;blast(S,t.x,t.y,80,135*S.hpm,'web',{big:1});for(const e of S.en)if(alive(e)&&!e.bs&&Math.hypot(e.x-t.x,(e.y-t.y)*1.25)<80)e.st2=1.2;const n=S.kill-k0;f.ct++;S.best=Math.max(S.best,n);ev(S,'webfall',{x:t.x,y:t.y,n,hit:n-t.n})}else{spawn(S,t.x,t.y,t.n);ev(S,'webland',{x:t.x,y:t.y})}}
  f.th=f.th.filter(t=>!t.rm)}
 if(u=='beam'){const m=f.m;for(const c of f.cr){c.p+=dt;c.x=(c.y>400?118:276)+Math.sin(c.p*.5)*52}if(m.on&&!m.lk&&m.en>0){m.a+=cl(m.ta-m.a,-3.2*dt,3.2*dt);m.en-=dt/3.6;m.t=(m.t||0)+dt;if((m.tk-=dt)<=0){m.tk=.1;const L=rays(S);for(const e of S.en){if(!alive(e))continue;let n=0;for(const r of L)if(onRay(r,e,13+EN[e.k].r*.7))n++;if(!n)continue;e.lit=.25;hurt(S,e,Math.min(2,n)*7.2*S.hpm*(e.bs?.8:1),{by:'moon',q:1});if(e.dead)m.n++}}if(m.en<=0){m.en=0;m.lk=1;ev(S,'beamout')}}
  else{if(m.t){f.uses+=m.t>.5?1:0;S.best=Math.max(S.best,m.n);ev(S,'beamend',{n:m.n});m.t=0;m.n=0}m.en=Math.min(1,m.en+dt/5.2);if(m.lk&&m.en>.4)m.lk=0}
  for(const e of S.en)e.lit=Math.max(0,(e.lit||0)-dt)}
 if(u=='tilt'){if(f.lk){f.tl=0;if(f.en>.4)f.lk=0}if(Math.abs(f.tl)>.15){f.en-=dt/4.2;if(f.en<=0){f.en=0;f.lk=1;ev(S,'tiltout')}}else f.en=Math.min(1,f.en+dt/5.5);f.tp+=(f.tl-f.tp)*Math.min(1,dt*7);const sg=f.tp>.2?1:f.tp<-.2?-1:0;if(sg!=f.sg){if(sg){f.uses++;ev(S,'tilts',{d:sg})}else if(f.kn){S.best=Math.max(S.best,f.kn);ev(S,'tiltend',{n:f.kn});f.kn=0}f.sg=sg}
  for(const e of S.en){if(!alive(e)||e.fly||e.up||EN[e.k].pr||e.und||e.flo>0||e.lock>0)continue;/* 같은 쪽으로 오래 기울면 버팀: 반대로 꺾으면 다시 미끄러짐 */if(sg&&e.gs!=sg){e.gs=sg;e.gr=0}if(sg)e.gr=Math.min(1,(e.gr||0)+dt/.95);const w=(e.bs?.22:e.k=='gate'||e.k=='clam'?.62:e.k=='gear'?1.5:1)*(e.ice>0?1.7:e.st2>0?1.3:1);e.vx=(e.vx||0)*Math.exp(-dt*2.4)+f.tp*760*w*(1-.8*(e.gr||0))*dt;if(Math.abs(e.vx)>2){e.x+=e.vx*dt;e.gx=e.x}if(e.x<40||e.x>350){if(e.bs){e.x=cl(e.x,40,350);if(Math.abs(e.vx)>24){hurt(S,e,70*S.hpm,{by:'cliff',big:1});e.st2=1}e.vx*=-.5}else if(Math.abs(e.vx)>26){const v=e.vx;hurt(S,e,1e6,{q:1,by:'cliff'});if(e.dead){e.dt=9;f.kn++;ev(S,'cliff',{x:e.x,y:e.y,v,k2:e.k})}}else{e.x=cl(e.x,40,350);e.vx=0}}}
  const s=f.tp*64*dt;for(const m of[S.cmd,...S.sq,...S.dolls])if(!(m.down>0))m.x=cl(m.x+s,34,356)}
 if(u=='bob'&&!S.open){f.a+=dt*(1.5+.24*Math.min(5,f.hn));if(f.dp){f.dp.t+=dt;if(f.dp.t>=.45){const x=f.dp.x,d=Math.abs(x-195);f.dp=null;f.cd=5.4;if(d<46){const p=d<17;f.hn++;ev(S,'bobhit',{x,p});gateRaw(S,S.gmx*(p?.25:.16));for(const e of S.en)if(alive(e)&&!e.fly&&e.y<480&&Math.abs(e.x-195)<90)e.st2=1.4}else{const k0=S.kill;blast(S,x,470,104,170*S.hpm,'bob',{big:1});S.best=Math.max(S.best,S.kill-k0);ev(S,'bobmiss',{x,n:S.kill-k0})}}}else f.cd=Math.max(0,f.cd-dt)}}
const slow=(S,e)=>e.lit>0?.5:1;
const won=S=>S.u=='web'&&(S.f.wv<S.f.wm||S.f.th.length)?0:null;
return{init,step,slash,rays,aimAt,drop,bobX,slow,won}}
