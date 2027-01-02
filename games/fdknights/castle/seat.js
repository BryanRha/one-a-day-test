// 하늘 자리: 왕좌에 앉은 쪽이 되어, 계단을 올라오는 사람을 하늘의 손으로 막는 판. 규칙만(화면은 seatview.js)
// 1초 = 4년. 185년마다 하나씩 잃고(잠 · 밥맛 · 얼굴 · 내려가는 길 · 제 이름) 신의 힘 하나를 얻음. 1004년째에 왕이 올라옴
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lp=(a,b,t)=>a+(b-a)*t;
export const YS=4,ACT=185,LAST=1004,LIFE=8,LOSE=['sleep','taste','face','road','name'],NAMED=['bjar','bcoin','bdoor','bseat'],GIFT=['time','wave','giant','storm','star','mirror','grav'],GMAX=3;
/* 계단 위 자리 → 그림(475×844) 속 자리. q 0 맨 아래(멀리) → 1 왕좌 앞, u -1~1 좌우 */
export const at=(q,u)=>{const s=lp(.17,1.16,Math.pow(cl(q,0,1.1),1.08));return[237.5+u*Math.min(1.02,s)*212,844*(.221+.389*s),s]};
/* 사람: [체력, 빠르기, 왕좌에 입히는 상처] · pet 빈손 · sol 창 든 사람 · big 방패 · run 달리는 사람 */
/* 다듬기: [무리 사이 처음, 끝, 빠르기 더함, 무리 크기, 빈손을 누른 벌, 힘 차는 빠르기] */const P=(globalThis.process?.env?.ST||'1.85,.72,.115,.78,4,.52').split(',').map(Number);
const KD={pet:[1,.062,0],sol:[1,.07,1],big:[3,.05,2],run:[1,.118,1]},BH=[11,14,16,19];
export function make(o={}){let r=(o.seed||1)%2147483646+1;const S={t:0,y:0,en:[],ev:[],e:10,mx:10,life:LIFE,g:{},lost:0,pick:null,ph:'play',R:()=>(r=r*16807%2147483647)/2147483647,sp:1.2,nm:0,grudge:0,let_:0,hurt:0,kill:0,hit:[],st:2.5,stars:[],slick:0,cb:0,cbT:0,id:0,wave:0,king:null,after:0,o};for(let i=0;i<9;i++)S.R();return S}
const ev=(S,k,o={})=>S.ev.push({k,...o}),lv=(S,k)=>S.g[k]||0;
export const armed=e=>e.k!='pet';export const reach=S=>42*(1+.26*lv(S,'giant')),regen=S=>(P[5]+.1*S.lost)*(1+.3*lv(S,'grav')),costP=1,costS=S=>2.2-.4*lv(S,'wave');
function add(S,k,u,q=0,o={}){const[h,v,d]=KD[k]||[1,.05,3],e={id:S.id++,k,u:cl(u,-.92,.92),q,hp:h,mx:h,v:v*(1+P[2]*S.lost+(S.after?.0025*S.after:0))*(.92+S.R()*.16),d,w:S.R()*6,st:0,vu:0,rest:1+S.R()*3,tr:Math.floor(S.R()*4),era:Math.min(4,S.lost),...o};S.en.push(e);return e}
/* 한 무리: 모양이 번갈아 나옴 */
function group(S){const R=S.R,a=S.lost,u=(R()-.5)*1.5,side=()=>S.lost>3&&R()<.5?{q:.16+R()*.3,u:R()<.5?-.9:.9,cb:1}:null,put=(k,u,q=0)=>{const s=side();return s&&k!='pet'?add(S,k,s.u,s.q,{cb:.6}):add(S,k,u,q)},n=Math.floor(1+a*P[3]+S.after*.03),w=R();S.wave++;
 if(S.grudge>0&&R()<.6){/* 눌린 마을은 창을 들고 돌아옴 */S.grudge--;ev(S,'grudge');for(let i=0;i<2+(a>2);i++)put('sol',u+(i-.5)*.3,-i*.02);return}
 if(w<.24){/* 비를 청하러 오는 마을 */for(let i=0;i<2+Math.min(3,n);i++)add(S,'pet',u+(i%2?.2:-.2),-i*.045);if(a)put('sol',-u,-.03)}
 else if(w<.48){/* 가로 한 줄: 가운데는 빈손 */const m=3+Math.min(2,Math.floor(n/2)),p=Math.floor(R()*m);for(let i=0;i<m;i++)put(i==p?'pet':'sol',(i/(m-1)-.5)*1.6,-.01*i)}
 else if(w<.64){/* 빈손 뒤에 숨은 창 */add(S,'pet',u);for(let i=0;i<1+Math.ceil(n/2);i++)put('sol',u+(R()-.5)*.2,-.05-i*.035)}
 else if(w<.8){/* 방패 */put('big',u);if(a>1)put('sol',u+.3,-.05);if(R()<.5)add(S,'pet',-u,-.02)}
 else{/* 달리는 사람들 */for(let i=0;i<1+Math.ceil(n*.7);i++)put('run',(R()-.5)*1.6,-i*.06);if(R()<.6)add(S,'pet',u,-.02)}}
