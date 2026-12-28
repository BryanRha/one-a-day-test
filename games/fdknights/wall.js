// 성벽 모드: 떼가 넓은 땅으로 몰려옴 · 성벽 위 다섯이 저절로 쏨 · 잡으면 능력 고르기 · 필살기는 직접 누름 — 좌표는 폰 390 폭 시안 px
import * as MP from './map.js?v=87d5f073c3';
import {X,Y,U} from './ring.js?v=87d5f073c3';
import {castle} from './maze.js?v=87d5f073c3';
import {clamp,rnd,lerp,crescent} from './art.js?v=87d5f073c3';
export const VIEW={top:90,h:596},GATE=[95,195,295],TOP=150,END=560,BASE=655;
/* hp = 성벽 체력 · need = 다음 능력까지 필요한 경험치(처음 · 한 번마다 더) · cap = 한 화면에 나오는 몹의 끝 */
const NOLAST=new URLSearchParams(location.search).has('nolast');
export const WALL={life:1,waves:12,len:24,gold:0,wage:0,rng:1,v:1.02,loot:0,bossHp:1.15,pick:[],hp:10000,need:[20,13],cap:130,see:260,rush:20,pack:5,cool:.86};
export const BITE={dog:95,fast:75,iron:150,boar:190,crow:60,boss:620,grow:1.09},XP={dog:1,fast:1,iron:2,boar:3,crow:2,boss:16};
/* 성벽에서만 쓰는 기사별 세기 */
export const DM={cb:.8,lion:.9,fox:1.7,stag:1.7,bear:1.15,phoenix:1.15};
export const THEMES=['lava','snow','desert','meadow'],HP=[24,+(new URLSearchParams(location.search).get('hg')||1.39),.006];
export const pads=()=>[[195,574],[88,594],[302,594],[34,594],[356,594]].map(([x,y],i)=>({i,o:0,x:X(x),y:Y(y)}));
/* 필살기 단추는 성벽 위에 선 순서대로 */
export const ORDER=[3,1,0,2,4];
export const paths=()=>GATE.map(x=>MP.buildPath([[X(x),Y(TOP)],[X(x),Y(END)]]));
export const side=r=>X(rnd(30,360))-X(GATE[r]);
const PT=['d','df','ddf','diB','bdf','fid','cdd','bfdB','icd','fbdd','cibd','dfibcB'],K={b:'boar',c:'crow',d:'dog',f:'fast',i:'iron',B:'boss'};
export function wave(w,lv=1){const s=w<=12?PT[w-1]:w%4==0?'ibcBB':['bfdd','iidf','fbcd'][w%3],q=s.replace(/B/g,''),b=w==12?2:s.length-q.length,n=Math.min(210,Math.round(44+w*13)),l=[];
 for(let i=0;i<n;i++)l.push(K[q[Math.floor(i/n*q.length*4)%q.length]]);for(let i=0;i<b;i++)l.splice(Math.floor(n*(.15+.4*i)),0,'boss');
 return{list:l,kinds:[...new Set(l)],hp:HP[0]*(HP[1]*(1+HP[2]*Math.min(8,lv-1)))**(w-1)}}
export function draw(g,im,J,t,[x0,y0,x1,y1],S){const p=g.createPattern(im[t+'_g'],'repeat');p.setTransform(new DOMMatrix().scale(.62*1.2));g.fillStyle=p;g.fillRect(x0,y0,x1-x0,y1-y0);
 const R=MP.rng((S||3)*23),o=[],put=(f,x,y,w,i)=>g.drawImage(i,f[0],f[1],f[2],f[3],x-w/2,y-w*f[3]/f[2],w,w*f[3]/f[2]);
 for(let i=0;i<900;i++){const x=x0+R()*(x1-x0),y=y0+R()*(y1-y0),k=[0,1,2,4][Math.floor(R()*4)],w=78*(.8+R()*.35),ed=x<X(12)||x>X(378);if(!(y<Y(98)||ed&&y<Y(500)))continue;if(ed&&y>Y(98)&&(R()<.4||x+w/2>X(30)&&x-w/2<X(360)))continue;if(o.some(p=>Math.hypot(p[0]-x,(p[1]-y)*1.1)<(p[2]+w)*.44))continue;o.push([x,y,w,k])}
 for(const[x,y,w,k]of o.sort((a,b)=>a[1]-b[1])){g.fillStyle='#0a061440';g.beginPath();g.ellipse(x,y-3,w*.42,w*.14,0,0,7);g.fill();put(J[t+'_p'][k],x,y,w,im[t+'_p'])}
 const f=J.common[0];for(const q of GATE){const x=X(q),y=Y(TOP+4);g.fillStyle='#0a061450';g.beginPath();g.ellipse(x,y-6,50,14,0,0,7);g.fill();put(f,x,y,99,im.common)}
 castle(g,im,J,x0,x1,BASE,1.374);const q=g.createLinearGradient(0,Y(BASE),0,Y(BASE)+40);q.addColorStop(0,'#0a0614a0');q.addColorStop(1,'#0a061430');g.fillStyle=q;g.fillRect(x0,Y(BASE),x1-x0,y1-Y(BASE))}

