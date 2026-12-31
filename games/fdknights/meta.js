// 판 밖 규칙: 원정길 · 병사 레벨 · 상 · 매일 할 것 (화면 없음 · 숫자는 여기서만 고침)
import {KS,HK,ROLE} from './rules.js?v=9a9dc4386b';
/* 레벨마다 +6% · 특성은 10레벨 */
/* 특성은 10레벨에 하나 고르고, 20레벨부터 둘 다 */
export const STEP=.06,TRAIT_AT=10,TRAIT2=20,TOP=60,power=l=>1+STEP*(l-1);
/* m 모드 · w 웨이브 수 · e 이 칸만의 세기 · r 권장 레벨 · map 길목에서 쓰는 맵 */
export const NODES=[
 {m:'road',map:0,w:4,e:.75,r:1},{m:'road',map:1,w:8,e:1.05,r:1},{m:'lane',w:10,gold:1.7,e:.3,r:2,lv:0},{m:'road',map:2,w:8,e:1.9,r:3},{m:'ring',w:10,e:1.7,r:3},
 {m:'maze',w:10,e:.98,r:4},{m:'wall',w:8,e:.95,r:4},{m:'duel',e:1,r:5},{m:'road',map:4,w:12,e:1.65,r:5},{m:'ring',w:20,e:1.05,r:6},
 {m:'lane',w:12,gold:2,e:.56,r:6},{m:'maze',w:15,e:.99,r:7},{m:'duel',lv:4,e:1,r:7},{m:'wall',w:12,e:.94,r:8},{m:'road',map:1,w:12,e:3,r:8},
 /* 정예 원정: 눈 덮인 초원 · tw = 이 칸만의 규칙 */
 {m:'road',map:3,w:12,e:2.1,r:9,tw:'shield'},{m:'maze',w:15,e:1.06,r:10,tw:'swift'},{m:'ring',w:15,e:1.9,r:10,tw:'regen'},{m:'lane',w:12,gold:2.6,e:.40,r:11,tw:'horde'},{m:'wall',w:12,e:.94,r:11,tw:'boss'},
 {m:'road',map:5,w:12,e:2.8,r:12,tw:'horde'},{m:'duel',lv:10,e:1,r:12},{m:'maze',w:18,e:.92,r:13,tw:'regen'},{m:'ring',w:20,e:1,r:14,tw:'swift'},{m:'lane',w:15,gold:2.6,e:.40,r:14,tw:'shield'},
 {m:'road',map:6,w:14,e:1.65,r:15,tw:'swift'},{m:'wall',w:14,e:1.25,r:15,tw:'horde'},{m:'duel',lv:14,e:1,r:16},{m:'ring',w:20,e:.64,r:17,tw:'boss'},{m:'road',map:7,w:14,e:1.85,r:18,tw:'boss'},
 /* 사막: 땅속으로 숨는 전갈 · 탱을 넘는 독수리 · 모래 파라오 */
 {m:'road',map:4,w:10,e:3.6,r:18},{m:'ring',w:15,e:2.5,r:18},{m:'lane',w:10,gold:2.4,e:.50,r:19},{m:'wall',w:10,e:1.69,r:19},{m:'road',map:3,w:12,e:2.85,r:20},
 {m:'maze',w:15,e:1.55,r:20},{m:'duel',lv:15,e:1,r:21},{m:'road',map:5,w:12,e:2.6,r:21,tw:'swift'},{m:'ring',w:20,e:1.3,r:22},{m:'lane',w:12,gold:2.6,e:.47,r:22,tw:'shield'},
 {m:'wall',w:12,e:1.95,r:23,tw:'horde'},{m:'maze',w:18,e:1.44,r:23,tw:'regen'},{m:'duel',lv:17,e:1,r:24},{m:'ring',w:20,e:1.15,r:24,tw:'horde'},{m:'road',map:4,w:15,e:1.9,r:25,tw:'boss'}];