function down(S,e,o={}){if(e.dead)return;e.dead=1;e.dt=0;e.fx=o.fx||0;if(e.k=='pet'){S.hurt++;S.e=Math.max(0,S.e-P[4]);S.grudge++;S.cb=0;ev(S,'wrong',{e})}else{S.kill++;S.cb++;S.cbT=2.6;if(S.cb%5==0){S.e=Math.min(S.mx,S.e+1.5);ev(S,'combo',{n:S.cb,e})}ev(S,'die',{e});if(e.nm!=null){S.stars.push(e.k);S.e=S.mx;ev(S,'named',{e,i:e.nm})}}}
function hurt(S,e,d,o={}){if(e.dead)return 0;if(e.k=='bseat'&&e.sit>0||e.k=='bdoor'&&e.door>0&&!o.sw){ev(S,'block',{e});return 0}e.hp-=d;e.fl=.16;if(e.nm!=null){e.q=Math.max(.03,e.q-.012*d);if(e.k=='bjar')S.slick=Math.max(S.slick,1.4)}if(e.hp<=0)down(S,e,o);else ev(S,'hurt',{e});return 1}
/* 누르기: 그림 속 자리(x, y)에 손이 떨어짐 */
export function press(S,x,y,free=0){if(S.ph!='play')return 0;if(!free&&S.e<costP){ev(S,'empty');return 0}if(!free)S.e-=costP;S.hit.push({x,y,t:free?.3:.16,r:reach(S)*(free==2?.8:1),free});ev(S,'press',{x,y});if(!free&&lv(S,'mirror'))for(let i=0;i<lv(S,'mirror');i++)S.hit.push({x:i==0?475-x:x+(i==1?-70:70),y:y+(i?-34:0),t:.34+.1*i,r:reach(S)*.85,free:1});return 1}
const near=(x,y,r,e)=>{const[a,b,s]=at(e.q,e.u),k=.5+.5*s;return Math.hypot(x-a,(y-(b-22*s))*1.25)<r*k+12*s};
function land(S,h){let n=0;const L=S.en.filter(e=>!e.dead&&e.q>-.01&&near(h.x,h.y,h.r,e));for(const e of L)n+=hurt(S,e,2);ev(S,'land',{x:h.x,y:h.y,r:h.r,n,free:h.free});if(!h.free&&lv(S,'storm')){const T=S.en.filter(e=>!e.dead&&armed(e)&&e.q>.02&&!L.includes(e)).sort((a,b)=>b.q-a.q).slice(0,lv(S,'storm')+(n>0?1:0));for(const e of T){const[x,y]=at(e.q,e.u);ev(S,'bolt',{x0:h.x,y0:h.y,x,y});hurt(S,e,1)}}}
/* 쓸기: 손가락이 지나간 길 둘레의 사람을 그쪽으로 밀어냄. 계단 밖으로 밀리면 떨어짐 */
export function sweep(S,x0,y0,x1,y1){if(S.ph!='play')return 0;if(S.e<costS(S)){ev(S,'empty');return 0}S.e-=costS(S);const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy)||1,w=40*(1+.3*lv(S,'wave')),pw=cl(L/150,.35,1)*(1+.3*lv(S,'wave'))*(S.slick>0?1.5:1);let n=0;
 for(const e of S.en){if(e.dead||e.q<0)continue;const[a,b,s]=at(e.q,e.u),t=cl(((a-x0)*dx+(b-22*s-y0)*dy)/(L*L)),d=Math.hypot(a-(x0+dx*t),b-22*s-(y0+dy*t));if(d>w*(.5+.5*s)+10*s)continue;n++;const m=e.nm!=null?.34:e.k=='big'?.62:1;e.vu+=dx/L*3.1*pw*m;e.vq=(e.vq||0)+cl(dy/L,-1,.25)*.42*pw*m;e.cb=0;if(e.k=='bdoor'&&e.door>0){e.door--;ev(S,'door',{e})}else if(e.nm!=null)hurt(S,e,1,{sw:1})}
 ev(S,'sweep',{x0,y0,x1,y1,w,n});return 1}
