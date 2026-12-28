// 판 밖 규칙: 원정길 · 병사 레벨 · 상 · 매일 할 것 (화면 없음 · 숫자는 여기서만 고침)
import {KS,HK,ROLE} from './rules.js?v=4dddbdc306';
/* 레벨마다 +6% · 특성은 10레벨 */
export const STEP=.06,TRAIT_AT=10,TOP=60,power=l=>1+STEP*(l-1);
/* m 모드 · w 웨이브 수 · e 이 칸만의 세기 · r 권장 레벨 · map 길목에서 쓰는 맵 */
export const NODES=[
 {m:'road',map:0,w:4,e:.75,r:1},{m:'road',map:1,w:8,e:1.05,r:1},{m:'lane',w:10,gold:2,e:.4,r:2},{m:'road',map:2,w:8,e:1.9,r:3},{m:'ring',w:10,e:1.7,r:3},
 {m:'maze',w:10,e:.85,r:4},{m:'wall',w:8,e:.95,r:4},{m:'duel',e:1,r:5},{m:'road',map:4,w:12,e:1.45,r:5},{m:'ring',w:20,e:1.05,r:6},
 {m:'lane',w:12,gold:2,e:.5,r:6},{m:'maze',w:15,e:.86,r:7},{m:'duel',lv:4,e:1,r:7},{m:'wall',w:12,e:.8,r:8},{m:'road',map:1,w:12,e:2.2,r:8}];
export const ZONE='초원',NAME={road:'길목',ring:'순환',duel:'대전',maze:'미로',lane:'다섯 줄',wall:'성벽'};
export const REC={road:'best',ring:'rbest',duel:'dbest',maze:'mbest',lane:'lbest',wall:'wbest'};
export const GIFT={road:'tk',maze:'tk',ring:'dl',duel:'dl',lane:'hl',wall:'he'},BOOK={tk:'방패 훈련서',dl:'칼 훈련서',hl:'잎 훈련서',he:'영웅 결정'};
export const bookOf=k=>HK.includes(k)?'he':{tank:'tk',deal:'dl',heal:'hl'}[ROLE[k]];
/* 별 셋 조건 */
export const STAR={road:['성문을 지키기','목숨 60% 남기기','목숨 90% 남기기'],maze:['성문을 지키기','목숨 60% 남기기','목숨 90% 남기기'],lane:['다섯 줄을 지키기','하트 셋 남기기','하트를 잃지 않기'],duel:['상대를 이기기','하트 둘 남기기','하트를 잃지 않기'],ring:['끝까지 버티기','몹 90마리를 넘기지 않기','몹 75마리를 넘기지 않기'],wall:['성벽을 지키기','성벽 40% 남기기','성벽 75% 남기기']};
/* S = 끝난 판 · full = 처음 목숨 */
export function starsOf(m,S,full){if(!S.win)return 0;const v=m=='ring'?(S.peak<=75?1:S.peak<=90?.7:0):m=='wall'?(S.wh/S.wm>=.75?1:S.wh/S.wm>=.4?.7:0):S.life/full,a=m=='lane'?.6:m=='duel'?.66:.6,b=m=='lane'||m=='duel'?1:.9;return m=='ring'||m=='wall'?v>=1?3:v>=.7?2:1:v>=b?3:v>=a?2:1}
/* 특성: 병사마다 둘 중 하나 */
export const TR={hp:['두꺼운 갑옷','체력 +40%'],fast:['빠른 손','공격 속도 +15%'],first:['첫 타','멀쩡한 적에게 피해 3배'],last:['마무리','체력 30% 아래인 적에게 피해 2배'],crit:['치명타','여섯에 한 번 피해 3배'],boss:['대장 사냥','보스에게 피해 +50%'],stun:['약점 노리기','기절한 적에게 피해 +60%'],far:['긴 팔','사거리 +15%'],heal:['깊은 치유','회복 +35%']};
export const PAIR={bear:['hp','stun'],turtle:['hp','fast'],cb:['crit','boss'],lion:['first','far'],bull:['fast','last'],eagle:['far','crit'],fox:['last','first'],stag:['heal','far'],rabbit:['fast','far'],dragon:['last','crit'],phoenix:['heal','fast'],tortoise:['hp','stun'],kirin:['boss','first']};
/* 저장 */
export const day=(t=Date.now())=>Math.floor((t+9*36e5)/864e5);
export function init(s){const m=s.mt=s.mt||{};m.st=m.st||[];m.lv=m.lv||{};m.tr=m.tr||{};m.bk={tk:0,dl:0,hl:0,he:0,...m.bk};if(m.g==null)m.g=s.n?600:0;m.t=m.t||Date.now();today(s);return m}
export function today(s,t){const m=s.mt,d=day(t);if(!m.d||m.d.n!=d)m.d={n:d,win:0,up:0,kill:0,got:[0,0,0],done:0};return m.d}
export const lv=(s,k)=>s.mt.lv[k]||1,trait=(s,k)=>lv(s,k)>=TRAIT_AT?PAIR[k][s.mt.tr[k]||0]:null;
export const cost=(s,k)=>{const l=lv(s,k);return HK.includes(k)?{b:'he',n:l,g:100*l}:{b:bookOf(k),n:2+l,g:40+30*l}};
export const canUp=(s,k)=>{const c=cost(s,k);return lv(s,k)<TOP&&s.mt.bk[c.b]>=c.n&&s.mt.g>=c.g};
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
export function award(s,c){const m=s.mt,d=today(s);let r,q,first=0;d.kill+=c.kill;if(c.win)d.win++;
 if(c.node!=null){first=c.win&&!(m.st[c.node]>0)?1:0;const old=m.st[c.node]||0;r=mul(prize(c.node),first?1:c.win?.4:.3*c.part);if(c.win&&c.stars>old){r.g+=60*(c.stars-old);m.st[c.node]=c.stars}}
 else{const i=Math.max(0,Math.min(NODES.length,cleared(s))-1),b=prize(i),k=GIFT[c.mode];const z={g:b.g,tk:b.tk,dl:b.dl,hl:b.hl,he:0};if(NODES[i].m!=c.mode){const k0=GIFT[NODES[i].m];if(k0!='he')z[k0]-=4+(i>>1);if(k!='he')z[k]+=4+(i>>1)}if(k=='he')z.he=6;
  if(c.daily){q=c.win?d.done?.4:1.5:.3*c.part;if(c.win)d.done=1}else q=c.win?.4+.02*Math.min(20,c.lv):.3*c.part;r=mul(z,q)}
 m.g+=r.g;for(const k of Object.keys(m.bk))m.bk[k]+=r[k];return{...r,first}}
