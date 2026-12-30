// 합동 기술 · 행동이 바뀌는 카드 · 목표 영웅 · 현상범 · 큰 보스: 여섯 모드가 같이 씀 · 모드마다 다른 점은 X.mode() 로 가름(성벽의 합동 기술 몸짓은 wall.js 의 duet)
import {KIND,JOB,HERO,HK,ROLE,CARD} from './rules.js?v=6513e34373';
/* 두 병사가 모두 2등급이 되면 켜지고 그 판 끝까지 감 · 병사마다 짝이 둘 */
export const COMBO={
 fang:{k:['cb','lion'],n:'쌍아 베기',d:'사자가 벤 자리를 백호 그림자가 또 벱니다',c:'#7ac8ff'},
 blaze:{k:['eagle','fox'],n:'불화살',d:'화살이 꽂힌 자리에 불이 붙습니다',c:'#ff9a3a'},
 light:{k:['bear','stag'],n:'빛의 방패',d:'사슴이 곰을 고치면 방패에서 빛이 터집니다',c:'#ffe98a'},
 mist:{k:['cobra','fox'],n:'독안개 폭발',d:'독 걸린 몹에 불덩이가 닿으면 독이 터집니다',c:'#a8ff4a'},
 aim:{k:['owl','eagle'],n:'별 조준',d:'표식이 붙은 몹에게 화살을 세 발 쏩니다',c:'#9ab8ff'},
 bowl:{k:['rhino','bull'],n:'몰아치기',d:'밀려난 몹이 뒤의 몹과 부딪혀 함께 기절합니다',c:'#ffc98a'},
 echo:{k:['turtle','rabbit'],n:'메아리 등껍질',d:'토끼가 종을 치면 거북 둘레의 몹이 기절합니다',c:'#7af0e8'},
 barb:{k:['turtle','cobra'],n:'독가시 등껍질',d:'거북을 문 몹이 독에 걸립니다',c:'#8aff4a'},
 gale:{k:['rabbit','cb'],n:'질풍 춤',d:'토끼가 종을 치면 백호가 한 바퀴 크게 벱니다',c:'#7af0e8'},
 star:{k:['owl','stag'],n:'별빛 심판',d:'사슴이 치료할 때 표식 붙은 몹 셋에게 빛이 떨어집니다',c:'#d8e4ff'},
 quake:{k:['bear','bull'],n:'땅울림',d:'황소가 땅을 치면 곰이 선 자리도 함께 울립니다',c:'#ff9a5a'},
 hunt:{k:['lion','rhino'],n:'몰이 사냥',d:'코뿔소가 들이받은 자리를 사자의 그림자가 벱니다',c:'#ffd24a'},
 /* 처음 받는 여섯 병사끼리 되는 것을 셋 → 여섯으로 */
 ember:{k:['cb','fox'],n:'불꽃 칼춤',d:'백호가 쓰러뜨린 몹이 불길을 뿜으며 터집니다',c:'#ff7a3a'},
 pack:{k:['bear','lion'],n:'방패와 대검',d:'곰이 세 번 내려칠 때마다 사자가 그 자리를 크게 벱니다',c:'#ffc93a'},
 ray:{k:['stag','eagle'],n:'빛의 화살',d:'사슴이 치료하면 독수리가 가장 튼튼한 몹을 두 발 더 쏩니다',c:'#d8ff9a'}};
/* 한 판에 켤 수 있는 수: 어느 짝을 먼저 키울지가 판단 */export const CMAX=3;
export const CK=Object.keys(COMBO),kindsOf=h=>HERO[h].from.map(j=>JOB[j].k),comboOf=(a,b)=>CK.find(c=>COMBO[c].k.includes(a)&&COMBO[c].k.includes(b)&&a!=b);
/* 현상범: 잡을 때마다 한 단계 세지고 상도 커짐(2 · 2 · 3 · 3 · 4등급), 놓치면 한 단계 내려감 — 욕심낼지 멈출지가 판단.
   체력(몹 하나의 몇 배) · 단계마다 커지는 비율 · 다시 부르기까지 · 순환에서 달아나는 시간 */
