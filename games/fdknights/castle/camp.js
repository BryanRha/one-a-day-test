import{PWK}from'./power.js?v=d540ba0d';import{FU}from'./field.js?v=d540ba0d';export{FU};
// 정복 길: 정복지 넷 × 싸움 아홉 = 서른여섯 판 + 끝없는 파도. 2~3분마다 새것이 하나씩 나오게 짬
export const TW={time:{im:'t_orc',ic:'i_time',nm:'전쟁 북탑',sk:'전쟁 북',de:'병사를 일으키고 바로 다시 접기',c:'#ff8a5a'},wave:{im:'t_wing',ic:'i_wave',nm:'용 날개탑',sk:'날개 바람',de:'바람으로 모두 밀어냄',c:'#ffc04a'},giant:{im:'t_elf',ic:'i_giant',nm:'요정 꽃탑',sk:'거인 병사',de:'병사 하나가 거인이 됨',c:'#ff9ad0'},grav:{im:'t_god',ic:'i_grav',nm:'하늘탑',sk:'하늘 들기',de:'적을 띄웠다 떨어뜨림',c:'#ffe28a'},ice:{im:'t_ice',ic:'i_ice',nm:'얼음탑',sk:'얼음 창',de:'적을 얼림',c:'#7ad8ff'},storm:{im:'t_storm',ic:'i_storm',nm:'번개탑',sk:'벼락 사슬',de:'벼락이 적 사이로 번짐',c:'#8fc4ff'},star:{im:'t_star',ic:'i_star',nm:'별탑',sk:'별똥별',de:'몰린 곳에 별이 쏟아짐',c:'#ffd97a'},mirror:{im:'t_mirror',ic:'i_mirror',nm:'거울탑',sk:'거울 병사',de:'거울 속 병사들이 뛰어나옴',c:'#c8fff0'}};
export const RW=['time','wave','giant','grav'];
export const RG=[{nm:'둔바르 고원',lord:'카르둔',pre:'o_',c:'#c8482e',boss:'btime'},{nm:'잿봉',lord:'아즈란',pre:'d_',c:'#7a4a8a',boss:'bwave'},{nm:'미렌 숲',lord:'이르메',pre:'e_',c:'#2f9a80',boss:'bgiant'},{nm:'윗성',lord:'할룬',pre:'g_',c:'#b8902e',boss:'bgrav'}];
/* d 방어전 · n 밤 방어전 · r 황금 사냥 · o 전초 기지 · b 대장전 · g 성 함락전 · e 끝없는 파도 */
export const KN={d:'방어전',n:'밤 방어전',r:'황금 사냥',o:'전초 기지',b:'대장전',g:'성 함락전',e:'끝없는 파도',x:'밤의 습격'};
/* 다섯째 칸: 싸움 상황(field.js). 같은 상황은 멀리 떼어 놓고, 다시 올 때는 다른 규칙과 섞음 */const T=[/* 둔바르 고원 */['d',[],['gate']],['d',[],['gate','bomb'],'rock'],['d',[],['bat','bomb'],'folk'],['r',[],[],'cart'],['d',[],['gate','gear'],'bell'],['o',[],['gate'],'moat'],['n',[],['gear','bat'],'fire'],['b',['bell'],['gear']],['g',['bell'],['gear','gate']],
/* 잿봉 */['d',[],['clam','bomb'],'nail'],['d',['tide'],['clam','gate'],'lane'],['r',['tide'],[],'cart'],['o',['tide'],['clam'],'wheel'],['n',[],['clam','bat','gear'],'dam'],['d',['bell'],['gear','clam'],'shade'],['o',['tide'],['clam','bomb'],'seal'],['b',['tide'],['clam'],'dive'],['g',['tide'],['clam','bat'],'moat'],
/* 미렌 숲 */['d',['titan'],['gate'],'trap'],['d',['titan'],['drum','clam'],'folk'],['o',['titan'],['drum'],'wheel'],['r',['titan'],[],'cart'],['d',['bell','titan'],['gear','drum'],'rock'],['n',['tide'],['drum','bat','bomb'],'fire'],['o',['titan'],['drum','clam'],'moat'],['b',['titan'],['drum'],'nail'],['g',['titan'],['drum','gate'],'seal'],
/* 윗성 */['d',['flip'],['lamp','gate'],'lane'],['n',['flip'],['lamp','bat'],'shade'],['o',['flip'],['lamp','gear'],'wheel'],['r',['flip','titan'],[],'cart'],['d',['titan'],['gear','drum','lamp'],'lane',1],['d',['bell','titan','flip'],['gear','drum','lamp'],'dam'],['o',['flip','titan'],['lamp','clam'],'seal'],['b',['flip'],['lamp','drum'],'dive'],['g',['flip','titan'],['lamp','drum','clam'],'wheel']];
/* 갈림길: 같은 판을 두 길 가운데 골라서 감. 험한 길은 골드를 더 줌 */export const FK={10:'rock',14:'trap',19:'nail',23:'dam',28:'bell',32:'folk'},FKG=1.5;let CH={};
export const N=T.length;
/* 별밤 정복: 엔딩 뒤 같은 길을 더 세게. 하늘 규칙과 적이 하나씩 더 섞이고 대장이 둘씩 나옴 */
export let LAP=0,HMAX=20,CMAX=20,TMAX=5;export const setLap=n=>{LAP=n||0;HMAX=20+15*LAP;CMAX=20+12*LAP;TMAX=5+Math.min(3,LAP*2)};
const EA=['bell','tide','titan','flip'],SA=['gear','clam','drum','lamp'],add=(L,k)=>L.includes(k)?L:[...L,k];
export const baseU=i=>T[i][3];export const setFork=G=>{CH=G.fk||={}};
export const node=i=>{if(i==RAID)return raidN();if(i==FORT)return fortN();const n=node0(i);if(!LAP||n.k=='e')return n;const q=(n.r+LAP)%4;return{...n,lap:LAP,env:n.k=='r'&&n.env.length?n.env:add(n.env,EA[q]),sp:n.k=='r'?n.sp:add(n.sp,SA[q]),mb:RG[n.r].boss,b2:RG[q].boss}};
const node0=i=>{if(i>=N)return{i,k:'e',u:'',env:['bell','tide','titan','flip'],sp:['gate','bomb','bat','gear','clam','drum','lamp'],r:3,s:9,rw:'grav'};const[k,env,sp,u0,three]=T[i],r=Math.floor(i/9),fk=CH[i]?1:0;return{i,k,env,sp,r,u:fk?FK[i]:u0||'',three:fk?0:three,fk,sw:i==9||i==18||i==27?1:0,mb:i>=35?'bgrav':'boss',s:i%9,rw:RW[r]}};
/* 처음 만나는 것: 싸우기 전에 그림으로 한 번 보여 줌 */
export const SEE={gate:['방패병','크고 단단함'],bomb:['폭탄병','성벽에 닿으면 터짐'],bat:['날짐승','하늘로 와서 땅 접기를 피함'],gear:['구르는 바퀴','병사를 뚫고 빠르게 굴러옴'],clam:['거북 전사','화살과 칼을 막음 · 접기와 얼음에 약함'],drum:['북잡이','둘레의 적을 빠르게 만듦'],lamp:['등불 사제','둘레의 적을 되살림'],bell:['빠른 종소리','종이 울리면 적이 두 배로 빨라짐'],tide:['달아오른 땅','달아오르면 큰 힘이 더 세짐'],titan:['거인이 되는 적','적 하나가 거인이 됨 · 쓰러지면 둘레를 깔아뭉갬'],flip:['뒤집힌 하늘','모두 떠오름 · 뜬 적은 접을 수 없음'],night:['밤','불빛 둘레만 보임'],...Object.fromEntries(Object.entries(FU).map(([k,v])=>['u_'+k,[v[0],v[2]]]))};
/* 카드: [이름, 설명, 그림 칸] */
export const CARD={fire:['불타는 땅','큰 힘이 지난 자리가 5초 동안 불탐',0],bolt:['벼락 접기','큰 힘을 쓰면 벼락도 떨어짐',1],shard:['돌비','날린 적의 조각이 뒤쪽 적을 때림',2],quick:['빠른 손','큰 힘 준비가 빨라짐',3],frost:['서리 땅','큰 힘 둘레의 적이 얼어붙음',4],anvil:['무거운 땅','큰 힘 피해 +40%',5],atk:['날 선 무기','영웅 피해 +35%',6],spd:['날랜 발','영웅 공격이 빨라짐',7],cdh:['모래시계','영웅 스킬 준비가 빨라짐',8],arc:['큰 휘두르기','영웅이 더 많이 · 더 멀리 침',9],flame:['불꽃 무기','영웅에게 맞은 적이 불탐',10],more:['병사 늘리기','병사 둘이 더 옴',11],spear:['긴 창','병사 피해 +80%',12],arrows:['화살 다발','화살을 한 발 더 쏨',13],farrow:['터지는 화살','화살이 맞은 자리에서 터짐',14],tcd:['탑 다듬기','탑의 힘 준비가 빨라짐',15],surge:['넘치는 힘','탑의 힘을 쓰면 벼락도 떨어짐',16],mend:['성벽 고치기','바로 고치고 조금씩 회복',17],thorn:['가시 성벽','성벽을 때린 적이 다침',18],exec:['마무리','얼마 안 남은 적을 바로 쓰러뜨림',19],boom:['연쇄 폭발','쓰러진 적이 터지기도 함',20],gold:['황금 손','이번 판 골드 +25%',21],magnet:['자석 땅','접을 때 적을 끌어모음',22],shield:['수호 방패','받는 피해 -18%',23]};
/* 합체 카드: 두 장을 모으면 반드시 나옴 */
export const FUSE={volcano:['화산','땅에서 불기둥이 계속 솟음',24,'fire','boom'],storm:['폭풍','벼락이 쉬지 않고 떨어짐',25,'bolt','surge'],meteor:['유성 화살','화살 여덟 발마다 유성이 떨어짐',26,'arrows','farrow'],legion:['거인 부대','거인 병사가 늘 함께 싸움',27,'more','spear'],twice:['연속 접기','크게 접으면 바로 또 접음',28,'anvil','quick'],soul:['영혼 불길','불타는 적이 쓰러지면 옮겨붙고 성벽 회복',29,'flame','exec'],snow:['눈사태','언 적이 깨지며 둘레를 얼림',30,'frost','shard']};
export const START=['fire','bolt','quick','anvil','atk','spd','more','arrows'];
/* 이기면 열리는 것: 새 카드 · 새 영웅 */
export const OPEN={0:['c','boom'],1:['c','shard'],2:['h','kite'],3:['c','farrow'],4:['c','flame'],5:['c','frost'],6:['c','surge'],7:['c','exec'],9:['c','spear'],10:['h','tail'],11:['c','gold'],12:['c','mend'],13:['c','cdh'],14:['c','thorn'],16:['c','arc'],18:['h','shep'],20:['c','tcd'],21:['c','magnet'],22:['c','shield']};
/* 보물: 별 여덟 개마다 상자 → 셋 중 하나 */
export const REL={crown:['돌왕관','영웅 피해 +20%',31],compass:['나침반','탑의 힘 준비 -12%',32],neck:['산호 목걸이','성벽 · 밀대가 조금씩 회복',33],ring:['거인의 반지','큰 힘 피해 +20%',34],feather:['검은 깃','영웅 스킬 준비 -20%',35],horn:['뿔피리','병사 둘이 늘 함께',36],map:['낡은 지도','골드 +20%',37],cup:['수정 잔','성벽 · 밀대 체력 +25%',38],box:['음악 상자','카드를 한 번 다시 뽑음',39],clover:['네 잎','카드가 넉 장씩 나옴',40],flag:['청록 깃발','병사 피해 · 체력 +40%',41],heart:['심장 방패','성이 무너질 때 한 번 버팀',23]};
/* 성장: 영웅 레벨 · 성 네 갈래 · 탑 층 */
export const CAS={fold:['땅 접기','피해',5],wall:['성벽','체력',17],arch:['궁수','피해',13],sol:['병사','피해 · 체력',11]};
export const TRAIT=[[4,'스킬 피해 +50%'],[8,'스킬 준비 -20%'],[12,'카드 한 장 들고 시작']];
export const costH=l=>Math.round(45*Math.pow(1.2,Math.min(l,19)-1)*Math.pow(1.055,Math.max(0,l-19))/5)*5,costC=l=>Math.round(40*Math.pow(1.235,Math.min(l,17))*Math.pow(1.06,Math.max(0,l-17))/5)*5,costT=l=>Math.round(120*Math.pow(1.55,l)/10)*10;
export const fresh=()=>({v:2,i:0,st:[],g:0,h:'key',hs:['key'],hl:{key:1},cl:{fold:0,wall:0,arch:0,sol:0},tl:{ice:0},eq:['ice'],rel:[],box:0,cs:[...START],seen:{},ls:0,pt:0,inf:0,end:0,ft:0});
export const stars=G=>(G.sb||0)+G.st.reduce((a,b)=>a+(b||0),0);
/* 상자 열둘은 보물, 그다음 열둘은 가진 보물을 황금으로 */export const BOXN=24;
export const nextLap=G=>{G.fk={};G.sb=stars(G);G.st=[];G.i=0;G.ls=0;G.lap=(G.lap||0)+1;setLap(G.lap)};
export const nextBox=G=>8*(G.box+1);
/* 이번 판 힘: 성장 + 보물 */
export function mods(G){const L=G.hl[G.h]||1,c=G.cl,R=k=>G.rel.includes(k)?(G.gr||[]).includes(k)?2:1:0,V=(k,v)=>(G.vd||{})[k]==v;return{big:V('wave','b')?1.1:1,dmg:(1+.12*(L-1))*(1+.2*R('crown'))*(V('time','b')?1.1:1),hp:1+.12*(L-1),skp:(1+.1*(L-1))*(L>=4?1.5:1),cdh:(L>=8?.8:1)*(1-.18*R('feather')),free:L>=12||LAP?1:0,fold:(1+.11*c.fold)*(1+.2*R('ring')),wall:(1+.12*c.wall)*(1+.25*R('cup'))*(V('giant','b')?1.15:1),arch:1+.16*c.arch,arn:1+Math.min(5,Math.floor(c.arch/6)),sol:(1+.15*c.sol)*(1+.4*R('flag')),soln:6+2*R('horn')+(c.sol>=10?2:0),cdt:1-.12*R('compass'),regen:.5*R('neck'),heart:R('heart'),cards:R('clover')?4:3,re:R('box')+(R('clover')>1?1:0),gold:1+.2*R('map'),tl:G.tl}}
/* 적 힘: 판이 갈수록 오름. 같은 판에서 지면 조금씩 누그러짐 */
const HV=(globalThis.process?.env?.HV||'.54,.13,.74').split(',').map(Number);export const HPM=i=>(i==7?.64:1)*(HV[0]+i*HV[1]+Math.pow(i/10,2)*HV[2]+Math.pow(Math.max(0,i-12),1.5)*.062);
/* 별 셋: 이기기 · 성벽 70% 남기기 · 한 번에 몇 */
export const goal=n=>n.k=='r'?70:n.k=='o'||n.k=='g'?6+n.r*2:13+n.r*4+(n.i>0?3:0);
const LV=(globalThis.process?.env?.LV||'.95,.028,54,1').split(',').map(Number);
/* 별밤의 적 힘: 첫 정복 끝의 힘에서 이어짐 *//* 큰 힘이 하나씩 늘 때마다 적도 단단해짐. 힘을 얻은 바로 다음 판(9·18·27)과 마지막 성은 덜 */const PH=(globalThis.process?.env?.PH||'1.17,1.25,1.3').split(',').map(Number),phOf=i=>i<9?1:i%9==0?1.05:PH[Math.floor(i/9)-1]*(i==35?.9:1);export const hpOf=i=>LAP?HPM(35)*1.3*(LV[0]+LV[1]*i)*Math.pow(1.7,LAP-1):HPM(i)*phOf(i);
export const starOf=(n,S)=>S.ph!='win'?0:S.u=='cart'?1+(S.f.got>=4)+(S.f.got>=6):S.u=='folk'?1+(S.f.ok>=10)+(S.f.ok>=12):1+((S.sg?S.ram.hp/S.ram.mx:S.wall/S.wmx)>=.7&&(!S.rush||S.kill/S.total>=.5)?1:0)+(S.rush?(S.kill/S.total>=.7?1:0):(S.best>=goal(n)?1:0))
export function setup(G,i,seed){setFork(G);const n=node(i),e=n.k=='e',sp=i>N;if(sp)i=CTX.b;return{node:n,seed,hero:G.h,sg:n.k=='o'||n.k=='g',hpm:(e?Math.max(1.6,(G.lap?HPM(36):HPM(Math.min(36,G.i)))*.35):hpOf(i)*(n.k=='x'?.92:n.ft?.6+.055*n.gate:1))*(1-.07*Math.min(8,n.k=='x'?G.rd.ls||0:n.ft?0:G.ls||0)),dm:1+(LAP?LV[2]+i*LV[3]+(LAP-1)*20:i)*.03,m:mods(G),pool:G.cs,pws:pwsOf(G,n),al:n.r==3&&!sp&&!e?RW.slice(0,3).filter(k=>(G.vd||{})[k]=='a'):[]}}
/* 큰 힘: 성을 빼앗을 때마다 하나. 하늘 떨어뜨리기는 마지막 성 앞에서. 방어전은 둘, 공성전은 탑 뽑기 + 하나 */export const PWAT={rift:8,dragon:17,forest:26,skyfall:34};export const pwOwn=G=>PWK.filter(k=>k=='fold'||G.lap||G.i>PWAT[k]);
export const pwSel=G=>{const O=pwOwn(G);let P=(G.pw||[]).filter(k=>O.includes(k));for(const k of ['fold',...[...O].reverse()])if(P.length<2&&O.includes(k)&&!P.includes(k))P.push(k);const N=O.filter(k=>k!='fold');return{d:P,s:N.includes(G.ps)?G.ps:N[N.length-1]||null}};
const pwsOf=(G,n)=>{const q=pwSel(G);return n.k=='o'||n.k=='g'?(q.s?[q.s]:[]):q.d}
export const gold=(i0,k,star,win,kill)=>{const i=k=='e'?0:(i0>N?CTX.b:i0)+LAP*36;return Math.round((win?1:.45)*(k=='r'?40+i*7+kill*(1+i*.07):k=='e'?kill*(LAP?2.4:.8):(55+i*13)*(k=='g'||k=='x'?2:k=='b'?1.5:1)*(1+.12*star))/5)*5};