export function choose(S,k){S.g[k]=lv(S,k)+1;if(k=='grav'){S.mx+=2;S.e=S.mx}S.e=Math.min(S.mx,S.e+4);S.pick=null;S.ph='play';ev(S,'got',{g:k})}
/* 1004년: 막는다(stay) 또는 비켜 준다(go) */
export function answer(S,a){if(S.ph!='king')return;if(a=='go'){S.ph='end';S.why='go'}else{S.ph='play';S.after=1;S.king=null;for(let i=0;i<3;i++)add(S,'big',(i-1)*.6,0);ev(S,'stay')}}
export function step(S,dt){if(S.ph!='play')return;S.t+=dt;S.y=S.t*YS;if(S.after)S.after+=dt;S.e=Math.min(S.mx,S.e+regen(S)*dt);S.slick=Math.max(0,S.slick-dt);if(S.cb&&(S.cbT-=dt)<0)S.cb=0;const R=S.R;
 const a=Math.min(5,Math.floor(S.y/ACT));if(a>S.lost){S.lost=a;const O=GIFT.filter(k=>lv(S,k)<GMAX);for(let i=O.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[O[i],O[j]]=[O[j],O[i]]}S.pick={lose:LOSE[a-1],L:O.slice(0,3)};S.ph='pick';S.life=Math.min(LIFE,S.life+1);ev(S,'lose',{i:a-1});return}
 if(!S.after&&S.y>=LAST){S.ph='king';ev(S,'king');return}
 const pa=(S.y%ACT)/ACT;if(S.nm<4&&S.y>=S.nm*ACT+ACT*.5){const k=NAMED[S.nm],e=add(S,k,0,0,{hp:BH[S.nm],mx:BH[S.nm],nm:S.nm,v:.03,d:3,door:k=='bdoor'?3:0,sit:0,ct:3});S.nm++;ev(S,'boss',{e,i:e.nm});S.sp=2.2}
 const boss=S.en.some(e=>e.nm!=null&&!e.dead);if((S.sp-=dt)<0){group(S);S.sp=(lp(P[0],P[1],S.lost/5)-pa*.35-(S.after?Math.min(.55,S.after*.006):0))*(boss?1.35:1)}
 if(lv(S,'star')&&(S.st-=dt)<0){S.st=[0,4.4,3.1,2.1][lv(S,'star')];const T=S.en.filter(e=>!e.dead&&armed(e)&&e.q>.15).sort((a,b)=>b.q-a.q)[0];if(T){const[x,y,s]=at(T.q,T.u);ev(S,'star',{x,y:y-20*s});hurt(S,T,2)}}
 for(const h of S.hit)if((h.t-=dt)<=0){h.ok=1;land(S,h)}S.hit=S.hit.filter(h=>!h.ok);
 const slow=1-.15*lv(S,'time');for(const e of S.en){e.fl=Math.max(0,(e.fl||0)-dt);if(e.dead){e.dt+=dt;continue}if(e.cb>0){/* 무너진 옆구리로 기어오름 */e.cb-=dt;continue}let v=e.v;if(armed(e))v*=slow;if(e.k=='pet'){/* 짐이 무거워 몇 걸음마다 쉼 */e.rest-=dt;if(e.rest<0){if(e.rest<-.8)e.rest=1.6+R()*2;v=0}}
  if(e.k=='bseat'){e.ct-=dt;if(e.sit>0){e.sit-=dt;v=0}else if(e.ct<0){e.ct=5;e.sit=1.9;ev(S,'sit',{e});for(const q of S.en)if(q!=e&&!q.dead&&armed(q))q.v*=1.12}}
  if(e.k=='bcoin'&&(e.ct-=dt)<0){const p=S.en.filter(q=>q.k=='pet'&&!q.dead&&q.q>0&&q.q<.8).sort((a,b)=>Math.abs(a.q-e.q)-Math.abs(b.q-e.q))[0];e.ct=p?2.6:.5;if(p){p.k='sol';p.v=KD.sol[1]*1.1;p.d=1;ev(S,'pay',{e,p})}}
  if(Math.abs(e.vu)>.25||(e.vq||0)<-.05)v=0;e.mv=v>0;e.w+=dt*v*(e.nm!=null?60:95);e.q+=v*dt+(e.vq||0)*dt;e.u+=e.vu*dt;e.vu*=Math.exp(-dt*3.2);e.vq=(e.vq||0)*Math.exp(-dt*4);if(e.q<0&&e.vq<0)e.vq=0;
  if(Math.abs(e.u)>1.06){if(e.nm!=null){e.u=Math.sign(e.u)*.95;e.vu=0}else{down(S,e,{fx:Math.sign(e.u)});continue}}else if(Math.abs(e.vu)<.1&&Math.abs(e.u)>.93)e.u-=Math.sign(e.u)*dt*.3;
  if(e.q>=1){e.dead=2;e.dt=0;if(e.k=='pet'){S.let_++;S.e=Math.min(S.mx,S.e+2.4);ev(S,'let',{e})}else{S.life-=e.d;S.cb=0;ev(S,'strike',{e});if(S.life<=0){S.life=0;S.ph='end';S.why='fall';return}}}}
 S.en=S.en.filter(e=>!e.dead||e.dt<1.1)}
/* 기록: 앉은 햇수 */export const score=S=>Math.floor(S.y);
