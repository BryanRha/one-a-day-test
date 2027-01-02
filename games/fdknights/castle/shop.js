// 가게 규칙: 상품표 · 산 기록 · 왕의 패 · 하루 광고 횟수 · 이달의 행사. 화면은 shopview.js, 진짜 결제 · 광고는 pay.js
// 파는 것은 모습과 편의뿐. 힘(영웅 · 탑 · 보물 · 카드 · 레벨)은 팔지 않음. 근거 team/dev/tasks/261229-fdefense-dev/release/bm.md
// 산 기록은 게임 저장과 따로 fd.buy 에 둠: '처음부터'를 눌러도 남고, 저장 내보내기 글자에는 들어가지 않음
import*as K from'./camp.js?v=a3fcbd38';
const DAY=864e5,BK='fd.buy';
/* 값은 원. 진짜 결제사가 이어지면 그쪽 값을 보여 줌 */
export const ITEMS={first:{nm:'첫 깃발 꾸러미',won:1200,g:500,own:['f8','w8']},seal28:{nm:'왕의 패 28일',won:6000,days:28},seal:{nm:'왕의 패 평생',won:25000},ksea:{nm:'깊은 바다의 장군',won:6000,hero:'key'},kfire:{nm:'불새 궁수',won:6000,hero:'kite'},f2701:{nm:'첫눈 등불제 꾸러미',won:12000,g:4000,own:['f7','w7','s7','l7','k7']}};
/* 영웅 옷: 모습과 기술 빛깔만 바뀜 */export const MOONAT=15,SKINS={ksea:{h:'key',nm:'깊은 바다',at:'ksea',im:'h_ksea',sh:'sk_ksea',c:'#1f4f78',c2:'#7af0e0',face:[.43,.155,.42],mid:.43},kfire:{h:'kite',nm:'불새',at:'kfire',im:'h_kfire',sh:'sk_kfire',c:'#8a2f22',c2:'#ffb040',face:[.53,.175,.4],mid:.52},tmoon:{h:'tail',nm:'달빛 정원',at:'tmoon',im:'h_tmoon',sh:'sk_tmoon',c:'#5a3f7a',c2:'#d8c0ff',face:[.59,.215,.44],mid:.56,free:'하늘 계단 '+MOONAT+'층에 오르면'}};
/* 광고 자리마다 하루 횟수. 모두 합쳐 다섯 */export const ADS={win:2,re:1,mill:1,fort:1};
/* 행사: [여는 날, 닫는 날(다음 날 0시), 꾸미기 벌, 무료로 주는 것, 할 일]. 없는 달에는 행사도 꾸러미도 없음 */
export const EVENTS=[{id:'f2701',nm:'첫눈 등불제',from:[2027,0,1],to:[2027,2,1],set:7,free:'l7',pic:'ev_2701',de:'여섯 가지를 모두 하면 등불 장식을 드려요',T:[['win','싸움 이기기',15,0],['kill','적 쓰러뜨리기',1500,0],['mill','방앗간 골드 걷기',6,0],['raid','밤의 습격 막기',4,K.OPENAT.raid],['stair','하늘 계단 오르기',12,K.OPENAT.tower],['gate','큰 성 문 부수기',3,K.OPENAT.fort]]}];
/* ── 산 기록 ── */
let B=null,mem=0;const blank=()=>({v:1,own:{},from:0,until:0,due:0,gd:0,ad:{d:0,n:{}},log:[]}),ok=o=>!!o&&o.v==1&&!!o.own&&typeof o.own=='object';
export function load(m){mem=m;B=blank();if(!m)for(const k of[BK,BK+'.bak'])try{const o=JSON.parse(localStorage.getItem(k));if(ok(o)){B={...blank(),...o};break}}catch{}return B}
const keep=()=>{if(mem)return;try{const s=JSON.stringify(B);localStorage.setItem(BK,s);localStorage.setItem(BK+'.bak',s)}catch{}};
export const rec=()=>B||load(1),today=()=>K.dayOf(K.clock.f());
/* 날짜가 앞으로 갔을 때만 새 하루. 폰 시계를 하루 이틀 되돌려 횟수를 다시 채우지 못하게. 아주 먼 앞날이 적혀 있으면 시계가 틀렸던 것이라 풀어 줌 */const fresh=d=>{const t=today();return t>d||d>t+2};
export const has=id=>!!rec().own[id];
/* 왕의 패: 평생이거나, 산 때부터 28일 안 */export const pass=()=>{const t=K.clock.f();return has('seal')||rec().until>t&&t>=rec().from-DAY},passDays=()=>has('seal')?Infinity:pass()?Math.ceil((rec().until-K.clock.f())/DAY):0;
/* 지금 살 수 있나 */export const canBuy=id=>id=='seal28'?!has('seal')&&passDays()<=28:id=='f2701'?!has(id)&&event()?.id==id:!has(id);
/* 결제가 끝난 것을 적음. 골드는 due 에 두었다가 settle 에서 한 번만 */export function add(id,tx=''){const I=ITEMS[id],b=rec(),t=K.clock.f();if(!I||tx&&b.log.some(l=>l[3]==tx)||id!='seal28'&&b.own[id])return false;if(I.days){if(!pass())b.from=t;b.until=Math.max(b.until,t)+I.days*DAY}else b.own[id]=1;b.due+=I.g||0;b.log.push([id,t,I.won,tx]);keep();return true}
/* 산 꾸미기를 저장에 맞춤: 산 것은 넣고, 사지 않은 특별 꾸미기(7번부터)는 뺌 */
export function settle(G){const b=rec(),d=G.dc=G.dc&&typeof G.dc=='object'?G.dc:{},own=d.own||={},ok=new Set;for(const id in ITEMS)if(b.own[id])for(const k of ITEMS[id].own||[])ok.add(k);if(b.seal||has('seal')||b.from)ok.add('f9');for(const e of EVENTS)if((G.evf||{})[e.id])ok.add(e.free);for(const k in own)if(+k.slice(1)>=7&&!ok.has(k))delete own[k];for(const k of ok)own[k]=1;const g=b.due;if(g>0){G.g+=g;b.due=0}return g}
/* settle 로 골드를 넣고 게임 저장까지 끝난 뒤에 부름 */export const settled=()=>keep();
/* ── 영웅 옷 ── */
export const hasSkin=(G,k)=>k=='tmoon'?(G.tb||0)>=MOONAT:has(k),worn=(G,h)=>{const k=(G.sk||{})[h];return k&&SKINS[k]&&SKINS[k].h==h&&hasSkin(G,k)?k:null},skinOf=h=>Object.keys(SKINS).find(k=>SKINS[k].h==h);
/* ── 광고 횟수 · 매일 골드 ── */
export const adLeft=s=>{const a=rec().ad;return ADS[s]-(fresh(a.d)?0:a.n[s]||0)};
export function adUse(s){if(adLeft(s)<1)return false;const a=rec().ad;if(fresh(a.d)){a.d=today();a.n={}}a.n[s]=(a.n[s]||0)+1;keep();return true}
/* 방앗간 세 시간 치 */export const daily=G=>Math.round(K.rate(G)*3/10)*10,dailyOn=()=>pass()&&fresh(rec().gd);
export function takeDaily(G){if(!dailyOn())return 0;const v=daily(G);G.g+=v;rec().gd=today();keep();return v}
/* ── 이달의 행사 ── */
export function event(t=K.clock.f()){return EVENTS.find(e=>t>=+new Date(...e.from)&&t<+new Date(...e.to))||null}
export const eventLeft=()=>{const e=event();return e?Math.ceil((+new Date(...e.to)-K.clock.f())/DAY):0};
export function evState(G){const e=event();if(!e)return null;if(!G.ev||G.ev.id!=e.id)G.ev={id:e.id,n:{},got:{}};return G.ev}
export function evAdd(G,k,n=1){const s=evState(G);if(s)s.n[k]=(s.n[k]||0)+n}
export const evReward=G=>Math.round(K.rate(G)*1.5/10)*10,evDone=(G,t)=>((G.ev||{}).n||{})[t[0]]>=t[2],evLit=G=>{const e=event(),s=evState(G);return e?e.T.filter(t=>s.got[t[0]]).length:0};
/* 다 한 일의 골드를 받음. 마지막 등불이면 무료 꾸미기까지. 결과 0 · 1 · 2 */export function evTake(G,i){const e=event(),s=evState(G),t=e&&e.T[i];if(!t||s.got[t[0]]||!evDone(G,t))return 0;s.got[t[0]]=1;G.g+=evReward(G);if(evLit(G)<e.T.length)return 1;(G.evf||={})[e.id]=1;settle(G);return 2}
export const evDot=G=>{const e=event(),s=evState(G);return!!e&&(!s.o||e.T.some(t=>evDone(G,t)&&!s.got[t[0]]))};