export const WANT={hp:9,up:1.7,top:4,cd:20,t:30,sc:1.62,by:{wall:105,duel:16,lane:19},/* 성벽은 등급이 오르는 큰 상이라 드물게 */rest:{wall:34}};

export function make(X){const S=()=>X.S,rich=()=>X.rich(),on=c=>rich()&&!!(S().cb&&S().cb[c]),card=k=>rich()&&!!S().card[k],mine=()=>S().men.filter(s=>s&&!s.o),near=(x,y,r)=>S().mobs.filter(m=>!m.dead&&X.see(m)&&!(m.dig>0)&&Math.hypot(m.x-x,(m.y-y)*1.25)<r),{rnd,lerp}=X;
 const best=k=>mine().filter(s=>s.sk==k&&!(s.fall>0)).sort((a,b)=>b.star-a.star)[0];
 function area(x,y,r,d,s,n=9,o={}){const l=near(x,y,r).slice(0,n);for(const m of l)X.hurt(m,s,d,false,o);return l}
 const ring=(x,y,R,c,w=8,l=.4)=>S().fx.push({k:'ring',t:0,l,x,y:y+3,R,w,c}),boom=(x,y,R,c)=>S().fx.push({k:'boom',t:0,l:.32,x,y:y-12,R,c});
 const arc=(x,y,r,c,a=rnd(-3,3))=>S().fx.push({k:'arc',t:0,l:.34,x,y:y-22,r,a0:-2.3,a1:2.3,w:28,fl:.8,ti:a,f:1,c});
 const used=c=>{const q=S();q.cn[c]=(q.cn[c]||0)+1};
 /* 새로 켜진 합동 기술 */
 function check(){const q=S();q.cb=q.cb||{};q.cn=q.cn||{};const h={};for(const s of mine())if(!(s.fall>0))for(const k of s.hero?kindsOf(s.sk):[s.sk])if(s.star>1&&(!h[k]||h[k].star<s.star))h[k]=s;for(const c of CK){if(q.cb[c]||(q.nc||0)>=CMAX)continue;const[a,b]=COMBO[c].k;if(h[a]&&h[b]){q.cb[c]=1;q.nc=(q.nc||0)+1;X.banner(c);for(const s of[h[a],h[b]]){ring(s.x,s.y,80,COMBO[c].c,10,.6);s.pop=.35}q.fx.push({k:'link',t:0,l:1.1,a:h[a],b:h[b],x:h[a].x,y:h[a].y,c:COMBO[c].c})}}}
 /* 목표 영웅: 덱에 재료 둘이 다 있고 아직 안 부른 것 */
 const goals=()=>X.mode()=='wall'?[]:HK.filter(h=>kindsOf(h).every(k=>S().deck.includes(k))&&!mine().some(s=>s.sk==h));
 function setGoal(h){const q=S(),l=goals();if(h===undefined&&l.includes(q.goal))return;q.goal=l.includes(h)?h:l[Math.random()*l.length|0]||null;if(q.goal)X.need(q.goal)}
 function nextGoal(){const l=goals();if(l.length<2)return false;setGoal(l[(l.indexOf(S().goal)+1)%l.length]);return true}
 /* 재료 병사가 얼마나 자랐나: 0~3 · 전직했으면 4 */
 const grown=k=>{const s=mine().filter(s=>s.sk==k);return s.some(s=>s.job)?4:Math.max(0,...s.map(s=>s.star))};
 const weight=k=>{const h=rich()&&S().goal;if(!h)return 1;const f=kindsOf(h);if(!f.includes(k))return 1;const o=f[0]==k?f[1]:f[0];const q=S().heroes?.35:1;return grown(k)>3?.8:1+(grown(o)>3?2.2:1)*q};
 /* 지금 가장 쓸모 있는 병사: 목표 영웅 재료 → 하나 모자란 합동 기술 → 많이 나온 병사 */
 function useful(){const q=S(),d=q.deck;if(q.goal){const f=kindsOf(q.goal).filter(k=>grown(k)<3).sort((a,b)=>grown(b)-grown(a));if(f.length)return{k:f[0],why:HERO[q.goal].n,h:q.goal}}const c=(q.nc||0)>=CMAX?null:CK.filter(c=>!q.cb[c]&&COMBO[c].k.every(k=>d.includes(k))).map(c=>({c,k:COMBO[c].k.filter(k=>grown(k)<2)})).filter(e=>e.k.length).sort((a,b)=>a.k.length-b.k.length)[0];if(c)return{k:c.k[0],why:COMBO[c.c].n,c:c.c};return{k:d.slice().sort((a,b)=>grown(b)-grown(a))[0]}}
 /* 현상범 */
 function poster(){const q=S(),w=X.prize();if(X.mode()=='wall'){q.wr=w;return}const u=useful();q.wr={k:u.k,star:2+((q.wl||0)>>1)};X.need(u.k)}
 const wantOk=()=>rich()&&S().wave>0&&!!S().wr&&X.open()&&!S().over&&!S().pick&&!(S().wcd>0)&&!(S().wan&&!S().wan.dead);
 function call(){const q=S();if(!wantOk())return false;const l=q.mobs.length;X.spawn(q.wn%2?'boar':'iron',X.lead(),{hp:q.hp*(WANT.by[X.mode()]||WANT.hp)/(q.wn%2?3.1:1.9)*WANT.up**(q.wl||0)});const m=q.mobs[l];m.want=1;m.sc=WANT.sc;m.wt=WANT.t;q.wan=m;q.wn=(q.wn||0)+1;X.play('boss-intro',.55);q.shake=Math.max(q.shake,5);ring(m.x,m.y,150,'#ff5a4a',12,.6);X.toast('현상범!',{road:'놓치면 목숨 2',maze:'놓치면 목숨 2',lane:'놓치면 하트 1',duel:'잡으면 상대 길로 넘어가요',wall:'잡으면 기사가 한 등급 올라요'}[X.mode()]||`${WANT.t}초 안에 잡기`);return true}
 function caught(m){const q=S(),r=q.wr;q.wan=null;q.wcd=WANT.rest[X.mode()]||WANT.cd;q.wk=(q.wk||0)+1;q.wl=Math.min(WANT.top,(q.wl||0)+1);q.slow=Math.max(q.slow,.35);q.shake=9;X.play('jackpot');for(let i=0;i<8;i++)X.coin(m.x+rnd(-20,20),m.y);/* 대전은 한쪽 병사만 보이는 동안 불려서, 선물은 다음 걸음에 */later(0,()=>{const w=X.mode()=='wall',s=w?X.award(r.k):gift(r.k,r.star,m);X.toast('현상범을 잡았다!',s?w?`${KIND[s.sk].n} ${s.star}등급`:`${r.star}등급 ${KIND[r.k].n} 합류`:'골드로 받았어요');poster()})}
 function fled(m){const q=S();q.wan=null;q.wl=Math.max(0,(q.wl||0)-1);q.wcd=WANT.rest[X.mode()]||WANT.cd;poster();if(X.mode()=='ring'){m.dead=true;boom(m.x,m.y,50,['#7a1aff','#d06aff','#fff']);const n=q.mobs.length;for(let i=0;i<8;i++)X.spawn('dog',m.r,{hp:q.hp*.7});q.mobs.slice(n).forEach((o,i)=>{o.d=Math.max(0,m.d-i*16);o.lap=m.lap});X.toast('현상범이 달아났다','졸개 여덟을 풀어 놓았어요',1)}}
 /* 병사 하나를 판에 더함: 빈자리 → 같은 병사와 합치기 → 골드 */
 function gift(k,star,at){const q=S(),f=X.free();let s;const o=q.men.find(o=>o&&!o.o&&o.sk==k&&o.star==star&&star<4&&!o.hero&&!(o.fall>0));if(o){X.fuse({sk:k,star},o,-1,o.pad);s=q.men[o.pad]}else if(f.length){const p=X.spot(k,f,at).i;s=q.men[p]=X.unit(k,star,p);if(star>2)s.wantJob=1;q.fx.push({k:'beam',t:0,l:1,x:s.x,y:s.y,star})}else{q.gold+=30*star;return null}if(at)q.fx.push({k:'link',t:0,l:.7,a:at,b:s,x:at.x,y:at.y,c:'#ffd84a'});X.ui();return s}
 const later=(t,f)=>S().lt.push([t,f]);
 /* 보스: 포효하면 둘레 몹이 3초 동안 빨라짐 */
 function roar(m,dt){m.ch=Math.max(0,(m.ch||0)-dt);if(m.st>0||m.d<90)return;m.rc=(m.rc??3)-dt;if(m.rc>0)return;m.rc=6.5;m.ch=.5;for(let i=0;i<3;i++)S().fx.push({k:'wave',t:-i*.1,l:.6,x:m.x,y:m.y-40,R:250-i*20,c:'#ff6a4a'});S().shake=Math.max(S().shake,7);X.play('boss-intro',.4);for(const o of near(m.x,m.y,260))if(o!==m)o.hz=3}
 return{used,COMBO,CK,CMAX,comboOf,on,check,goals,setGoal,nextGoal,grown,weight,useful,poster,wantOk,call,gift,roar,kindsOf,
  reset(){const q=S();q.cb={};q.cn={};q.lt=[];q.nc=0;q.wn=0;q.wl=0;q.wcd=0;q.goal=null;if(!rich())return;setGoal(X.first()&&goals().includes('dragon')?'dragon':undefined);poster()},
  step(dt){if(!rich())return;const q=S();q.ck=(q.ck||0)-dt;if(q.ck<=0){q.ck=.2;check();setGoal();if(X.mode()=='wall'&&!q.wan)poster()}if(q.wcd>0)q.wcd-=dt;if(q.lt.length){for(const e of q.lt)e[0]-=dt;const g=q.lt.filter(e=>e[0]<=0);q.lt=q.lt.filter(e=>e[0]>0);for(const e of g)e[1]()}const w=q.wan;if(w){if(w.dead)q.wan=null;else if(X.mode()=='ring'&&(w.wt-=dt)<=0)fled(w)}},
  /* 몹이 쓰러질 때 */
  die(m){if(!rich())return;if(m.want)caught(m);if(m.ps>0&&card('pool')&&m.po&&!m.po.o)S().fx.push({k:'fire',t:0,l:3,x:m.x,y:m.y+3,r:42,s:m.po,tick:0,c:['#3aa81a','#b8ff5a']});if(m.om>0&&card('pass')&&m.omo&&!m.omo.o){const o=near(m.x,m.y,170).filter(o=>!(o.om>0)).sort((a,b)=>b.hp-a.hp)[0];if(o){X.omen(o,m.omo);S().fx.push({k:'omen',t:0,l:.35,x:m.x,y:m.y-40,m:o})}}},
  gone(m){if(m.want)fled(m)},
  kill(s,m){if(s.sk=='cb'&&!s.o&&on('ember')&&m&&X.mode()!='wall'){const f=best('fox')||s;later(.08,()=>{boom(m.x,m.y,52,['#ff5a1a','#ffb03a','#fff']);area(m.x,m.y,66,24,f,7)});used('ember')}if(s.sk=='cb'&&!s.o&&card('dash')){s.cd=Math.min(s.cd,0);if(s.at>.36){s.at=-1;s.cd=0}}},
  /* 불덩이가 터짐 */
  ball(f,s,x,y,r){if(!rich()||s.o)return;if(on('mist')){const l=near(x,y,r+12).filter(m=>m.ps>0);if(l.length){let n=0;for(const m of l.slice(0,3)){const p=m.ps;m.ps=Math.max(1,p>>1);boom(m.x,m.y,46,['#2a8a1a','#a8ff4a','#fff']);ring(m.x,m.y,80,'#b8ff5a');area(m.x,m.y,70,8*p,s,7);n++}if(n){used('mist');X.play('explosion-small',.35,.1);S().shake=Math.max(S().shake,3)}}}
   if(card('split')&&!f.sp)for(let i=0;i<3;i++){const a=i*2.1+rnd(0,1),tx=x+Math.cos(a)*78,ty=y+Math.sin(a)*46,m=near(tx,ty,70)[0];S().fx.push({k:'ball',sp:1,t:0,l:.3,x,y:y-14,m:m||{dead:1},s,tx,ty:ty-10})}},
  /* 화살이 꽂힘 · 쏠 때 */
  arrow(f,m,s){if(!rich()||s.o||s.sk!='eagle')return;if(on('blaze')&&!f.x2){S().fx.push({k:'fire',t:0,l:1.7,x:m.x,y:m.y+3,r:36,s,tick:.1});used('blaze')}if(card('pierce')&&!f.x2){const o=near(m.x,m.y,125).filter(o=>o!==m).sort((a,b)=>Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y))[0];if(o)S().fx.push({k:'arrow',x2:1,t:0,l:.12,x:m.x,y:m.y-20,m:o,s,tx:o.x,ty:o.y-20})}},
  shoot(s,k,x,y,l){if(on('aim')&&!s.o&&s.sk=='eagle'&&k.om>0){for(const i of[1,2])S().fx.push({k:'arrow',x2:1,t:-i*.09,l,x,y:y-i*7,m:k,s,tx:k.x,ty:k.y-20});used('aim')}},
  /* 코뿔소가 들이받음 */
  ram(s,x,y,hit){if(!rich()||s.o)return;if(on('bowl')){const l=near(x,y,125).filter(m=>!hit.includes(m)).slice(0,6);if(l.length){for(const m of l){X.hurt(m,s,26,true,{stun:1});ring(m.x,m.y,40,'#ffe2b8',6)}for(const m of hit)if(!m.dead)m.st=Math.max(m.st,m.sk=='boss'?.3:1);used('bowl');X.play('shockwave',.4,.1)}}
   if(on('hunt')){const b=best('lion')||s;later(.16,()=>{arc(x,y,84,['#c88a00','#ffd24a','#fff']);ring(x,y,90,'#ffe27a');area(x,y,74,40,b);X.play('swing',.5,.08)});used('hunt')}},
  /* 사자 · 황소가 내려침 */
  swing(s,x,y,r){if(!rich()||s.o)return;if(s.sk=='lion'){if(card('whirl')&&(s.wh=(s.wh||0)+1)%3==0){arc(s.x,s.y,118,['#ff8a12','#ffc93a','#fff'],0);arc(s.x,s.y,118,['#ff8a12','#ffc93a','#fff'],3.1);ring(s.x,s.y,124,'#ffe27a',10);area(s.x,s.y,122,40,s,10)}if(on('fang')){const b=best('cb')||s;later(.13,()=>{const st=['#2a6bff','#7ad8ff','#fff'];arc(x,y,62,st);arc(x,y,62,st);area(x,y,56,22,b,7);X.play('swing',.4,.08)});used('fang')}}
   if(s.sk=='bull'){if(card('after'))later(.5,()=>{ring(x,y,r*1.2,'#ffb070',9);S().fx.push({k:'crack',t:0,l:.7,x,y:y+3,a:rnd(0,6)});area(x,y,r,24,s,8,{stun:.4});X.play('shockwave',.25,.1)});if(on('quake')){const l=mine().filter(b=>b.sk=='bear'&&!(b.dn>0));for(const b of l){ring(b.x,b.y,104,'#ffb070',10);S().fx.push({k:'crack',t:0,l:.9,x:b.x,y:b.y+3,a:rnd(0,6)});area(b.x,b.y,84,26,s,8,{stun:.6})}if(l.length)used('quake')}}},
  /* 사슴이 치료함 · 토끼가 종을 침 */
  heal(s){if(!rich()||s.o||s.sk!='stag')return;if(on('ray')){const e=best('eagle'),m=e&&near(e.x,e.y,X.rng(e)*1.15).sort((a,b)=>b.hp-a.hp)[0];if(m){for(const i of[0,1])S().fx.push({k:'arrow',x2:1,t:-i*.1,l:.2,x:e.x,y:e.y-34-i*7,m,s:e,tx:m.x,ty:m.y-20});used('ray')}}const l=mine().filter(o=>o!==s&&ROLE[o.sk]=='tank'&&Math.hypot(o.x-s.x,(o.y-s.y)*1.15)<X.rng(s));if(card('ward'))for(const t of l)t.wd=2.2;
   if(on('light')){const b=l.filter(o=>o.sk=='bear'&&!(o.dn>0)&&near(o.x,o.y,96).length);for(const t of b){boom(t.x,t.y,58,['#ffc93a','#fff2a0','#fff']);ring(t.x,t.y,112,'#ffe98a',10);area(t.x,t.y,96,34,s,8,{stun:.5});/* 붙잡은 시간은 몹마다 두 번까지만 되돌림: 끝없이 되돌리면 체력 큰 현상범이 영원히 안 지나가 판이 안 끝남(12-29) */for(const m of S().mobs)if(m.tk===t&&m.sk!='boss'&&!m.want&&(m.lx=(m.lx||0)+1)<3){m.th=0;m.ths&&m.ths.set(t,0)}}if(b.length)used('light')}
   if(on('star')){const m3=S().mobs.filter(m=>!m.dead&&X.see(m)&&m.om>0).slice(0,3);for(const m of m3){S().fx.push({k:'beam',t:0,l:.5,x:m.x,y:m.y,star:5});ring(m.x,m.y,62,'#d8e4ff');X.hurt(m,s,60,true)}if(m3.length)used('star')}},
  bell(s){if(!rich()||s.o)return;if(card('cheer'))for(const h of mine())if(h.hero&&h.uc>0)h.uc=Math.max(.01,h.uc-1.2);const R=X.rng(s),l=mine().filter(o=>Math.hypot(o.x-s.x,(o.y-s.y)*1.15)<R);
   /* 합동 기술은 자리에 상관없이 닿음: 병사가 서는 자리가 운이라 */if(on('echo')){const t=mine().filter(o=>o.sk=='turtle'&&!(o.dn>0)&&near(o.x,o.y,92).length);for(const o of t){for(let i=0;i<2;i++)S().fx.push({k:'wave',t:-i*.1,l:.5,x:o.x,y:o.y-20,R:104,c:'#7af0e8'});area(o.x,o.y,92,20,o,8,{stun:.9})}if(t.length)used('echo')}
   if(on('gale')){const t=mine().filter(o=>o.sk=='cb'&&near(o.x,o.y,128).length);for(const o of t){arc(o.x,o.y,120,['#0a9a9a','#7af0e8','#fff'],0);arc(o.x,o.y,120,['#0a9a9a','#7af0e8','#fff'],3.1);area(o.x,o.y,128,26,o,8)}if(t.length)used('gale')}},
  /* 탱이 물림 · 곰이 철퇴를 휘두름 */
  bite(m,t){if(on('barb')&&!t.o&&t.sk=='turtle'){const b=best('cobra');if(b){X.poison(m,b);used('barb')}}},
  mace(s,x,y){if(s.sk=='bear'&&!s.o&&on('pack')&&(s.pk=(s.pk||0)+1)%3==0){const b=best('lion')||s;later(.12,()=>{arc(x,y,88,['#ff8a12','#ffc93a','#fff']);ring(x,y,92,'#ffe27a');area(x,y,80,36,b,8);X.play('swing',.5,.08)});used('pack')}if(s.sk=='bear'&&!s.o&&card('slam')&&(s.mc=(s.mc||0)+1)%4==0){ring(x,y,86,'#bcd8ff',10);X.play('shockwave',.35,.1);for(const m of near(x,y,74))if(m.sk!='boss')m.sv=Math.max(m.sv||0,64)}}}}