/* 지역: 첫 칸 · 이름 · 바닥 */
export const ZONES=[[0,'초원','meadow'],[15,'정예','snow'],[30,'사막','desert']],EL=15,DS=30,zoneOf=i=>ZONES.filter(z=>i>=z[0]).pop(),noOf=i=>i-zoneOf(i)[0]+1,label=i=>`${zoneOf(i)[1]} ${noOf(i)}`;
export const TW={shield:['철벽','사냥개가 방패를 들고 와요'],swift:['질풍','몹이 훨씬 빨라요'],regen:['재생','몹이 조금씩 회복해요. 독이 막아 줘요'],horde:['대군','몹이 절반 더 몰려와요'],boss:['거인','보스가 훨씬 단단해요'],poor:['빈손','시작 골드가 절반이에요']};
/* 새 병사: 이 칸을 지키면 합류 */
export const JOIN={rhino:5,cobra:15,owl:35};export const own=(s,k)=>!JOIN[k]||cleared(s)>=JOIN[k];
/* 합류한 병사는 출전 병사의 평균 레벨로 시작 · 새로 온 병사 이름을 돌려줌 */
export function join(s){let r=null;for(const k in JOIN)if(own(s,k)&&!s.mt.lv[k]){s.mt.lv[k]=Math.max(1,Math.floor(avg(s,s.deck||['cb'])));(s.mt.nw=s.mt.nw||[]).push(k);r=k}return r}
export const NAME={road:'길목',ring:'순환',duel:'대전',maze:'미로',lane:'다섯 줄',wall:'성벽'};
export const REC={road:'best',ring:'rbest',duel:'dbest',maze:'mbest',lane:'lbest',wall:'wbest'};
export const GIFT={road:'tk',maze:'tk',ring:'dl',duel:'dl',lane:'hl',wall:'he'},BOOK={tk:'방패 훈련서',dl:'칼 훈련서',hl:'잎 훈련서',he:'영웅 결정'};
export const bookOf=k=>HK.includes(k)?'he':{tank:'tk',deal:'dl',heal:'hl'}[ROLE[k]];
/* 별 셋 조건 */
export const STAR={road:['성문을 지키기','목숨 60% 남기기','목숨 90% 남기기'],maze:['성문을 지키기','목숨 60% 남기기','목숨 90% 남기기'],lane:['다섯 줄을 지키기','하트 셋 남기기','하트를 잃지 않기'],duel:['상대를 이기기','하트 둘 남기기','하트를 잃지 않기'],ring:['끝까지 버티기','몹 90마리를 넘기지 않기','몹 75마리를 넘기지 않기'],wall:['성벽을 지키기','성벽 40% 남기기','성벽 75% 남기기']};
/* S = 끝난 판 · full = 처음 목숨 */
export function starsOf(m,S,full){if(!S.win)return 0;const v=m=='ring'?(S.peak<=75?1:S.peak<=90?.7:0):m=='wall'?(S.wh/S.wm>=.75?1:S.wh/S.wm>=.4?.7:0):S.life/full,a=m=='lane'?.6:m=='duel'?.66:.6,b=m=='lane'||m=='duel'?1:.9;return m=='ring'||m=='wall'?v>=1?3:v>=.7?2:1:v>=b?3:v>=a?2:1}
/* 특성: 병사마다 둘 중 하나 */
export const TR={hp:['두꺼운 갑옷','체력 +40%'],fast:['빠른 손','공격 속도 +15%'],first:['첫 타','멀쩡한 적에게 피해 3배'],last:['마무리','체력 30% 아래인 적에게 피해 2배'],crit:['치명타','여섯에 한 번 피해 3배'],boss:['대장 사냥','보스에게 피해 +50%'],stun:['약점 노리기','기절한 적에게 피해 +60%'],far:['긴 팔','사거리 +15%'],heal:['깊은 치유','회복 +35%'],push:['센 뿔','밀치는 거리 +40%'],venom:['질긴 독','독이 1.6배 오래가요'],omen:['밝은 별','표식의 추가 피해 +35%']};
export const PAIR={bear:['hp','stun'],turtle:['hp','fast'],cb:['crit','boss'],lion:['first','far'],bull:['fast','last'],eagle:['far','crit'],fox:['last','first'],stag:['heal','far'],rabbit:['fast','far'],rhino:['hp','push'],cobra:['fast','venom'],owl:['omen','fast'],dragon:['last','crit'],phoenix:['heal','fast'],tortoise:['hp','stun'],kirin:['boss','first']};
/* 저장 */
export const day=(t=Date.now())=>Math.floor((t+9*36e5)/864e5);
export function init(s){const m=s.mt=s.mt||{};m.st=m.st||[];m.lv=m.lv||{};m.tr=m.tr||{};m.bk={tk:0,dl:0,hl:0,he:0,...m.bk};if(m.g==null)m.g=s.n?600:0;m.t=m.t||Date.now();m.sb=m.sb||0;today(s);if(s.n)join(s);return m}
export function today(s,t){const m=s.mt,d=day(t);if(!m.d||m.d.n!=d)m.d={n:d,win:0,up:0,kill:0,got:[0,0,0],done:0};if(!m.d.q)m.d.q=pick(s,d);const w=Math.floor((d+3)/7);if(!m.w||m.w.n!=w)m.w={n:w,c:0,got:[0,0,0]};return m.d}
export const lv=(s,k)=>s.mt.lv[k]||1,trait=(s,k)=>{const l=lv(s,k);return l>=TRAIT2?PAIR[k].slice():l>=TRAIT_AT?[PAIR[k][s.mt.tr[k]||0]]:null};
export const cost=(s,k)=>{const l=lv(s,k);return HK.includes(k)?{b:'he',n:l,g:100*l}:{b:bookOf(k),n:2+l,g:40+30*l}};
export const canUp=(s,k)=>{const c=cost(s,k);return own(s,k)&&lv(s,k)<TOP&&s.mt.bk[c.b]>=c.n&&s.mt.g>=c.g};
export function up(s,k){if(!canUp(s,k))return false;const c=cost(s,k);s.mt.bk[c.b]-=c.n;s.mt.g-=c.g;s.mt.lv[k]=lv(s,k)+1;today(s).up++;return true}
export const avg=(s,l)=>l.reduce((a,k)=>a+lv(s,k),0)/l.length;
export const stars=s=>s.mt.st.reduce((a,b)=>a+(b||0),0),cleared=s=>{let i=0;while(s.mt.st[i]>0)i++;return i};
/* 다음에 할 칸: 못 깬 첫 칸 → 별이 모자란 칸 → 없음 */
export const next=s=>{const c=cleared(s);if(c<NODES.length)return c;const i=NODES.findIndex((n,i)=>s.mt.st[i]<3);return i};
export const openAt=m=>NODES.findIndex(n=>n.m==m),isOpen=(s,m)=>cleared(s)>=openAt(m)||(s[REC[m]]||0)>0;
/* 상: i 번째 칸의 온전한 상 */
export function prize(i){const m=NODES[i].m,r={g:160+40*i,tk:2+(i>>2),dl:5+(i>>1),hl:2+(i>>2),he:0},k=GIFT[m];if(k=='he')r.he=6+(i>9?2:0);else r[k]+=4+(i>>1);if(i%5==4)r.he+=2;return r}
const mul=(r,q)=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Math.floor(v*q)]));
/* 판이 끝났을 때 줄 상. c = {node, daily, mode, win, part(0~1), stars, lv, kill} */
export function award(s,c){const m=s.mt,d=today(s);let r,q,first=0;d.kill+=c.kill;d.mrg=(d.mrg||0)+(c.mrg||0);d.hero=(d.hero||0)+(c.hero||0);if(c.win){d.win++;if(c.stars>2)d.s3=(d.s3||0)+1;if(c.daily)d.day=1}
 if(c.node!=null){first=c.win&&!(m.st[c.node]>0)?1:0;const old=m.st[c.node]||0;r=mul(prize(c.node),first?1:c.win?.4:.3*c.part);if(c.win&&c.stars>old){r.g+=60*(c.stars-old);m.st[c.node]=c.stars}}
 else{const i=Math.max(0,Math.min(NODES.length,cleared(s))-1),b=prize(i),k=GIFT[c.mode];const z={g:b.g,tk:b.tk,dl:b.dl,hl:b.hl,he:0};if(NODES[i].m!=c.mode){const k0=GIFT[NODES[i].m];if(k0!='he')z[k0]-=4+(i>>1);if(k!='he')z[k]+=4+(i>>1)}if(k=='he')z.he=6;
  if(c.daily){q=c.win?d.done?.4:1.5:.3*c.part;if(c.win)d.done=1}else q=c.win?.4+.02*Math.min(20,c.lv):.3*c.part;r=mul(z,q)}
 m.g+=r.g;for(const k of Object.keys(m.bk))m.bk[k]+=r[k];return{...r,first,join:join(s)}}