/* 필살기: 이름 · 다시 쓰기까지 */
export const SK={cb:['칼바람',13],lion:['황금 파도',15],bull:['지진',16],eagle:['화살비',12],fox:['불비',14],stag:['수리',18],bear:['방패벽',18],turtle:['얼음 땅',16],rabbit:['종소리',16],kirin:['심판',20],dragon:['불길',18],phoenix:['불사조',22],tortoise:['현무벽',20],rhino:['돌진',17],cobra:['독안개',15]};
/* 기사마다 성벽에서 하는 일 */
export const SAY={cb:'칼바람을 날려 줄지어 벱니다',lion:'크고 넓은 금빛 파도를 날립니다',bull:'땅을 쳐서 떼를 기절시킵니다',eagle:'성벽에 가장 가까운 몹을 빠르게 쏩니다',fox:'몹이 몰린 곳에 불덩이를 던집니다',stag:'번개를 내리고 성벽을 고칩니다',bear:'방패를 던져 떼를 밀어냅니다',turtle:'서리 등껍질을 굴려 느리게 합니다',rabbit:'종소리로 모두를 빠르게 합니다',kirin:'벼락 칼날이 옆으로 튑니다',dragon:'불창이 끝까지 꿰뚫습니다',phoenix:'불덩이를 던지고 성벽을 고칩니다',tortoise:'보랏빛 물결로 떼를 밀어냅니다',rhino:'뿔로 들이받는 바람을 날려 떼를 밀쳐 냅니다',cobra:'독화살을 쏘아 독을 쌓습니다'};
/* 성벽에서는 말이 다른 전직 */
export const WJ={storm:'칼바람이 커지고 훨씬 많이 벱니다',sun:'파도가 지나간 자리가 불탑니다',king:'가까운 기사들의 피해가 25% 늘어납니다',fort:'성벽 최대 체력이 30% 늘어납니다',thorn:'성벽을 때리는 몹이 크게 다칩니다',life:'성벽을 두 배로 고칩니다',judge:'번개가 세 곳에 내립니다',frost:'맞은 몹이 잠깐 얼어붙습니다',rock:'방패 대신 큰 바위를 굴립니다',march:'종소리를 들은 기사의 피해도 30% 오릅니다',clock:'종을 칠 때마다 모든 몹이 느려집니다',steel:'훨씬 넓게 들이받고 더 많이 밀칩니다',lava:'들이받은 자리가 불탑니다'};
export const WC={atk:{n:'전군 함성',d:'모든 기사 피해 +20%',i:'sword'},haste:{n:'빠른 손',d:'모든 기사 공격 속도 +18%',i:'star'},cool:{n:'빠른 준비',d:'필살기를 14% 더 자주 써요',i:'luck',max:3},fix:{n:'성벽 보강',d:'성벽 최대 체력 +25%, 바로 40% 고침',i:'heart'},multi:{n:'한 발 더',d:'기사마다 한 번에 하나 더 날려요',i:'range',max:2},boom:{n:'연쇄 폭발',d:'쓰러진 몹이 터져 주변도 다쳐요',i:'boom',max:1},weak:{n:'약점 노리기',d:'기절한 몹에게 피해 +70%',i:'shine',max:1},boss:{n:'대장 사냥',d:'보스에게 피해 +60%',i:'skull',max:1}};
/* 성벽에서는 말이 다른 몹 안내 */
export const TIP={boar:'점점 빨라져 성벽을 세게 들이받아요',crow:'기사를 멈춰요. 사슴 사제가 풀어 줘요'};
/* 때리는 때 · 끝나는 때 · 쉬는 때 */
const T={cb:[.17,.70,.45],lion:[.40,.92,.8],bull:[.52,1.14,1],eagle:[.40,.86,.2],fox:[.42,.94,.7],stag:[.52,1.12,1.1],rabbit:[.46,1.06,1.5],bear:[.32,.70,.9],turtle:[.27,.60,.9],dragon:[.36,.80,.6],kirin:[.40,.88,.55],phoenix:[.52,1.12,.8],tortoise:[.40,.86,.9],rhino:[.38,.84,1],cobra:[.42,.92,.2]};
/* 날아가는 것: 빠르기 · 크기 · 꿰뚫는 수 · 피해 · 색 */
const SH={cb:{v:720,r:44,n:5,d:26,c:['#ff2a1a','#ff7a35','#fffbe8']},lion:{v:520,r:74,n:9,d:34,c:['#ff8a12','#ffc93a','#fffbe0']},bear:{v:430,r:40,n:4,d:30,push:60,q:'disc',c:['#4a7ad8','#bcd8ff']},turtle:{v:400,r:38,n:6,d:22,slow:2.6,q:'disc',c:['#3aa8d8','#d8fbff']},dragon:{v:900,r:46,n:14,d:50,c:['#ff2a12','#ff9a2a','#fff3c0']},rhino:{v:600,r:56,n:7,d:30,push:74,c:['#ff6a1a','#ffc890','#fff6e8']},kirin:{v:760,r:52,n:6,d:44,zap:1,c:['#1a7aff','#7ae0ff','#fff']},tortoise:{v:420,r:84,n:12,d:30,push:44,c:['#6a2ad8','#c08aff','#fff']}};

