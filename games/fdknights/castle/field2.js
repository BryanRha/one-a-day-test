// 뒤에 더한 싸움 상황: 하늘 자루 · 성문 쇠뇌 · 사슴 몰이 · 별 잇기 · 별 끌어내리기, 그리고 별 대장의 기술 · 돌벽. 규칙만(그림은 fieldview2.js)
/* 별이 떠 있는 자리 */export const STAR=[[70,300],[195,276],[320,300],[118,380],[272,380],[78,462],[312,462]];
export const NEW=['sack','xbow','deer','link','pull'];
/* 쇠뇌가 나오는 판: 쇠뇌 판, 그리고 다리와 함께 나오는 마지막 땅 */export const XB=S=>S.u=='xbow'||!!S.f.xb;
const SHY=S=>Math.max(446,S.ram.y-62);
export default function(E){const{hurt,ev,cl,alive,EN,hurtWall,hitMan,cut,gateRaw,fall}=E;
const lose=(S,why)=>{if(S.ph!='play')return;S.ph='lose';S.f.why=why;ev(S,'lose')};
function init(S){const n=S.node,u=S.u,f=S.f;
 if(u=='sack'){f.fs=[];f.out=0;f.all=14;f.need=n.lap?9:8;f.ok=0;f.lost=0;f.nx=1.4;f.s2=[11,13]}
 if(u=='deer'){f.v=[];f.out=0;f.all=12;f.need=7;f.ok=0;f.lost=0;f.nx=1;f.s2=[9,11]}
 if(u=='xbow'||u=='moat'&&n.r>2&&!n.ft){f.hp=u=='moat'?2:3;f.nx=u=='moat'?9:6;f.am=0;f.sh=0}
 if(u=='link'){f.s=STAR.map(([x,y],i)=>({i,x,y,cd:0}));f.nl=0}
 if(u=='pull'){f.w=0;f.tn=0;f.nx=2.6;f.br=0;f.hold=0;f.sk=7;f.ft=0;f.pd=[];f.dr=null;f.st=[];f.stun=0}
 if(u=='wheel'&&n.r>1)f.pl={x:195,t:0,hp:3}}
/* 적이 이 자리에 몇이나 닿아 있나 */const near=(S,x,y,r)=>{let c=0;for(const e of S.en)if(alive(e)&&!e.fly&&!EN[e.k].pr&&!e.und&&!(e.ice>0)&&!(e.st2>0)&&!(e.lock>0)&&!(e.flo>0)&&Math.hypot(e.x-x,(e.y-y)*1.2)<EN[e.k].r+r)c++;return c};
function step(S,dt){const u=S.u,f=S.f,C=S.cmd;
 if(S.wl)S.wl=S.wl.filter(w=>(w.t-=dt,w.a=Math.min(1,(w.a||0)+dt*5),w.t>0));
 if(u=='sack'){if(f.out<f.all&&(f.nx-=dt)<=0){f.nx=2.6;const m=f.out>=6&&f.out%4==2?2:1;let x0=0;for(let i=0;i<m&&f.out<f.all;i++){let x=50+S.rnd()*290;/* 같은 자리에 잇달아 떨어지지 않게 */if(Math.abs(x-(f.lx??195))<80)x=x>195?x-130:x+130;if(i)x=x0>195?x0-140:x0+140;x0=f.lx=x;f.fs.push({id:f.out++,x:cl(x,50,340),y:412+S.rnd()*120,t:2.6,l:8,st:0})}ev(S,'sackin',{})}
  for(const s of f.fs){const d=Math.hypot(C.x-s.x,(C.y-s.y)*1.2),up=C.down<=0;if(s.st==0){if((s.t-=dt)<=0){if(up&&d<46)got(S,s,1);else{s.st=1;ev(S,'sackland',{x:s.x,y:s.y})}}}
   else if(s.st==1){s.l-=dt;s.hn=near(S,s.x,s.y,10);if(up&&d<34)got(S,s,0);else if(s.hn&&(s.st2=(s.st2||0)+dt)>1.1||s.l<=0){s.rm=1;f.lost++;ev(S,'sacklost',{x:s.x,y:s.y,by:s.l<=0?'t':'e'})}}
   else{/* 땅을 접어 튕긴 자루: 영웅에게 날아옴 */s.ft+=dt;s.x+=(C.x-s.x)*Math.min(1,dt*3.4);s.y+=(C.y-s.y)*Math.min(1,dt*3.4);if(s.ft>.75)got(S,s,1)}}
  f.fs=f.fs.filter(s=>!s.rm);if(f.lost>f.all-f.need)lose(S,'자루를 너무 많이 놓쳤어요')}
 if(u=='deer'){if(f.out<f.all&&(f.nx-=dt)<=0){f.nx=7.5;const c=90+S.rnd()*210;for(let i=0;i<3&&f.out<f.all;i++)f.v.push({i:f.out++,x:cl(c+(i-1)*44,44,346),y:300+S.rnd()*44,hp:6,w:S.rnd()*6,t:0,vx:0,vy:0,d:'f'});ev(S,'deerin',{x:c,y:300})}
  for(const v of f.v){if(v.gone){v.ft+=dt;if(v.gone==1){v.y-=230*dt;v.x+=(v.x<195?-60:60)*dt}continue}v.t+=dt;const dx=v.x-C.x,dy=v.y-C.y,d=Math.hypot(dx,dy)||1,sc=C.down<=0&&d<125;let tx=0,ty=0;
   if(sc){const q=(150-d)/60;tx=dx/d*120*q;ty=dy/d*120*q;/* 위에서 몰면 성문 쪽으로 조금 휨 */if(dy>10)tx+=(195-v.x)*.5}else{tx=Math.sin(v.t*.9+v.i*2)*22;ty=v.t>22?-70:v.y<300?14:v.y>470?-12:Math.cos(v.t*.7+v.i)*9}
   /* 밑에서 다가가면 위로는 조금만 물러남: 시간이 다 되었거나 땅이 접힐 때만 떠남 */if(ty<0&&v.t<22)ty*=.3;v.sc=sc;v.vx+=(tx-v.vx)*Math.min(1,dt*7);v.vy+=(ty-v.vy)*Math.min(1,dt*7);v.x=cl(v.x+v.vx*dt,36,354);v.y=cl(v.y+v.vy*dt,v.t<22?266:0,552);v.w+=dt*(sc?2.4:.7);v.hn=near(S,v.x,v.y,8);if(v.hn){v.hp-=dt*Math.min(2,v.hn);v.fl=.1}v.fl=Math.max(0,(v.fl||0)-dt);
   if(v.y>520&&Math.abs(v.x-195)<100){v.rm=1;f.ok++;ev(S,'deerok',{x:v.x,y:v.y})}else if(v.hp<=0||v.y<226){v.gone=v.hp<=0?2:1;v.ft=0;f.lost++;ev(S,'deerlost',{x:v.x,y:v.y,by:v.hp<=0?'e':'t'})}}
  f.v=f.v.filter(v=>!v.rm&&!(v.gone&&v.ft>1));if(f.lost>f.all-f.need)lose(S,'사슴을 너무 많이 놓쳤어요')}
 if(XB(S)&&!S.open){if(f.sh>0)f.sh-=dt;if(f.bolt){f.bolt.t+=dt*2.6;if(f.bolt.t>=1){const y=SHY(S),w=f.sh>0||(S.wl||[]).some(w=>w.y<S.ram.y);f.bolt=null;f.nx=f.hp>0?f.xb?11:8.4:1e9;if(w){f.hp--;f.sh=0;f.uses++;if(!f.hp)f.nx=1e9;for(const e of S.en)if(alive(e)&&!e.fly&&Math.abs(e.x-195)<44&&e.y<y+10){hurt(S,e,150*S.hpm,{by:'bolt2',big:1});if(!e.dead)e.st2=1}ev(S,'xback',{y,left:f.hp});gateRaw(S,S.gmx*(f.xb?.1:.24))}else{hitMan(S,S.ram,S.ram.mx*(S.node.tw?.1+S.node.tw*.003:S.node.ft?.15:.24)/S.dm);ev(S,'xhit',{x:195,y:S.ram.y})}}}
  else if(f.am>0){if((f.am-=dt)<=0){f.am=0;f.bolt={t:0};ev(S,'xshot')}}else if(f.hp>0&&(f.nx-=dt)<=0){f.am=3.2;ev(S,'xaim')}}
 if(u=='link')for(const s of f.s)s.cd=Math.max(0,s.cd-dt);
 if(u=='moat'&&!S.open){/* 적이 틈에 몰려 있으면 다리를 하나 걷어 감. 마지막 땅에서는 더 적은 수로 · 더 빨리 · 더 여러 번 */const X=S.node.r>2&&!S.node.ft,[nn,sec,mx]=X?[3,3,3]:S.node.r>0?[6,5,2]:[7,4,1];f.trs=sec;if(f.pr3){/* 교각이 셋: 적이 붙은 교각부터 무너짐 */for(const p of f.pr3)if(p.on&&f.fill<f.need&&(f.tk||0)<mx&&near(S,p.x,520,50)>=3){p.t+=dt;if(p.t>=sec){p.t=0;p.on=0;f.tk=(f.tk||0)+1;f.fill--;ev(S,'unbridge',{n:f.fill,x:p.x})}}else p.t=Math.max(0,p.t-dt*2)}else if(f.fill>0&&f.fill<f.need&&(f.tk||0)<mx&&near(S,195,520,52)>=nn){f.tr0=(f.tr0||0)+dt;if(f.tr0>=sec){f.tr0=0;f.tk=(f.tk||0)+1;f.fill--;ev(S,'unbridge',{n:f.fill})}}else f.tr0=Math.max(0,(f.tr0||0)-dt*2)}
 if(u=='wheel'&&f.pl){f.pl.t+=dt;{/* 미렌 숲: 바퀴가 하나 남으면 방패가 그 앞을 오래 지킴. 비켜난 틈에 던지거나 방패부터 깨기 */const L=S.node.r==2&&!S.node.tw?f.wh.filter(w=>w.on):[],to=L.length==1?L[0].x+(Math.sin(f.pl.t*1.25)>.45?(L[0].x<195?150:-150):0):195+Math.sin(f.pl.t*.85)*108;f.pl.x+=Math.max(-230*dt,Math.min(230*dt,to-f.pl.x))}f.pl.fl=Math.max(0,(f.pl.fl||0)-dt)}
 if(u=='pull')pullStep(S,dt);else if(f.pd||f.dr||f.st)skills(S,dt)}
const got=(S,s,air)=>{s.rm=1;S.f.ok++;S.f.uses++;S.kill+=4;ev(S,'sackok',{x:s.x,y:s.y,air})};
/* 땅을 꺾을 때 */function snap(S){const f=S.f;if(S.u=='sack')for(const s of f.fs)if(s.st==1&&s.y>268&&s.y<474){s.st=2;s.ft=0;ev(S,'sackup',{x:s.x,y:s.y})}
 if(S.u=='deer')for(const v of f.v)if(!v.gone&&v.y>268&&v.y<474){v.gone=1;v.ft=0;/* 놀란 사슴은 여덟 번까지 다시 돌아옴: 접는 버릇 때문에 바로 지지 않게 */const bk=(f.re=(f.re||0)+1)<=8;if(bk){f.out--;f.nx=Math.min(f.nx,3.5)}else f.lost++;ev(S,'deerlost',{x:v.x,y:v.y,by:'fold',bk})}
 if(f.pd?.length){f.pd=[];ev(S,'puddry')}if(f.dr){ev(S,'doorshut',{});f.dr=null}}
/* ── 별 잇기: 손가락이 지난 별의 번호 ── */
function link(S,L){const f=S.f;if(S.u!='link'||S.ph!='play'||S.pick)return false;L=[...new Set(L)].filter(i=>f.s[i]&&f.s[i].cd<=0);if(L.length<2)return false;const n=L.length,d=46*S.hpm*(.5+.28*n);f.uses++;f.nl=Math.max(f.nl,n);const k0=S.kill;L.forEach((i,j)=>{const s=f.s[i];s.cd=6.2;S.bq.push({x:s.x,y:s.y+24,r:58,d,t:.12+j*.09,k:'lstar'})});ev(S,'linked',{L:L.map(i=>[f.s[i].x,f.s[i].y]),n});return true}
/* ── 별 끌어내리기 ── */
function pullStep(S,dt){const f=S.f,b=S.en.find(e=>e.bs);f.stun=Math.max(0,f.stun-dt);if(b&&!f.b){f.b=b;b.up=1;b.y=250}const e=f.b;if(!e)return;if(e.dead){if(!f.bd){f.bd=1;f.pd=[];f.dr=null;for(const o of S.en)if(alive(o))hurt(S,o,1e6,{q:1})}return}
 if(e.up){f.bt=(f.bt||0)+dt;e.y+=(262-e.y)*Math.min(1,dt*2);e.x+=(195+Math.sin(f.bt*.5)*(70-f.w*50)-e.x)*Math.min(1,dt*3);e.mv=1;e.w+=dt;f.ft+=dt;
  /* 4초에 한 번 1.3초 동안 빛남: 그동안 당기면 줄이 팽팽해짐 */f.nx-=dt;if(f.nx<=0){if(f.br){f.br=0;f.nx=2.9}else{f.br=1;f.nx=1.35;ev(S,'glow',{x:e.x,y:e.y})}}
  if(f.hold&&!f.stun){if(f.br&&f.nx<1.05){f.tn+=dt/.62;if(f.tn>=1){f.tn=0;f.w=Math.max(0,f.w-.3);f.stun=1.1;f.hold=0;ev(S,'ropecut',{x:e.x,y:e.y})}}else{f.w=Math.min(1,f.w+dt*.16);f.tn=Math.max(0,f.tn-dt)}}else{f.tn=Math.max(0,f.tn-dt*1.4);f.w=Math.max(0,f.w-dt*.012)}
  /* 적이 다 떨어지면 별도 지쳐서 저절로 끌려 내려옴(끝나지 않는 싸움 막기) */if(S.pi>=S.plan.length&&!S.q.length&&!S.en.some(o=>o!==e&&alive(o)))f.w=Math.min(1,f.w+dt*.12);
  if(f.w>=1){f.w=0;f.tn=0;f.hold=0;f.br=0;f.nx=3;fall(S,e)}
  else if((f.sk-=dt)<=0){f.sk=9;ability(S,e)}else if(f.sk<1.4&&f.sk+dt>=1.4)ev(S,'warn',{k2:e.k,x:e.x,y:e.y})}
 else if((e.dn-=dt)<=0){e.up=1;f.w=.2;f.sk=5;ev(S,'rise',{x:e.x,y:e.y})}
 skills(S,dt)}
/* 별 대장 넷의 기술(떠 있을 때도 땅에서도 같음): 물동이 별 = 적을 살리는 빛 웅덩이 · 구두쇠 별 = 준비 시간을 가져감 · 문지방 별 = 적을 옮기는 두 문 · 걸상 별 = 돌이 떨어짐 */
function ability(S,e){const f=S.f;e.sw=.42;f.pd||=[];f.st||=[];ev(S,'ability',{k2:e.k,x:e.x,y:e.y});
 if(e.k=='bjar')f.pd.push({x:80+S.rnd()*230,y:S.sg?500:330+S.rnd()*110,t:10,a:0});
 if(e.k=='bcoin'){if(f.hold){ev(S,'coinblock',{x:e.x,y:e.y});return}for(const k in S.cd)if(k!='hero')S.cd[k]+=3.5;ev(S,'coin',{x:e.x,y:e.y})}
 if(e.k=='bdoor'){const l=S.rnd()<.5;f.dr={ax:l?96:294,ay:270,bx:l?294:96,by:S.sg?520:488,t:10,n:0};ev(S,'dooropen',{...f.dr})}
 if(e.k=='bseat'){for(let i=0;i<3;i++)f.st.push({x:i?cl(60+S.rnd()*270,50,340):cl(S.cmd.x,50,340),y:i?S.ar.lo-60+S.rnd()*140:S.cmd.y,t:1.7+i*.35,r:60})}}
function skills(S,dt){const f=S.f;
 if(f.pd)f.pd=f.pd.filter(p=>{p.t-=dt;p.a=Math.min(1,p.a+dt*2);for(const e of S.en)if(alive(e)&&!e.fly&&!e.bs&&e.hp<e.mx&&Math.hypot(e.x-p.x,(e.y-p.y)*1.4)<66)e.hp=Math.min(e.mx,e.hp+e.mx*.22*dt);if(S.zn.some(z=>Math.hypot(z.x-p.x,z.y-p.y)<60)){ev(S,'puddry');return false}return p.t>0});
 const D=f.dr;if(D){D.t-=dt;for(const e of S.en)if(alive(e)&&!e.fly&&!e.bs&&!e.dd&&!EN[e.k].pr&&Math.hypot(e.x-D.ax,(e.y-D.ay)*1.2)<44){e.dd=1;e.x=D.bx+(S.rnd()-.5)*30;e.y=D.by;D.n++;ev(S,'doorgo',{x:e.x,y:e.y})}if(D.t<=0)f.dr=null}
 if(f.st)f.st=f.st.filter(q=>{if((q.t-=dt)>0)return true;for(const e of S.en)if(alive(e)&&!e.bs&&Math.hypot(e.x-q.x,(e.y-q.y)*1.25)<q.r){hurt(S,e,110*S.hpm,{by:'slab',big:1});if(!e.dead)e.st2=1.2}for(const m of[S.cmd,...S.sq])if(!(m.down>0)&&Math.hypot(m.x-q.x,(m.y-q.y)*1.25)<q.r)hitMan(S,m,m===S.cmd?60:40);ev(S,'slabhit',{x:q.x,y:q.y});return false})}
/* ── 돌벽(석공): 적이 멈춰 섬 ── */
function wall(S,y,t,w=350,cx=195){(S.wl||=[]).push({x:cx,y,w,t,l:t,a:0});if(S.wl.length>3)S.wl.shift();ev(S,'wallup',{x:cx,y,w});for(const e of S.en)if(alive(e)&&!e.fly&&!e.bs&&Math.abs(e.x-cx)<w/2&&e.y>y-14&&e.y<y+26&&!EN[e.k].pr)e.push=Math.max(e.push||0,e.y-y+22)}
/* 벽에 막혔나(대장 · 날짐승 · 땅속은 지나감) */const block=(S,e,ny)=>S.wl&&!e.fly&&!e.bs&&!e.und&&!(S.lt>.3)&&S.wl.some(w=>Math.abs(e.x-w.x)<w.w/2+8&&e.y<=w.y-5&&ny>w.y-12);
/* 손에 든 탑 */function hand(S,h){const f=S.f;if(XB(S)&&f.hp>0&&!S.open&&!(f.xb&&!f.am&&!f.bolt)){const y=SHY(S);/* 겨누는 동안에는 휙 던지거나 성문 쪽에 놓아도 막는 자리로 감 */if(!f.xb&&(f.am>0||f.bolt)&&(h.auto||h.ty<446)||!(f.xb&&h.auto)&&Math.abs(h.tx-195)<72&&Math.abs(h.ty-y)<54){h.tx=195;h.ty=y;h.sp='plate';h.gate=0;return true}}return false}
function handHit(S,q){const f=S.f;if(q=='plate'){f.sh=2.6;ev(S,'shieldup',{x:195,y:SHY(S)});return true}if(q.x&&f.pl&&f.pl.hp>0&&Math.abs(f.pl.x-q.x)<48){f.pl.hp--;f.pl.fl=.5;ev(S,'plate',{x:f.pl.x,left:f.pl.hp});return true}return false}
function won(S){const f=S.f;if(S.u=='sack')return f.out>=f.all&&!f.fs.length?1:0;if(S.u=='deer')return f.out>=f.all&&!f.v.length?1:0;if(S.u=='pull')return f.bd?1:0;if(S.u=='link'&&S.rush&&S.pi>=S.plan.length&&!S.q.length&&!S.en.some(e=>!e.dead)){if(S.kill/S.total<.5){lose(S,'적이 너무 많이 지나갔어요');return 0}return 1}return null}
const gateMul=S=>S.u=='xbow'&&S.f.hp>0?S.node.ft?.5:.3:S.u=='bob'?.06:1;
return{near,init,step,snap,link,wall,block,hand,handHit,won,gateMul,ability,shy:SHY,lose}}