/* 안 쓰는 영웅도 가장 높은 영웅의 두 단계 아래까지 따라 자람: 언제든 바꿔 써 보게 */
export const along=G=>{const m=Math.max(...Object.values(G.hl));for(const k of G.hs)G.hl[k]=Math.max(G.hl[k]||1,m-2)};

/* ── 날마다 다시 오게 하는 것: 내 성의 골드 · 밤의 습격 · 이번 주 큰 성 ── */
export const RAID=37,FORT=38,OPENAT={raid:9,fort:18},TRY=2,clock={f:()=>Date.now()};
/* 폰의 시각으로 자정마다 하루, 월요일마다 한 주 */export const dayOf=t=>Math.floor((t-new Date(t).getTimezoneOffset()*6e4)/864e5),weekOf=d=>Math.floor((d+3)/7);
/* 큰 성 셋이 한 주씩 돌아가며 옴. gt 는 그림(864×1536) 속 다섯 문 자리 */export const FTS=[{k:'whale',im:'f_whale',rw:'storm',env:['tide','flip'],sp:['bat','gear','clam','drum'],c:'#3d6ab0',gt:[[410,690],[410,572],[426,440],[432,330],[436,236]]},{k:'moon',im:'f_moon',rw:'star',env:['flip','bell'],sp:['lamp','bat','bomb','drum'],c:'#7a5ac0',gt:[[430,1180],[430,930],[430,708],[430,574],[430,432]]},{k:'mirror',im:'f_mirror',rw:'mirror',env:['tide','titan'],sp:['clam','gate','lamp','gear'],c:'#3f9a94',gt:[[430,1046],[430,806],[430,650],[430,545],[430,436]]}];
const CTX={day:0,week:0,b:0,g:0,hp:null};
/* 오늘에 맞춤: 하루가 지나면 도전 횟수, 한 주가 지나면 큰 성이 새로 */export function sync(G){const t=clock.f(),d=dayOf(t),w=weekOf(d);G.hm||={at:t,mill:1,vault:1};if(G.hm.at>t)G.hm.at=t;G.rd||={d:0,n:0};if(!G.fo||G.fo.w!=w)G.fo={w,g:0,hp:null,d,t:TRY,go:0};if(G.fo.d!=d){G.fo.d=d;G.fo.t=TRY}Object.assign(CTX,{day:d,week:w,b:Math.min(G.i,35),g:Math.min(4,G.fo.g),hp:G.fo.hp});return CTX}
export const fortOf=()=>FTS[CTX.week%3],gateHp=g=>GH[0]+GH[1]*g;const GH=(globalThis.process?.env?.GH||'200,30').split(',').map(Number);
const raidN=()=>{const d=CTX.day,r=d%4,e=EA[(d*3+1)%4],e2=EA[(d*3+2+d%2)%4],A=['gate','bomb','gear','clam','drum','lamp'];return{i:RAID,k:'x',lap:LAP,u:['fire','trap','dam','shade','rock','nail'][d%6],env:[e,e2],sp:['bat',A[d%6],A[(d*5+1)%6==d%6?(d+3)%6:(d*5+1)%6]],r,s:0,rw:RW[r],mb:RG[r].boss,b2:RG[(r+1+d%3)%4].boss}};
const fortN=()=>{const f=fortOf(),g=CTX.g;return{i:FORT,k:g<4?'o':'g',ft:f.k,u:['moat','seal','wheel','moat','wheel'][g],gate:g,gm:gateHp(g),gh:CTX.hp??gateHp(g),env:g<2?[f.env[g]]:f.env,sp:f.sp.slice(0,2+(g>1)+(g>3)),r:3,s:g,rw:f.rw,mb:RG[(CTX.week+2)%4].boss,lap:LAP}};
/* 밤의 습격은 이긴 날마다 한 칸, 세 칸이면 보물 상자 *//* 큰 성에 남긴 흠집: 진 판도 헛되지 않게 적어도 20 */export const fortHit=(G,S)=>{const f=G.fo,win=S.ph=='win',b=S.node.gh;f.go=1;f.t=Math.max(0,f.t-1);if(win){f.g++;f.hp=null}else f.hp=Math.max(1,Math.min(b-20,Math.ceil(S.gate)));return win?b:b-f.hp};
export const raidDone=G=>G.rd.d>=CTX.day,RSTEP=3;
export const left=(k='day')=>{const t=clock.f(),z=new Date(t);z.setHours(24,0,0,0);let ms=z-t;if(k=='week')ms+=((7-(CTX.day+3)%7)-1)*864e5;const h=Math.floor(ms/36e5);return h>=24?Math.floor(h/24)+'일 '+h%24+'시간':h>0?h+'시간 '+Math.floor(ms%36e5/6e4)+'분':Math.max(1,Math.floor(ms/6e4))+'분'};
/* 황금 방앗간: 한 시간에 버는 골드 · 금고: 몇 시간 치까지 쌓이나 */export const MMAX=15,VMAX=9,rate=G=>Math.round((20+4*(Math.min(36,G.i)+LAP*36))*(1+.15*(G.hm.mill-1))),hours=G=>3+G.hm.vault,capOf=G=>rate(G)*hours(G),pend=G=>Math.floor(Math.min(hours(G),Math.max(0,clock.f()-G.hm.at)/36e5)*rate(G));
export const take=G=>{const v=pend(G);if(v>0){G.g+=v;G.hm.at=clock.f()}return v};
export const costM=l=>Math.round(110*Math.pow(1.36,l-1)/10)*10,costV=l=>Math.round(140*Math.pow(1.55,l-1)/10)*10;
/* 보물 상자 안: 아직 없는 보물 셋, 다 모았으면 황금으로 */export const boxOf=(G,more=0)=>{const au=G.rel.length+more>=12,P=au?G.rel.filter(k=>!(G.gr||[]).includes(k)):Object.keys(REL).filter(k=>!G.rel.includes(k)),A=[];while(A.length<3&&P.length)A.push(P.splice(Math.floor(Math.random()*P.length),1)[0]);return A.length?{t:'box',L:A,au}:null};