/* 오늘의 전장: 연 모드 가운데 하나 · 규칙도 날마다 */
const DR=[['gold','시작 골드 2배'],['atk','모든 병사 피해 +20%'],['shine','빛나는 받침 둘 더'],['loot','처치 골드 +35%']];
export function daily(s,t){const d=day(t),l=Object.keys(NAME).filter(m=>isOpen(s,m)),D=today(s,t),m=D.m=D.m||l[d*7%l.length],R=m=='wall'?['xp','능력 하나 더 고르고 시작']:m=='duel'?DR[0]:DR[d%4];return{m,k:R[0],say:R[1],done:D.done}}
/* 오늘 임무 셋 */
export const MIS=[[['한 판 이기기','win',1,{g:120,dl:5}],['세 판 이기기','win',3,{g:200,dl:7}],['별 셋으로 이기기','s3',1,{g:160,dl:6}]],
 [['병사 레벨 올리기','up',1,{g:120,tk:4}],['병사 30번 합치기','mrg',30,{g:140,tk:5}],['레벨 3번 올리기','up',3,{g:200,tk:6}]],
 [['몹 300마리 쓰러뜨리기','kill',300,{g:120,hl:4,he:3}],['오늘의 전장 이기기','day',1,{g:160,hl:4,he:4}],['싸움터에 영웅 부르기','hero',1,{g:160,hl:5,he:4}]]];