/* 오늘의 전장: 연 모드 가운데 하나 · 규칙도 날마다 */
const DR=[['gold','시작 골드 2배'],['atk','모든 병사 피해 +20%'],['shine','빛나는 받침 둘 더'],['loot','처치 골드 +35%']];
export function daily(s,t){const d=day(t),l=Object.keys(NAME).filter(m=>isOpen(s,m)),D=today(s,t),m=D.m=D.m||l[d*7%l.length],R=m=='wall'?['xp','능력 하나 더 고르고 시작']:m=='duel'?DR[0]:DR[d%4];return{m,k:R[0],say:R[1],done:D.done}}
/* 오늘 임무 셋 */
export const MIS=[['한 판 이기기','win',1,{g:120,dl:5}],['병사 레벨 올리기','up',1,{g:120,tk:4}],['몹 300마리 쓰러뜨리기','kill',300,{g:120,hl:4,he:3}]];
export function claim(s,i){const d=today(s),[,k,n,r]=MIS[i];if(d.got[i]||d[k]<n)return null;d.got[i]=1;s.mt.g+=r.g;for(const q of Object.keys(s.mt.bk))s.mt.bk[q]+=r[q]||0;return r}
/* 성 금고: 자리를 비운 동안 골드 · 8시간까지 */
export const rate=s=>30+3*stars(s),HOURS=8;export const bank=(s,t=Date.now())=>Math.floor(Math.max(0,Math.min(HOURS,(t-s.mt.t)/36e5))*rate(s));
export function collect(s,t=Date.now()){const g=bank(s,t);if(g<=0)return 0;s.mt.g+=g;s.mt.t=t;return g}
/* 지금 키우면 가장 좋은 병사: 출전 병사 먼저, 레벨 낮은 순 */
export function best(s,deck){const l=KS.concat(HK).filter(k=>canUp(s,k));return l.sort((a,b)=>deck.includes(b)-deck.includes(a)||lv(s,a)-lv(s,b))[0]||null}
export const anyUp=s=>KS.concat(HK).some(k=>canUp(s,k)),anyGift=s=>MIS.some((q,i)=>!s.mt.d.got[i]&&today(s)[q[1]]>=q[2]);