/* 규칙 묶음: game.js 의 함수들을 받아 씀 */
export function make(G){const S=()=>G.S,live=()=>S().mobs.filter(m=>!m.dead&&m.d>90),seen=()=>S().mobs.filter(m=>!m.dead&&m.d>WALL.see),fx=(...f)=>S().fx.push(...f);
 const later=(t,f)=>S().later.push({t,f});
 const need=l=>Math.round(WALL.need[0]+WALL.need[1]*(l-1));
 function init(h){const s=S();s.wm=s.wh=WALL.hp;s.xp=0;s.wlv=1;s.inv=0;s.shots=[];s.later=[];s.shown=1;s.add=1;put('eagle',1);if(h)hero(h)}
 function hero(h){const s=G.unit(h,1,0);s.hero=1;s.sc=1.36;s.uc=5;s.fy=-1;S().men[0]=s;G.need(h);fx({k:'beam',t:0,l:1.2,x:s.x,y:s.y,star:5});G.play('jackpot');return s}
 function put(k,i){const s=G.unit(k,1,i);s.uc=4;s.fy=-1;S().men[i]=s;fx({k:'beam',t:0,l:.7,x:s.x,y:s.y,star:2});G.play('summon',.7);return s}
 const blast=(x,y,r,s,d,o={},n=14)=>{let c=0;for(const m of S().mobs)if(!m.dead&&Math.hypot(m.x-x,(m.y-y)*1.2)<r&&c++<n)G.hurt(m,s,d,!!o.big,o)};
 const push=(m,v)=>{if(m.sk=='boss')v*=.25;m.d=Math.max(20,m.d-v);if(m.sk=='boar')m.rush*=.4};
 const mend=v=>{const s=S(),q=Math.min(v,s.wm-s.wh);if(q<=0)return;s.wh+=q;s.heal+=q;if(q>WALL.hp*.01)s.nums.push({t:0,x:X(195)+rnd(-90,90),y:Y(640),v:'+'+Math.round(q),heal:1,big:q>1500})};
 /* 고를 대상: 성벽에 가까울수록 · 제 앞에 있을수록 */
 function near(s,l){let b=null,v=-1e9;for(const m of l){const q=m.d-Math.abs(m.x-s.x)*.5+(m.sk=='fast'&&s.sk=='eagle'?90:0)+(m.sk=='boss'&&s.sk=='cb'?160:0);if(q>v){v=q;b=m}}return b}
 function crowd(l,r=64){let b=null,v=-1;for(let i=0;i<Math.min(14,l.length);i++){const m=l[Math.random()*l.length|0];let n=m.d/900;for(const o of l)if(Math.abs(o.x-m.x)<r&&Math.abs(o.y-m.y)<r)n++;if(n>v){v=n;b=m}}return b}
 function shot(s,k,a,o={}){const q=SH[k],st=1+.05*(s.star-1);S().shots.push({k,x:s.x,y:s.y-30,vx:Math.cos(a)*q.v,vy:Math.sin(a)*q.v,a,r:q.r*st*(o.big||1),n:Math.round((q.n+(s.star-1)*2)*(o.big||1)*(o.n||1)),d:q.d*(o.d||1),s,q,hit:new Set(),t:0})}
 function fire(s,k){const m=S().card.multi||0,a=Math.atan2(k.y-(s.y-30),k.x-s.x),sk=s.sk;
  if(SH[sk]){const o=s.job=='storm'?{big:1.6}:s.job=='steel'?{big:1.5,n:1.3}:s.job=='rock'?{big:1.7,d:1.4}:{};for(let i=0;i<=m;i++)shot(s,sk,a+(i-m/2)*.24,o);if(sk=='cb')later(.14,()=>shot(s,sk,a+.05,o));G.play('swing',.35,.07);return}
  const l=seen();if(sk=='eagle'||sk=='cobra'){const hit=[k];for(let i=0;i<m+(s.star>2?1:0);i++){const o=near(s,l.filter(x=>!hit.includes(x)));if(o)hit.push(o)}for(const o of hit)fx({k:'arrow',t:0,l:clamp(Math.hypot(o.x-s.x,o.y-s.y)/1100,.08,.42),x:s.x+s.face*14,y:s.y-40,m:o,s,tx:o.x,ty:o.y-20});G.play('swing',.3,.06);return}
  if(sk=='fox'||sk=='phoenix'){for(let i=0;i<=m;i++){const o=i?crowd(l):k;if(o)fx({k:'ball',t:0,l:clamp(Math.hypot(o.x-s.x,o.y-s.y)/700,.2,.6),x:s.x,y:s.y-46,m:o,s,tx:o.x,ty:o.y-10})}if(sk=='phoenix')mend(WALL.hp*.004*G.mul(s));G.play('swing',.35,.08);return}
  if(sk=='bull'){for(let i=0;i<=m;i++){const o=i?crowd(l):k;if(!o)continue;const r=78*(s.job=='quake'?1.5:1);fx({k:'crack',t:0,l:.9,x:o.x,y:o.y+3,a:rnd(0,6)},{k:'ring',t:0,l:.42,x:o.x,y:o.y+3,R:r*1.15,w:9},{k:'boom',t:0,l:.32,x:o.x,y:o.y-4,c:['#ff5a1a','#ffc23a','#fff6cf']});blast(o.x,o.y,r,s,34,{big:1,stun:s.job=='quake'?1.2:.8})}G.play('shockwave',.35,.12);return}
  if(sk=='stag'){for(let i=0;i<=m+(s.job=='judge'?2:0);i++){const o=i?crowd(l):k;if(!o)continue;fx({k:'zap',t:0,l:.3,x:o.x+rnd(-30,30),y:o.y-240,tx:o.x,ty:o.y-6,sd:rnd(0,9),w:2},{k:'ring',t:0,l:.35,x:o.x,y:o.y+3,R:60,w:7});blast(o.x,o.y,50,s,46,{big:1})}mend(WALL.hp*.0045*G.mul(s)**.7*(s.job=='life'?2:1));for(const o of S().men)if(o)o.cs=0;G.play('summon',.25,.2);return}
  if(sk=='rabbit'){for(const o of S().men)if(o&&o!==s){o.hs=4.5;o.hsv=Math.max(o.hs>0?o.hsv||0:0,.22+.09*(s.star-1));if(s.job=='march')o.mr=4.5;o.cs=0}for(let i=0;i<3;i++)fx({k:'wave',t:-i*.09,l:.6,x:s.x,y:s.y-30,R:300-i*40,c:'#7af0e8'});for(const o of l)if(Math.hypot(o.x-s.x,o.y-s.y)<330){G.hurt(o,s,16,false);if(s.job=='clock')o.sl=3}else if(s.job=='clock')o.sl=3;G.play('coin',.5,.1)}}
 /* 기사 한 걸음 */
 function act(s,dt){const q=T[s.sk],v=G.spd(s)*(1+.18*(S().card.haste||0));s.cd-=dt*v;if(s.at<0){if(s.cd>0||s.tn<1)return;const l=seen();if(!l.length)return;const vl=s.sk=='cobra'?l.filter(m=>(m.ps||0)<4):l,k=['fox','bull','stag','phoenix'].includes(s.sk)?crowd(l):near(s,vl.length?vl:l);G.look(s,k);if(s.tn<1){s.cd=.01;return}s.at=0;s.k=k;s.h1=0;G.mark(s,k);const d=Math.hypot(k.x-s.x,k.y-s.y)||1;s.ux=(k.x-s.x)/d*.22;s.uy=(k.y-s.y)/d*.22;return}
  s.at+=dt*v;if(!s.h1&&s.at>q[0]){s.h1=1;let k=s.k;if(k.dead)k=near(s,seen());if(k)fire(s,k)}if(s.at>q[1]){s.at=-1;s.cd=q[2];s.i=0}}
 const cool=s=>SK[s.sk][1]*WALL.cool**(S().card.cool||0),ok=s=>s&&!(s.uc>0)&&!S().over&&!S().pick&&live().length>0;
 function skill(i){const s=S().men[i],st=S();if(!s)return false;if(!ok(s)){G.play('deny');return false}const l=live(),k=s.sk;s.uc=cool(s);G.save.wsk=1;st.ult++;st.shake=Math.max(st.shake,7);G.play('boss-intro',s.hero?.8:.35);G.play('level-up',.6);fx({k:'ring',t:0,l:.6,x:s.x,y:s.y,R:130,w:12,c:G.col(k)},{k:'beam',t:0,l:.7,x:s.x,y:s.y,star:s.hero?5:3});
  if(s.hero){st.slow=Math.max(st.slow,.6);st.cut={h:k,t:0,l:1.05,a:G.name(k),b:SK[k][0]};fx({k:'ghost',t:0,l:.9,x:s.x,y:s.y,h:k,f:s.face})}else st.nums.push({t:-.35,x:s.x,y:s.y-84,v:SK[k][0]+'!',big:true});
  if(k=='kirin'){st.dark=1.6;l.sort((a,b)=>b.d-a.d).slice(0,46).forEach((m,i)=>fx({k:'smite',t:-.25-Math.min(i,24)*.035,l:.42,m,s,x:m.x,y:m.y,sd:rnd(0,9)}))}
  if(k=='dragon'){st.dark=1.1;const c=crowd(l,110),y=Math.min(c.y,Y(530)),p=[];for(let j=0;j<3;j++)for(let i=0;i<=22;i++)p.push([X(28+(j%2?22-i:i)*15.2),y-60+j*58]);fx({k:'blaze',t:-.12,l:4.2,s,p,hit:new Set(),tick:0,on:0,x:s.x,y:s.y})}
  if(k=='phoenix'){mend(st.wm*.3);for(const o of st.men)if(o){o.bl=9;o.blv=.6;o.hs=9;o.hsv=Math.max(o.hsv||0,.4);fx({k:'beam',t:-rnd(0,.25),l:.8,x:o.x,y:o.y,star:3})}for(let i=0;i<6;i++)later(.1+i*.12,()=>{const m=crowd(live());if(m){fx({k:'fire',t:0,l:4,x:m.x,y:m.y,r:70,s,tick:0},{k:'boom',t:0,l:.4,x:m.x,y:m.y-20,R:60,c:['#ff5a1a','#ffc23a','#fff6cf']});blast(m.x,m.y,76,s,40,{big:1})}})}
  if(k=='tortoise'||k=='bear'){st.inv=k=='bear'?5:7;for(const m of l){push(m,k=='bear'?90:150);m.st=Math.max(m.st,m.sk=='boss'?.3:.9);if(m.d>200)G.hurt(m,s,30,true)}fx({k:'ring',t:0,l:.7,x:X(195),y:Y(590),R:420,w:22,c:k=='bear'?'#8ac0ff':'#c08aff'});G.play('shockwave',.9)}
  if(k=='cb')for(let i=0;i<9;i++)later(i*.045,()=>shot(s,'cb',-Math.PI/2+(i-4)*.2+(i%2?.05:0),{big:1.5,n:3,d:1.7}));
  if(k=='lion')for(let j=0;j<2;j++)later(j*.28,()=>{for(let i=0;i<5;i++)st.shots.push({k:'lion',x:X(39+i*78),y:Y(575),vx:0,vy:-520,a:-Math.PI/2,r:88,n:60,d:62,s,q:SH.lion,hit:new Set(),t:0});G.play('swing',.6)});
  if(k=='bull'){for(const m of l)G.hurt(m,s,42,true,{stun:2.4});for(let i=0;i<9;i++)fx({k:'crack',t:-i*.03,l:1.2,x:X(rnd(40,350)),y:Y(rnd(200,540)),a:rnd(0,6)});fx({k:'ring',t:0,l:.8,x:X(195),y:Y(560),R:640,w:24});st.shake=14;G.play('shockwave',1)}
  if(k=='eagle')for(let i=0;i<30;i++)later(.1+i*.05,()=>{const q=live(),m=i%3?q[Math.random()*q.length|0]:crowd(q);if(m)fx({k:'arrow',t:0,l:.24,x:m.x-120,y:m.y-420,m,s,tx:m.x,ty:m.y-20,rain:1})});
  if(k=='fox')for(let i=0;i<11;i++)later(.1+i*.11,()=>{const m=crowd(live());if(m){const x=m.x+rnd(-30,30),y=m.y+rnd(-20,20);fx({k:'ball',t:0,l:.34,x:x+110,y:y-430,m:{dead:1},s,tx:x,ty:y,rain:1});later(.34,()=>{fx({k:'fire',t:0,l:2.6,x,y,r:52,s,tick:0});blast(x,y,60,s,22)})}});
  if(k=='stag'){mend(st.wm*.24);for(const o of st.men)if(o){o.bl=7;o.blv=Math.max(o.blv||0,.4);o.cs=0;fx({k:'mend',t:-rnd(0,.2),l:.5,x:s.x,y:s.y-60,m:o})}}
  if(k=='turtle'){for(const m of l){m.sl=6;m.st=Math.max(m.st,m.sk=='boss'?.5:1.5);m.ice=m.st;G.hurt(m,s,26,false)}fx({k:'ring',t:0,l:.8,x:X(195),y:Y(560),R:640,w:26,c:'#bff2ff'});G.play('shockwave',.7)}
  if(k=='rhino'){for(const m of l){push(m,130);m.st=Math.max(m.st,m.sk=='boss'?.3:.8);G.hurt(m,s,34,true)}for(let i=0;i<5;i++)later(i*.05,()=>shot(s,'rhino',-Math.PI/2+(i-2)*.3,{big:1.4,n:2}));fx({k:'ring',t:0,l:.7,x:X(195),y:Y(590),R:460,w:24,c:'#ffb070'});st.shake=13;G.play('shockwave',1)}
  if(k=='cobra'){for(const m of l)G.poison(m,s,4);for(let i=0;i<4;i++)fx({k:'wave',t:-i*.11,l:.9,x:X(195),y:Y(430),R:560-i*70,c:'#9aff5a'});G.play('summon',.6)}
  if(k=='rabbit'){for(const o of st.men)if(o){o.hs=7;o.hsv=Math.max(o.hsv||0,.7);if(o!==s&&o.uc>0)o.uc=Math.max(.05,o.uc-4)}for(let i=0;i<5;i++)fx({k:'wave',t:-i*.1,l:.7,x:s.x,y:s.y-30,R:520-i*60,c:'#7af0e8'});G.play('round-start',.6)}
  G.ui();return true}
 function step(dt){const s=S();s.inv=Math.max(0,s.inv-dt);s.gh=Math.max(0,(s.gh||0)-dt);if(!G.save.wsk&&s.wave>0&&!s.told&&s.men.some(ok)&&s.mobs.length>6){s.told=1;G.toast('필살기가 찼어요','아래 빛나는 단추를 눌러 쓸어버려요')}for(const o of s.later)if((o.t-=dt)<=0){o.done=1;o.f()}s.later=s.later.filter(o=>!o.done);
  for(const b of s.shots){b.t+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y<Y(150)||b.x<X(-30)||b.x>X(420)||b.n<=0){b.dead=1;continue}for(const m of s.mobs){if(m.dead||b.hit.has(m)||m.d<90)continue;const dx=m.x-b.x,dy=m.y-18-b.y;if(dx*dx+dy*dy>b.r*b.r)continue;b.hit.add(m);b.n--;G.hurt(m,b.s,b.d,b.r>60);if(b.q.push)push(m,b.q.push);if(b.q.slow){m.sl=b.q.slow;if(b.s.job=='frost'&&m.sk!='boss'){m.st=Math.max(m.st,.8);m.ice=m.st}}if((b.s.job=='sun'||b.s.job=='lava')&&!b.lit){b.lit=1;fx({k:'fire',t:0,l:3,x:m.x,y:m.y+3,r:52,s:b.s,tick:0})}if(b.q.zap&&b.hit.size<3){let o=null,d=170;for(const e of s.mobs)if(!e.dead&&!b.hit.has(e)){const q=Math.hypot(e.x-m.x,e.y-m.y);if(q<d){d=q;o=e}}if(o){fx({k:'zap',t:0,l:.24,x:m.x,y:m.y-20,tx:o.x,ty:o.y-20,sd:rnd(0,9)});G.hurt(o,b.s,b.d*.7,false)}}if(b.n<=0)break}}s.shots=s.shots.filter(b=>!b.dead)}
 /* 마지막 힘: 한 판에 한 번, 성벽이 35% 아래로 내려가면 몹을 밀어내고 필살기를 모두 채움 */
 function rally(){const s=S();s.last=1;s.wh=Math.max(s.wh,s.wm*.35);s.inv=Math.max(s.inv,3);for(const o of s.men)if(o)o.uc=0;for(const m of live()){push(m,m.sk=='boss'?520:190);m.st=Math.max(m.st,m.sk=='boss'?.6:1.2)}s.shake=14;fx({k:'ring',t:0,l:.9,x:X(195),y:Y(600),R:620,w:30,c:'#ffd36a'},{k:'ring',t:0,l:.6,x:X(195),y:Y(600),R:400,w:18,c:'#fff3c0'});G.play('boss-intro');G.play('jackpot',.7);G.toast('마지막 힘!','필살기가 모두 찼어요')}
 /* 성벽을 때림 */
 function gnaw(m,dt){const s=S();if(m.st>0)return;m.lg=Math.max(0,(m.lg||0)-dt);m.bt=(m.bt??.2)-dt;if(m.bt>0)return;let v=BITE[m.sk]*BITE.grow**(s.wave-1);if(m.sk=='boar'&&!m.hitw){m.hitw=1;v*=1+m.rush;s.shake=Math.max(s.shake,4)}m.bt=m.sk=='boss'?1.6:1.1;m.lg=.25;fx({k:'star',t:0,l:.16,x:m.x,y:m.y+10,s:m.sk=='boss'?24:11,r:rnd(0,3)});G.play('land',m.sk=='boss'?.5:.16,.12);
  if(s.inv>0){fx({k:'ring',t:0,l:.25,x:m.x,y:m.y+16,R:30,w:4,c:'#bcd8ff'});return}const t=s.men.find(o=>o&&o.job=='thorn');if(t)G.hurt(m,t,22,false);s.wh=Math.max(0,s.wh-v);s.lost=(s.lost||0)+v;s.gh=.15;if(m.sk=='boss')s.shake=Math.max(s.shake,6);if(!s.last&&!NOLAST&&s.wh<s.wm*.35){rally();return}if(s.wh<=0){s.shake=16;return true}}
 /* 능력 고르기 */
 function gain(k){const s=S();s.xp+=XP[k]||1}
 const ready=()=>{const s=S();return s.xp>=need(s.wlv)};
 function deal(){const s=S(),men=s.men.filter(Boolean),free=s.men.length-men.length,kn=s.deck.filter(k=>!men.some(m=>m.sk==k)).map(k=>'n:'+k),up=men.filter(m=>m.star<5).map(m=>'u:'+m.sk),gl=Object.keys(WC).filter(k=>!(WC[k].max&&(s.card[k]||0)>=WC[k].max)&&!(k=='weak'&&!men.some(m=>['bull','bear','turtle','tortoise'].includes(m.sk)))&&!(k=='fix'&&s.wlv<4)),take=l=>l.splice(Math.random()*l.length|0,1)[0],r=[];
  if(free){r.push(take(kn));if(men.length<3||Math.random()<.5)r.push(take(kn))}if(up.length)r.push(take(up));while(r.filter(Boolean).length<3){const l=up.length&&Math.random()<.6?up:gl.length?gl:up;if(!l.length)break;r.push(take(l))}return[...new Set(r.filter(Boolean))].slice(0,3)}
 function info(j){const[a,k]=j.split(':');if(a=='h')return{n:G.name(k),d:`${SAY[k]}. 필살기 '${SK[k][0]}'`,k,tag:'함께할 영웅'};if(a=='n')return{n:G.name(k),d:`${SAY[k]}. 필살기 '${SK[k][0]}'`,k,tag:'새 기사'};if(a=='u'){const m=S().men.find(o=>o&&o.sk==k);return{n:G.name(k),d:m.star==2&&!m.hero?'피해 2배, 그리고 전직':'피해가 2배로 세져요',k,job:m.job,tag:`${m.star} → ${m.star+1}등급`}}return{...WC[j],tag:s1(j)}}
 const s1=j=>{const c=S().card[j]||0;return WC[j].max==1?'':c?`${c+1}번째`:''};
 function choose(j){const s=S(),[a,k]=j.split(':');if(a=='h'){hero(k);return}if(a=='n'){put(k,s.men.findIndex((m,i)=>i&&!m));return}if(a=='u'){const m=s.men.find(o=>o&&o.sk==k);m.star++;m.sc=(m.hero?1.36:1)+.05*(m.star-1);m.pop=.35;s.mrg++;fx({k:'beam',t:0,l:.8,x:m.x,y:m.y,star:m.star},{k:'ring',t:0,l:.5,x:m.x,y:m.y,R:90,w:9});G.play('merge');if(m.star==3&&!m.hero)m.wantJob=1;return}s.card[j]=(s.card[j]||0)+1;if(j=='fix'){s.wm*=1.25;mend(s.wm*.4)}}
 function job(s){if(s.job=='fort'){const S0=S();S0.wm*=1.3;mend(S0.wm*.3)}}
 /* 그리기 */
 function top(g,text,INK){const s=S();for(const b of s.shots){if(b.q.q=='disc'){const rk=b.s.job=='rock',tt=b.k=='turtle',r=b.r*.66,poly=(n,q,c,o=0)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<n;i++){const u=i/n*6.2832+o;g.lineTo(Math.cos(u)*q,Math.sin(u)*q)}g.closePath();g.fill()};g.save();for(let i=3;i--;){g.globalAlpha=.16*(3-i);g.fillStyle=tt?'#8fe4ff':rk?'#d8c8a0':'#bcd8ff';g.beginPath();g.arc(b.x-b.vx*.022*(i+1),b.y-b.vy*.022*(i+1),r*(1-i*.14),0,7);g.fill()}g.globalAlpha=1;g.translate(b.x,b.y);g.rotate(b.t*(tt?7:10));if(rk){poly(8,r+4,INK);poly(8,r,'#7a7f8a');poly(6,r*.72,'#a9aeb6',.4);poly(5,r*.36,'#cdd2d8',.9)}else if(tt){poly(6,r+4,INK);poly(6,r,'#2f8a5a');for(let i=0;i<6;i++){const u=i*1.0472+.5236;g.save();g.translate(Math.cos(u)*r*.58,Math.sin(u)*r*.58);poly(6,r*.25,'#8fe8b0',u);g.restore()}poly(6,r*.36,'#d8fff0');g.strokeStyle='#bff2ff';g.lineWidth=2.5;g.beginPath();g.arc(0,0,r+6,0,4.4);g.stroke()}else{g.fillStyle=INK;g.beginPath();g.arc(0,0,r+4,0,7);g.fill();for(const[q,c]of[[1,'#8c98ac'],[.8,'#3a5f9e'],[.42,INK],[.34,'#ffd36a']]){g.fillStyle=c;g.beginPath();g.arc(0,0,r*q,0,7);g.fill()}g.fillStyle='#e8eef8';for(let i=0;i<6;i++){const u=i*1.0472;g.beginPath();g.arc(Math.cos(u)*r*.9,Math.sin(u)*r*.9,2.6,0,7);g.fill()}g.strokeStyle='#ffffff90';g.lineWidth=3;g.beginPath();g.arc(0,0,r*.62,3.6,5);g.stroke()}g.restore();continue}
   g.save();g.globalCompositeOperation='lighter';g.translate(b.x,b.y);g.rotate(b.a+Math.PI/2);const r=b.r,al=Math.min(1,b.t*12);for(const[k,c,o]of[[1,b.q.c[0],.5],[.72,b.q.c[1],.75],[.4,b.q.c[2],1]]){g.globalAlpha=al*o;g.fillStyle=c;g.beginPath();g.moveTo(-r,r*.34);g.quadraticCurveTo(0,-r*.95*k-r*.1,r,r*.34);g.quadraticCurveTo(0,-r*.95*k+r*(.25+.5*k),-r,r*.34);g.fill()}g.restore()}
  g.globalAlpha=1;if(s.inv>0){const a=Math.min(1,s.inv*2);g.save();g.globalCompositeOperation='lighter';for(let i=-9;i<=9;i++)for(let j=0;j<2;j++){const x=X(195)+i*42+(j?21:0),y=Y(566)+j*36,q=.6+.4*Math.sin(s.t*6+i+j*2);g.globalAlpha=a*.5*q;g.strokeStyle='#8ac8ff';g.fillStyle='#2a6ad860';g.lineWidth=3;g.beginPath();for(let k=0;k<6;k++){const u=k*1.0472+.5236;g.lineTo(x+Math.cos(u)*23,y+Math.sin(u)*23)}g.closePath();g.fill();g.stroke()}g.restore()}
  const p=clamp(s.wh/s.wm),x=X(70),y=Y(662),w=250*U,h=18*U;s.shown+=(p-s.shown)*.12;g.save();if(s.gh>0)g.translate(rnd(-2,2),0);g.fillStyle=INK;g.beginPath();g.roundRect(x,y,w,h,h/2);g.fill();for(const[q,c]of[[Math.max(p,s.shown),'#ffd0a0'],[p,p>.5?'#5ad04a':p>.25?'#ffb52a':'#ff4a3a']]){if(q<=0)continue;g.fillStyle=c;g.beginPath();g.roundRect(x+5,y+5,Math.max(h-10,(w-10)*q),h-10,(h-10)/2);g.fill()}text(`성벽 ${Math.ceil(s.wh).toLocaleString()} / ${Math.round(s.wm).toLocaleString()}`,X(195),y+h/2+1,20,'#fff');g.restore();if(p<.3&&!s.over)s.red=Math.max(s.red||0,(.3-p)*1.6*(.7+.3*Math.sin(s.t*7)))}
 return{init,hero,act,skill,step,gnaw,gain,ready,need,deal,info,choose,job,top,ok,cool,later}}