/* 날마다 묶음마다 하나씩: 처음 켠 날은 가장 쉬운 셋 · 영웅은 초원 5번 뒤부터 */
const pick=(s,d)=>s.n?[d%3,(d+(d/3|0))%3,cleared(s)<5?d%2:(d+(d/9|0)*2+1)%3]:[0,0,0];
export const mis=s=>today(s).q.map((q,i)=>MIS[i][q]);
/* 이번 주: 하루 임무를 채운 수 · 월요일에 새로 */
export const WEEK=[[5,{g:400,he:4}],[10,{g:800,tk:8,dl:12,he:6}],[15,{g:1200,tk:10,dl:16,hl:8,he:10}]];
const give=(s,r)=>{s.mt.g+=r.g||0;for(const q of Object.keys(s.mt.bk))s.mt.bk[q]+=r[q]||0;return r};
export function claimWeek(s,i){today(s);const w=s.mt.w;if(w.got[i]||w.c<WEEK[i][0])return null;w.got[i]=1;return give(s,WEEK[i][1])}
/* 별 상자 */
export const BOX=[[15,{g:500,he:10}],[30,{g:800,dl:15,he:15}],[45,{g:1200,tk:12,dl:20,he:20}],[60,{g:1600,tk:15,dl:25,he:25}],[75,{g:2000,tk:18,dl:30,hl:15,he:30}],[90,{g:3000,tk:25,dl:40,hl:20,he:40}],[105,{g:3600,tk:28,dl:44,hl:24,he:45}],[120,{g:4200,tk:32,dl:50,hl:28,he:50}],[135,{g:5000,tk:40,dl:60,hl:35,he:60}]];
export const boxOk=s=>s.mt.sb<BOX.length&&stars(s)>=BOX[s.mt.sb][0];
export function openBox(s){return boxOk(s)?give(s,BOX[s.mt.sb++][1]):null}
/* 훈련서 가게: 하루 한 번 */
export const SHOP={g:1500,n:12};export const canBuy=s=>!today(s).sh&&s.mt.g>=SHOP.g;
export function buy(s,k){if(!canBuy(s)||!['tk','dl','hl'].includes(k))return false;s.mt.g-=SHOP.g;s.mt.bk[k]+=SHOP.n;today(s).sh=1;return true}
export function claim(s,i){const d=today(s),[,k,n,r]=mis(s)[i];if(d.got[i]||(d[k]||0)<n)return null;d.got[i]=1;s.mt.w.c++;s.mt.g+=r.g;for(const q of Object.keys(s.mt.bk))s.mt.bk[q]+=r[q]||0;return r}
/* 성 금고: 자리를 비운 동안 골드 · 8시간까지 */
export const rate=s=>30+3*stars(s),HOURS=8;export const bank=(s,t=Date.now())=>Math.floor(Math.max(0,Math.min(HOURS,(t-s.mt.t)/36e5))*rate(s));
export function collect(s,t=Date.now()){const g=bank(s,t);if(g<=0)return 0;s.mt.g+=g;s.mt.t=t;return g}
/* 지금 키우면 가장 좋은 병사: 출전 병사 먼저, 레벨 낮은 순 */
export function best(s,deck){const l=KS.concat(HK).filter(k=>canUp(s,k));return l.sort((a,b)=>deck.includes(b)-deck.includes(a)||lv(s,a)-lv(s,b))[0]||null}
export const anyUp=s=>KS.concat(HK).some(k=>canUp(s,k)),anyGift=s=>mis(s).some((q,i)=>!s.mt.d.got[i]&&(today(s)[q[1]]||0)>=q[2])||WEEK.some((q,i)=>!s.mt.w.got[i]&&s.mt.w.c>=q[0]);
/* 합동 기술 도감: 싸움터에서 처음 켜면 1 · 상을 받으면 2 */
export const FIND={g:200,he:1};export const anyFind=s=>Object.values(s.cm||{}).includes(1);
export function claimFind(s,c){if(!s.cm||s.cm[c]!=1)return null;s.cm[c]=2;return give(s,FIND)}
/* 이번 주 끝없는 도전: 주마다 모드 하나(대전은 상대가 있어 뺌) · 버틴 웨이브마다 상자 · 월요일에 새로 */
const ENDR=[{g:300,dl:4},{g:500,tk:6,hl:4},{g:800,dl:10,he:6},{g:1200,tk:10,hl:8,he:10},{g:2000,dl:18,he:18}],ENDW={road:[8,13,18,24,32],ring:[10,15,20,25,30],maze:[8,12,16,20,25],lane:[8,14,20,28,36],wall:[4,7,10,14,20]};
export const ends=s=>ENDW[weekly(s).m].map((n,i)=>[n,ENDR[i]]);
/* 시작 세기: 14레벨쯤이면 12웨이브 안팎 */export const WK={road:3.6,ring:2.3,maze:1.9,lane:2,wall:1.8};
export function weekly(s){today(s);const w=s.mt.w,l=Object.keys(NAME).filter(m=>m!='duel'&&isOpen(s,m));if(!l.includes(w.m))w.m=l[w.n*3%l.length];return{m:w.m,n:w.n,best:w.e||0,got:w.eg||(w.eg=[]),top:s.eb||0}}
export function weekEnd(s,v){const q=weekly(s),up=v>q.best;if(up)s.mt.w.e=v;s.eb=Math.max(s.eb||0,v);return up}
export const endOk=(s,i)=>{const q=weekly(s);return q.best>=ends(s)[i][0]&&!q.got[i]},anyEnd=s=>ENDR.some((_,i)=>endOk(s,i));
export function claimEnd(s,i){if(!endOk(s,i))return null;s.mt.w.eg[i]=1;return give(s,ENDR[i])}
