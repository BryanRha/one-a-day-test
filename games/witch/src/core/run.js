// 한 판 시뮬레이션 — 화면과 무관한 순수 로직 (브라우저·Node 공용, 봇 밸런싱에 사용)
// 좌표: 가로 1080, 세로 H(기본 1920). 마녀는 아래쪽 고정 높이에서 좌우로만 움직인다.
// 화면 쪽은 매 프레임 sim.step(dt) 후 sim.s(상태)와 sim.events(사건)를 읽어 그린다.

export const W = 1080;
export const LANES = 6;                // 한 줄 6칸 (2026-12-03 테스터 시트 4 — 예전 5칸)
export const LANE_W = W / LANES;
// 판정 상자 (그림 = 판정 · 그림을 줄인 만큼 같이 줄임 — 마녀 420→340px · 몬스터 245→200px)
//   pr 마녀 반지름 · ex/ey 몬스터 → 마녀 · bx/by 내 탄 → 몬스터 · mx/my 별똥별 → 마녀
export const HIT = { pr: 30, ex: 52, ey: 56, bx: 80, by: 64, mx: 52, my: 82 };
// 판 중 마법탄 (테스터 시트 2): 마법 구슬을 먹으면 15초 동안 바뀜 · 같은 종류 = Lv 업(최대 3) · 다른 종류로 바꿔도 Lv 유지
export const SHOTS = ['fan', 'lance', 'moth', 'bloom'];
export const SHOT_TIME = 15;
export const SHOT_MAX = 3;
/* 구슬 색(종류) — 테스터 시트 2차 9번(12-09): 시간으로 저절로 바뀌던 것(1.4초) → 마녀가 쏘아 맞힐 때마다 다음 종류로 바뀜 · 먹는 순간의 종류가 됨
   ORB_HIT_CD 한 번 바뀐 뒤 이만큼은 탄이 그냥 지나감(계속 쏘아도 휙휙 넘어가지 않게) · ORB_LOCK 마녀 위 이 거리(px) 안으로 내려오면 색이 굳음(먹으러 가는 동안 안 바뀜) */
export const ORB_HIT_CD = 0.45, ORB_LOCK = 520;
export const orbKind = d => SHOTS[(d.k0 + (d.n || 0)) % SHOTS.length];
export const orbLocked = (d, p) => d.pulled || d.y > p.y - ORB_LOCK;
// 출현 패턴: [이름, 나오기 시작하는 거리(m), 비중] — 처음 250m 는 기본 벽만 (뚫는 법 익히기)
export const PATTERNS = [['wall', 0, 4], ['column', 250, 1.2], ['v', 350, 1.4], ['stair', 550, 1.3], ['split', 750, 1.1], ['hole', 950, 1], ['sweep', 1150, 1], ['double', 3200, 0.9]];
export const PX_PER_M = 20;            // 스크롤 20px = 1m
export const ZONE_EVERY = 2000;        // m (배경 구간)

// ══ 원작 곡선 (2026-12-08 고도화 · team/dev/tasks/261208-witch-upgrade/intent.md) ══════════════════════
//   근거: team/dev/tasks/261208-dragonflight-spec/evidence/public_numbers.md (공개 공략 자료를 우리 말로 요약한 것)
//   [원작] = 공개 자료 숫자 그대로 · [추정] = 공개 자료에 없어 아래 앵커로 맞춘 값 → 계측값이 생기면 이 절만 바꾸면 됨
//   앵커(원작 규칙 · tools/pattern_check.js 가 숫자로 검사):
//     ① 무기 Lv2~3 이면 1등급 한 방  ② 무기 최대(Lv50)면 7등급(17,500m)을 한 칸에 머물며 '아슬아슬' 잡음
//     ③ 8등급 두 줄 연속(한 칸)은 마녀 혼자 못 뚫고, 고양이 둘이 같이 쏘면 뚫림
//   예전(v1.12.1)은 '기본 체력 1+거리/380 × 종류 배수'로 끝없이 단단해졌음 → 이제 체력은 등급마다 고정, 어려움은 '새 등급이 열리는 순간'에 옴
export const GRADES = [
  /* kind 그림 · at 처음 나오는 거리 m [원작] · hp 체력 [추정 — 앞쪽은 약 2.8배 · 뒤쪽은 약 2.2배씩] · pts 처치 점수 [원작] · coin 떨구는 코인 수 [추정] · name 이름 */
  { kind: 'bat', at: 0, hp: 1.1, pts: 50, coin: 1, name: '꼬마 박쥐' },          /* 앵커 ①: Lv1 공격 1.0 · Lv2 1.06 = 두 방 · Lv3 1.13 = 한 방 */
  { kind: 'ghost', at: 250, hp: 3.0, pts: 100, coin: 1, name: '장난꾸러기 유령' },
  { kind: 'pumpkin', at: 1500, hp: 8.5, pts: 150, coin: 2, name: '호박 박쥐' },
  { kind: 'crow', at: 3200, hp: 19, pts: 200, coin: 2, name: '밤까마귀' },
  { kind: 'golem', at: 5750, hp: 42, pts: 250, coin: 3, name: '돌 골렘' },
  { kind: 'frost', at: 9800, hp: 92, pts: 300, coin: 3, name: '서리 설인' },
  { kind: 'blaze', at: 17500, hp: 210, pts: 350, coin: 4, name: '불꽃 도깨비' },  /* 앵커 ②: Lv50 초당 271 × 줄 사이 0.85초 = 230 ≥ 210 (1.09배 — 아슬아슬) */
  { kind: 'knight', at: 35000, hp: 315, pts: 400, coin: 4, name: '강철 올빼미' }, /* 앵커 ③: 두 줄 연속 630 ÷ 1.7초 = 초당 375 > Lv50 271 (혼자 못 뚫음 · 고양이 둘(Lv20)과 559 면 뚫림) */
  /* 8등급 뒤 '강화' 5종 [원작: 5종이 있다는 것만 · 거리 · 체력 · 점수 추정] — 4~8등급 그림을 붉게 다시 칠함 */
  { kind: 'crowX', at: 42500, hp: 380, pts: 450, coin: 5, name: '핏빛 까마귀', base: 'crow' },
  { kind: 'golemX', at: 50000, hp: 450, pts: 500, coin: 5, name: '용암 골렘', base: 'golem' },
  { kind: 'frostX', at: 57500, hp: 540, pts: 550, coin: 6, name: '검은 설인', base: 'frost' },
  { kind: 'blazeX', at: 65000, hp: 650, pts: 600, coin: 6, name: '지옥불 도깨비', base: 'blaze' },
  { kind: 'knightX', at: 72500, hp: 780, pts: 650, coin: 6, name: '흑철 올빼미', base: 'knight' },
];
export const GRADE_OF = Object.fromEntries(GRADES.map((g, i) => [g.kind, i]));
/* 지금 거리에서 열린 가장 높은 등급 (0부터) */
export const topGrade = d => { let g = 0; while (g + 1 < GRADES.length && d >= GRADES[g + 1].at) g++; return g; };

/* 기준 속도 (px/초) [추정 · v1.12.1 그대로]: 380 → 3,000m 뒤로 천천히 최대 약 1,180 */
export const HARD_FROM = 3000;
const after = (d, k) => (d <= HARD_FROM ? 0 : 1 - Math.exp(-(d - HARD_FROM) / k));
export const speedAt = d => 380 + 560 * (1 - Math.exp(-d / 4200)) + 240 * after(d, 3500);
export const START_SPEED = 380;                 /* 보스전 동안은 시작 속도로 느려짐 [원작 규칙] */
/* 줄 사이 간격: 3,000m 뒤로 1 → 0.82 (줄이 빽빽해짐) [추정 · v1.12.1 그대로] */
export const density = d => 1 - 0.18 * after(d, 4000);
export const rowGapPx = (d, speed) => (560 + speed * 0.55) * density(d);
export const REVIVE_INV = 3;                    // 이어하기 무적 (초)

/* 마녀 힘 [추정]: 초당 피해가 레벨마다 7.45% 씩 늘어 Lv1 초당 8 → Lv10 15 → Lv20 31 → Lv30 64 → Lv50 271 (약 34배)
   발사 간격은 예전처럼 0.125초 → Lv30 0.09초 → Lv50 0.08초 (한 발 공격 = 초당 피해 × 간격)
   원작 무기 Lv당 공격력은 공개 자료에 없음 → 앵커 ① ② ③ 이 함께 맞는 기울기 · 등급 하나(2.4배)를 넘으려면 약 12레벨
   예전(v1.12.1): 레벨당 +12% 직선(Lv30 초당 50) — Lv1~30 은 비슷하고 그 뒤가 가팔라짐 */
export const WITCH_MAX_LV = 50;
export const DPS_GROW = 1.0745;
const gapOf = L => (L <= 30 ? Math.max(0.09, 0.125 - 0.0012 * (L - 1)) : 0.09 - 0.0005 * (L - 30));
export const witchDps = lv => 8 * Math.pow(DPS_GROW, Math.max(1, Math.min(WITCH_MAX_LV, lv)) - 1);
export const witchPower = lv => {
  const L = Math.max(1, Math.min(WITCH_MAX_LV, lv));
  return { dmg: witchDps(L) * gapOf(L), fireGap: gapOf(L) };
};
/* 그 거리에 보통 오는 성장 단계 [추정]: 0~2,000m Lv1 → 4,000m Lv10 → 6,500m Lv20 → 10,000m Lv30 → 14,000m Lv40 → 18,000m Lv50
   (원작: 최대 무기 = 7등급 17,500m · 최종 보스 18,000m 를 '1회차 끝'으로 맞춤) — 약한 칸 · 보스 체력의 기준 */
const REF = [[0, 1], [2000, 1], [4000, 10], [6500, 20], [10000, 30], [14000, 40], [18000, 50]];
export const refLevel = d => {
  for (let i = 1; i < REF.length; i++) if (d <= REF[i][0]) { const [a, la] = REF[i - 1], [b, lb] = REF[i]; return Math.round(la + (lb - la) * (d - a) / (b - a)); }
  return WITCH_MAX_LV;
};
/* 약한 칸이 가질 수 있는 체력 한도: 그 거리 성장 단계의 마녀 한 칸 화력만으로(고양이 · 구슬 · 아이템 없이)
   줄 사이 시간에서 앞 줄이 마녀를 지나가고 옆 칸으로 옮기는 0.35초(SWITCH_T)를 뺀 동안 × 0.75 (여유 — 두 줄 붙음 · 실수 몫) 안에 뚫림
   → 레벨별 '벽'(약한 칸도 못 뚫는 거리, 봇 · 실수 없이): Lv1 3,200 · Lv5 5,150 · Lv10 7,750 · Lv20 9,850 · Lv30 13,000 · Lv40 17,500 · Lv45~ 없음 */
export const WEAK_MARGIN = 0.75, SWITCH_T = 0.35;
export const rowTime = d => { const v = speedAt(d); return rowGapPx(d, v) / v; };
export function weakCap(d) { return witchDps(refLevel(d)) * (rowTime(d) - SWITCH_T) * WEAK_MARGIN; }
/* 한 줄에 반드시 있는 '가장 약한 칸' 등급 [원작 규칙: 아무리 멀리 가도 한 칸] = 새 등급 바로 아래, 단 weakCap 안으로
   한 판 안에서 뒤로 가며 약해지지 않게(경계에서 들쭉날쭉 방지) 50m 단위로 앞쪽 최댓값을 씀 */
const WEAK_T = [];
function weakRaw(d) { let g = Math.max(0, topGrade(d) - 1); const cap = weakCap(d); while (g > 0 && GRADES[g].hp > cap) g--; return g; }
export function weakGrade(d) {
  const i = Math.max(0, Math.floor(d / 50));
  while (WEAK_T.length <= i) { const k = WEAK_T.length; WEAK_T.push(Math.max(k ? WEAK_T[k - 1] : 0, weakRaw(k * 50))); }
  return WEAK_T[i];
}
/* 줄의 나머지 칸: 새 등급(G) 또는 그 아래(G-1) · 새 등급이 열린 직후엔 드물게 → 다음 등급이 열릴 무렵엔 대부분 [추정] */
export function strongGrade(d, r) {
  const G = topGrade(d);
  if (G === 0) return 0;
  const a = GRADES[G].at, b = GRADES[G + 1] ? GRADES[G + 1].at : a * 1.5;
  const f = Math.min(1, (d - a) / (b - a)), p = 0.3 + 0.55 * f;
  return r < p ? G : G - 1;
}

// 보스 [원작 규칙]: 일정 거리마다 · 첫 보스는 가장 쉬운 것 · 6번째는 정예 보스(전용 음악) · 9마리 뒤 '밤의 성' → 2마리 더 → 최종 보스(1회차 끝)
export const BOSS_EVERY = 1500;                 /* m [추정 — 원작 간격은 공개 자료에 없음 · 12번째(최종)가 18,000m = 7등급 열린 직후가 되게] */
export const BOSS_CYCLE = 12;
export const BOSS_SEQ = ['ghostship', 'moonrabbit', 'rival', 'ghostship', 'moonrabbit', 'elite', 'rival', 'ghostship', 'moonrabbit', 'rival', 'moonrabbit', 'final'];
export const CASTLE_AFTER = 9;                  /* 9번째 보스 뒤 '밤의 성' 구역 */
export const BOSS_SEC = 16;                     /* 보스 체력 = 그 거리 성장 단계의 (마녀 + 고양이) 초당 피해 × 16초 [추정 · 보통 성장이면 A 랭크] */
export const BOSS_LIMIT = { normal: 40, final: 60 };
export const bossPlan = n => {              /* n: 1부터 · lap: 회차 (0 = 첫 회차) */
  const i = (n - 1) % BOSS_CYCLE, lap = Math.floor((n - 1) / BOSS_CYCLE), type = BOSS_SEQ[i];
  const mul = (i === 0 ? 0.75 : 1) * (type === 'elite' ? 1.4 : type === 'final' ? 3 : 1) * (1 + 0.25 * lap);
  return { type, lap, idx: i + 1, mul, limit: type === 'final' ? BOSS_LIMIT.final : BOSS_LIMIT.normal };
};
export const bossHp = (n, d) => Math.round(BOSS_SEC * witchDps(refLevel(d)) * 1.5 * bossPlan(n).mul);
/* 보스 세기: hard 탄 속도 · 간격 배율 · more 탄 수 추가 (v1.12.1 그대로 · 회차가 오르면 조금씩 더) */
export const bossHard = lvl => {
  const lap = Math.floor((lvl - 1) / BOSS_CYCLE), k = (lvl - 1) % BOSS_CYCLE + 1;
  const b = k <= 3 ? { hard: 0.78 + 0.11 * (k - 1), more: k - 1 } : { hard: Math.min(1.3, 1 + 0.05 * (k - 3)), more: Math.min(3, 2 + Math.floor((k - 3) / 3)) };
  return { hard: Math.min(1.45, b.hard + 0.05 * lap), more: b.more };
};
/* [조정] 달토끼 떡방아(마녀 둘레에 떨어지는 표식 = 지뢰) 개수 — 테스터 시트 2차 10번(12-09) '두 번째 보스가 세 · 네 번째보다 훨씬 어려움'
   그 판에서 달토끼가 처음 나올 때 1개 → 다시 나올 때마다 +1 · 최대 4 (회차가 넘어가도 이어서 셈) · 2단계(체력 절반)도 개수는 같고 간격만 빨라짐
   예전: 두 번째 보스부터 3개 · 2단계 4개 (정예 · 최종 보스의 떡방아는 그대로) */
export const MOCHI = { first: 1, step: 1, max: 4 };
const MOCHI_PER_LAP = BOSS_SEQ.filter(t => t === 'moonrabbit').length;
export const mochiCount = lvl => {
  const i = (lvl - 1) % BOSS_CYCLE, lap = Math.floor((lvl - 1) / BOSS_CYCLE);
  const k = lap * MOCHI_PER_LAP + BOSS_SEQ.slice(0, i + 1).filter(t => t === 'moonrabbit').length;   /* 이 판에서 몇 번째 달토끼인가 (1부터) */
  return Math.min(MOCHI.max, MOCHI.first + MOCHI.step * Math.max(0, k - 1));
};
/* 보스 처치 시간 등급 [원작]: 1~5초 SSS +300% · 6~10 SS +200% · 11~15 S +150% · 16~20 A +100% · 21~25 B +50% · 26~30 C +20% · 그 뒤 D · 놓치면 50%
   보스전 중 맞으면(보호막 깨짐 · 이어하기) 2번에 1단계 내려감 */
export const RANKS = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D'];
export const RANK_MULT = { SSS: 4, SS: 3, S: 2.5, A: 2, B: 1.5, C: 1.2, D: 1, X: 0.5 };
export const rankOf = (t, hits = 0) => RANKS[Math.min(RANKS.length - 1, Math.max(0, Math.ceil(t / 5) - 1) + Math.floor(hits / 2))];

// 점수 [원작 규칙]: 거리 + 사냥 + 보스 · 가까이서 잡을수록 ×2 / ×3 / ×5 · 한 줄 전부 잡으면 그 줄 점수의 2배 더
export const CLOSE = [[330, 5], [620, 3], [950, 2]];   /* 마녀와 세로 거리(px) 안이면 배율 [추정 — 원작은 '가까울수록'만] */
export const closeMult = dy => { for (const [r, m] of CLOSE) if (dy < r) return m; return 1; };
export const RUN_COIN_CAP = 15000;             /* 판당 코인 상한 [원작 15,000] */
export const RUN_GEM_CAP = 20;                 /* 판당 별가루 상한 (별가루 = 원어데이 골드 값 · 사업: 무료 지급 과다 막음) · 넘치면 코인 10 */
/* 보석(코인 묶음) [원작: 동전 1 · 보석 10/20/30 · 멀리 갈수록 비싼 보석]: 처치마다 확률 · 값은 거리에 따라 */
export const JEWEL_P = 0.025;
export const jewelValue = (d, r) => { const k = Math.min(1, d / 15000); return r < 0.75 - 0.45 * k ? 10 : r < 0.97 - 0.27 * k ? 20 : 30; };

// 판 중 아이템 [원작]: 10초 (혜성 대시 1.5초 · 끝나면 충격파로 화면 정리) · 능력 강화 한 단계마다 +1초(대시 +0.15초) → 8단계 18초 / 2.7초
//   같은 아이템은 효과 중엔 다시 안 나옴
export const ITEMS = ['twin', 'magnet', 'star', 'dash'];
export const ITEM_BASE = { twin: 10, magnet: 10, star: 10, dash: 1.5 };
export const ITEM_STEP = { twin: 1, magnet: 1, star: 1, dash: 0.15, orb: 1 };
export const SKILL_MAX = 8;
export const itemTimes = (sk = {}) => Object.fromEntries(ITEMS.map(k => [k, ITEM_BASE[k] + ITEM_STEP[k] * Math.min(SKILL_MAX, sk[k] || 0)]));
export const BOSSES = ['ghostship', 'moonrabbit', 'rival', 'elite', 'final'];

// 별똥별 [원작]: 조준선 → 떨어짐 · 변형 = 세 발 동시(줄은 계속 옴) · 가짜(부딪혀도 무해 — 우리는 '행운의 별똥별': 닿으면 코인) · 소나기(이때 줄 멈춤) · 보스전 중엔 없음
export const METEOR = { triple: [2500, 0.2], fake: [1200, 0.15], rainFrom: 4000, rainEvery: [2600, 3600], rainDur: 4.2, rainStep: 0.3, rainShift: 1.4, warn: 1.0, rainWarn: 0.8 };

// 마녀: 마법 속성 · 고유 능력
export const WITCHES = {
  luna: { element: 'star', passive: 'coin10' },
  pia: { element: 'fire', passive: 'splash' },
  ciel: { element: 'ice', passive: 'freeze' },
  volt: { element: 'bolt', passive: 'chain' },
};
// 고양이 능력 (역할별)
export const CATS = {
  cheese: { role: 'attack', shot: 'furball' }, tuxedo: { role: 'attack', shot: 'furball' }, tabby: { role: 'attack', shot: 'furball' }, calico: { role: 'attack', shot: 'furball' },
  russian: { role: 'support', ability: 'magnet' }, persian: { role: 'support', ability: 'shield' }, munchkin: { role: 'support', ability: 'coin' }, ragdoll: { role: 'support', ability: 'shield' },
  mainecoon: { role: 'explore', ability: 'treat' }, siamese: { role: 'explore', ability: 'treat' }, scottish: { role: 'explore', ability: 'treat' }, sphynx: { role: 'explore', ability: 'treat' },
};

/* 등급이 아닌 특수 칸 [원작 규칙]: 폭탄 적(체력 2등급 · 잡으면 같은 줄 연쇄 폭발) · 보물 상자(한 대에 터짐 · 부딪히면 추락) · 정예(드묾 · 점수 10,000 · 수정)
   그림: firebat · chest 원화 · 정예는 6~8등급 원화를 금빛으로 다시 칠함(Boot) · skull 보스 졸개 */
export const SPECIAL = {
  firebat: { special: 'explode', pts: 100, coin: 1 }, chest: { special: 'chest', pts: 300, coin: 0 },
  eliteFire: { special: 'elite', pts: 10000, coin: 5 }, eliteIce: { special: 'elite', pts: 10000, coin: 5 }, eliteSteel: { special: 'elite', pts: 10000, coin: 5 },
  skull: { pts: 50, coin: 1 },
};
const ELITES = ['eliteFire', 'eliteIce', 'eliteSteel'];
/* [조정] 폭탄 적(화염 박쥐 · 잡으면 같은 줄이 다 터짐) 나오는 비율 — 테스터 시트 2차 11번 · 9번(12-09) '세 번째 보스 뒤 빈칸 없는 줄이 너무 잦음 · 초반의 다 터지는 몹이 중반에 안 보임'
   from 이 거리부터 · 벽마다 p 확률 (예전 그대로 9%) → mid(세 번째 보스 무렵)부터는 pMid 확률 + '벽 every 개 안에 꼭 한 번'(정해진 비율 — 운이 나빠 오래 안 나오는 일 없음)
   예전: 처음부터 끝까지 벽마다 9% — 4.5km 뒤 화염몹 없이 이어진 줄 최대 약 80줄 (tools/sheet2_check.js) */
export const FIREBAT = { from: 150, p: 0.09, mid: 4500, pMid: 0.2, every: 5 };

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Run {
  // opts: { seed, H, witch, witchLevel, cats: [{id, level}], boosters: {dash, shield}, adoptTarget, giftShield, startShot, skills: {twin, magnet, star, dash, orb} }
  //   giftShield: 응원 선물 보호막 — 이 거리(m)까지만 유지 (못 쓰고 지나가면 조용히 사라짐)
  //   startShot: 출발 마법 구슬로 고른 마법탄 종류 (Lv1 · 20초)
  //   skills: 마법 연구(능력 5종 × 8단계) — 아이템 · 마법탄 지속 시간
  constructor(opts = {}) {
    this.R = rng(opts.seed ?? 1);
    const H = opts.H || 1920;
    const wl = opts.witchLevel || 1;
    const witch = WITCHES[opts.witch || 'luna'];
    const sk = opts.skills || {};
    const shotTime = SHOT_TIME + ITEM_STEP.orb * Math.min(SKILL_MAX, sk.orb || 0);
    this.s = {
      H, t: 0, dist: 0, speed: START_SPEED, score: 0, coins: 0, gems: 0, treats: 0, paws: 0, crystals: 0, kills: 0,
      status: 'play', revived: 0, nextId: 1, zone: 0,
      witch: opts.witch || 'luna', element: witch.element, passive: witch.passive,
      level: wl, ...witchPower(wl), fireT: 0, shotCount: 0,
      player: { x: W / 2, y: H - 470, tx: W / 2, r: HIT.pr, shield: (opts.boosters && opts.boosters.shield) || opts.giftShield ? 1 : 0, inv: 0 },
      items: { twin: 0, magnet: 0, star: 0, dash: (opts.boosters && opts.boosters.dash) ? 4 : 0 }, itemTime: itemTimes(sk), shotTime,
      cats: (opts.cats || []).filter(Boolean).map((c, i) => ({ ...c, ...CATS[c.id], side: i ? 1 : -1, t: 0, lv: c.level || 1 })),
      bullets: [], enemies: [], drops: [], meteors: [], ebullets: [], marks: [],
      giftUntil: opts.giftShield || 0,
      shot: SHOTS.includes(opts.startShot) ? { kind: opts.startShot, lv: 1, t: shotTime + 5 } : null, orbs: 0, nextOrb: 350, lastPat: '', pats: {}, noFire: 0,
      boss: null, bossCount: 0, nextBoss: BOSS_EVERY, rowY: 0, nextMeteor: 500,
      adoptTarget: opts.adoptTarget || null,
      /* 2026-12-08 고도화: 점수 내역 · 등급 · 한 줄 전멸 · 보스 등급 · 성 · 별똥별 소나기 */
      sc: { dist: 0, hunt: 0, boss: 0, bonus: 0 }, distAcc: 0, grade: -1, rows: {}, allKills: 0, close: { 2: 0, 3: 0, 5: 0 }, jewels: 0,
      ranks: [], castle: false, finals: 0, express: 0, rain: null, nextRain: METEOR.rainFrom + 400, lucky: 0, shock: 0,
    };
    this.events = [];
  }

  ev(type, data) { this.events.push({ type, ...data }); }
  id() { return this.s.nextId++; }
  laneX(l) { return LANE_W * (l + 0.5); }

  // 손가락으로 지정한 목표 x (화면 쪽에서 매 프레임 갱신)
  setTarget(x) { this.s.player.tx = Math.max(60, Math.min(W - 60, x)); }

  step(dt) {
    const s = this.s;
    if (s.status !== 'play') return;
    this.events.length = 0;
    s.t += dt;
    const p = s.player;
    // 이동: 목표를 빠르게 따라감 (손가락보다 살짝 늦게 — 손맛)
    const k = 1 - Math.exp(-dt * 22);
    p.x += (p.tx - p.x) * k;

    // 속도 · 거리: 혜성 대시 2.5배 · 보스전 동안은 시작 속도 [원작 규칙 — 숨 돌림]
    const target = speedAt(s.dist);
    s.speed = s.items.dash > 0 ? target * 2.5 : s.boss ? Math.min(target, START_SPEED) : target;
    const dy = s.speed * dt;
    s.dist += dy / PX_PER_M;
    /* 거리 점수: 1m = 1점 [원작: 점수 = 거리 + 사냥 + 보스] */
    s.distAcc += dy / PX_PER_M;
    if (s.distAcc >= 1) { const m = Math.floor(s.distAcc); s.distAcc -= m; s.score += m; s.sc.dist += m; }
    const zone = Math.floor(s.dist / ZONE_EVERY);
    if (zone !== s.zone) { s.zone = zone; this.ev('zone', { zone }); }

    for (const k2 of ITEMS) if (s.items[k2] > 0) {
      s.items[k2] -= dt;
      if (s.items[k2] <= 0) { s.items[k2] = 0; this.ev('itemEnd', { item: k2 }); if (k2 === 'dash') this.shockwave(); }
    }
    if (s.giftUntil && s.dist >= s.giftUntil) { s.giftUntil = 0; if (p.shield) { p.shield = 0; this.ev('giftEnd', {}); } }
    if (s.giftUntil && !p.shield) s.giftUntil = 0;   /* 이미 한 번 막았으면 선물 끝 */
    if (p.inv > 0) p.inv -= dt;
    if (s.shot) { s.shot.t -= dt; if (s.shot.t <= 0) { this.ev('shotEnd', { kind: s.shot.kind }); s.shot = null; } }

    this.fire(dt);
    this.catsAct(dt);
    this.spawn(dy, dt);
    this.moveAll(dt, dy);
    this.collide();
    if (s.boss) this.bossAct(dt);
    this.collect(dt);
  }

  // ── 발사 ──────────────────────────────────────────────────
  fire(dt) {
    const s = this.s, p = s.player;
    s.fireT -= dt;
    while (s.fireT <= 0) {
      const sh = s.shot;
      s.fireT += sh && sh.kind === 'bloom' ? s.fireGap * 1.5 : s.fireGap;
      s.shotCount++;
      const twin = s.items.twin > 0;
      const xs = twin ? [p.x - 30, p.x + 30] : [p.x];
      for (const x of xs) this.shootMine(x, sh);
      this.ev('shot', { sp: sh ? sh.kind : null });
    }
  }
  // 마법탄 한 발 (마녀 속성 kind 는 그대로 — 얼음 빙결 · 번개 연쇄 · 불꽃 불똥이 특수탄에도 붙음)
  //   fan 별 부채: 2+Lv 갈래로 퍼짐 · lance 달빛 창: Lv+1 마리 꿰뚫음 · moth 반딧불 나비: Lv+1 마리가 쫓아감 · bloom 꽃불 폭탄: 느리지만 맞으면 둘레가 터짐
  shootMine(x, sh) {
    const s = this.s, p = s.player;
    const B = o => s.bullets.push({ id: this.id(), x, y: p.y - 70, vx: 0, vy: -1900, dmg: s.dmg, kind: s.element, n: s.shotCount, ...o });
    if (!sh) return B({});
    const lv = sh.lv;
    if (sh.kind === 'fan') {
      const n = 2 + lv;
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.2; B({ vx: Math.sin(a) * 1900, vy: -Math.cos(a) * 1900, dmg: s.dmg * 0.62, sp: 'fan' }); }
    } else if (sh.kind === 'lance') B({ vy: -2300, dmg: s.dmg * (1.3 + 0.2 * lv), sp: 'lance', pierce: 1 + lv, hits: [] });
    else if (sh.kind === 'moth') {
      const n = 1 + lv;
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.5; B({ x: x + (i - (n - 1) / 2) * 24, vx: Math.sin(a) * 1500, vy: -Math.cos(a) * 1500, dmg: s.dmg * 0.45, sp: 'moth', home: 1 }); }
    } else B({ vy: -1500, dmg: s.dmg * 2.1, sp: 'bloom', splash: 0.55 + 0.1 * lv, rad: 160 + 30 * lv });
  }
  // 마법 구슬 먹기: 같은 종류 = Lv 업 · 다른 종류 = 바꿔 끼움(Lv 유지) · 시간은 처음부터
  pickShot(kind) {
    const s = this.s, sh = s.shot;
    if (sh && sh.kind === kind) sh.lv = Math.min(SHOT_MAX, sh.lv + 1);
    else s.shot = { kind, lv: sh ? sh.lv : 1 };
    s.shot.t = s.shotTime; s.orbs++;
    this.ev('shotUp', { kind, lv: s.shot.lv, swap: !!sh && sh.kind !== kind });
  }
  dropOrb(x, y) { const R = this.R; this.s.drops.push({ id: this.id(), kind: 'orb', x, x0: x, y, vx: 0, vy: 0, k0: Math.floor(R() * SHOTS.length), born: this.s.t, ph: R() * 6.28 }); }
  // 몬스터가 마녀 몸에 닿았나 (그림 = 판정 · hit_check · hit_e2e 도 이 함수를 씀)
  touches(e) { const p = this.s.player; return Math.abs(e.x - p.x) < HIT.ex + p.r * 0.4 && Math.abs(e.y - p.y) < HIT.ey; }

  // 고양이 (동료): 공격 고양이는 가까운 몬스터를 겨눠 털뭉치를 던짐 [원작 규칙: 동료는 가까운 적에게] — 예전엔 곧게 위로만(옆 칸만 맞음)
  catsAct(dt) {
    const s = this.s, p = s.player;
    for (const c of s.cats) {
      c.t -= dt;
      if (c.role === 'attack' && c.t <= 0) {
        c.t = Math.max(0.55, 1.0 - c.lv * 0.02);
        const x0 = p.x + c.side * 105, y0 = p.y - 20;
        let tg = null, best = 1e9;
        for (const e of s.enemies) {
          if (e.hp <= 0 || e.y > p.y - 120 || e.y < -40 || Math.abs(e.x - p.x) > LANE_W * 1.6) continue;
          const sc = (p.y - e.y) + Math.abs(e.x - p.x) * 2.5;
          if (sc < best) { best = sc; tg = e; }
        }
        if (!tg && s.boss && s.boss.state === 'fight') tg = s.boss;
        let vx = 0, vy = -1500;
        if (tg) { const a = Math.atan2(tg.y - y0, tg.x - x0); vx = Math.cos(a) * 1500; vy = Math.min(-600, Math.sin(a) * 1500); }
        s.bullets.push({ id: this.id(), x: x0, y: y0, vx, vy, dmg: s.dmg * (1.6 + c.lv * 0.12), kind: 'furball' });
        this.ev('catShot', { side: c.side });
      }
      if (c.ability === 'shield' && c.t <= 0) {
        c.t = Math.max(12, 22 - c.lv * 0.4);
        if (!p.shield) { p.shield = 1; this.ev('shield', {}); }
      }
    }
  }

  // ── 생성: 적 줄 · 별똥별 · 보스 ─────────────────────────────
  spawn(dy, dt) {
    const s = this.s, p = s.player, R = this.R;
    // 보스 등장 (거리 도달 → 경고 → 3초 뒤 등장)
    if (!s.boss && s.dist >= s.nextBoss) {
      const n = s.bossCount + 1, plan = bossPlan(n), hp = bossHp(n, s.dist);
      s.boss = { id: this.id(), type: plan.type, lvl: n, idx: plan.idx, lap: plan.lap, limit: plan.limit, hp, maxHp: hp, hits: 0, x: W / 2, y: -320, state: 'warn', t: 3, age: 0, phase: 1, pt: 1.5, pt2: 3, pt3: 6, ang: 0, dashing: 0, pat: -1 };
      s.bossCount++;
      s.rain = null;
      this.ev('bossWarn', { boss: plan.type, n, idx: plan.idx, lap: plan.lap });
    }
    if (s.boss) return;   /* 줄 · 구슬 · 별똥별은 보스 경고 ~ 전투 중엔 안 나옴 [원작: 보스전 중엔 운석 없음] */
    if (s.rain) { this.rainStep(dt); return; }   /* 별똥별 소나기 동안 줄은 멈춤 [원작 규칙] */
    s.rowY += dy;
    const gap = rowGapPx(s.dist, s.speed);
    if (s.rowY >= gap) { s.rowY = 0; this.spawnWave(); }
    // 마법 구슬: 350m 에 첫 구슬 · 그 뒤 750~1,200m 마다 하늘에서 내려옴 (보스전 중엔 쉼 — 보스를 잡으면 하나 떨굼)
    if (s.dist >= s.nextOrb) { s.nextOrb = s.dist + 750 + R() * 450; this.dropOrb(this.laneX(1 + Math.floor(R() * (LANES - 2))), -120); this.ev('orbCome', {}); }
    // 별똥별: 줄이 마녀 가까이 내려오는 동안엔 미룸 (뚫는 칸과 겹쳐 피할 수 없는 상황 방지)
    const rowNear = s.enemies.some(e => e.y > p.y - 1150 && e.y < p.y + 60);
    /* 소나기: 화면에 몬스터가 없을 때 시작 · 보스 직전 250m 는 피함 */
    if (s.dist >= s.nextRain && s.nextBoss - s.dist > 250 && !s.meteors.length && !s.enemies.some(e => e.hp > 0 && e.y < p.y + 60)) { this.startRain(); return; }
    if (s.dist >= s.nextMeteor && !rowNear) {
      /* 3,000m 뒤로 별똥별도 조금씩 잦아짐 (간격 × 줄 간격 배율 · 두 칸 확률 0.4 → 0.6) */
      s.nextMeteor = s.dist + (420 + R() * 300) * density(s.dist);
      const me = this.laneOf(p.x), lanes = [me];
      let fake = false;
      const others = () => { const o = [...Array(LANES).keys()].filter(l => !lanes.includes(l)); return o[Math.floor(R() * o.length)]; };
      if (s.dist >= METEOR.triple[0] && R() < METEOR.triple[1]) { lanes.push(others()); lanes.push(others()); }   /* 세 발 동시 (줄은 계속 옴) */
      else if (s.dist >= METEOR.fake[0] && R() < METEOR.fake[1]) fake = true;                                     /* 행운의 별똥별 (닿아도 무해 · 코인) */
      else if (s.dist > 1200 && R() < 0.4 + (1 - density(s.dist))) lanes.push(others());
      for (const l of lanes) s.meteors.push({ id: this.id(), lane: l, x: this.laneX(l), warn: METEOR.warn, y: -200, big: !fake && R() < 0.25, fake });
      this.ev('meteorWarn', { lanes, fake, triple: lanes.length >= 3 });
    }
  }
  laneOf(x) { return Math.max(0, Math.min(LANES - 1, Math.floor(x / LANE_W))); }

  /* 별똥별 소나기 [원작: 화면 전체 난사 · 이때 줄 멈춤]: 0.3초마다 한 칸씩 떨어지되 '안전한 칸' 두 개(지금 · 다음)에는 절대 안 떨어짐
     안전한 칸은 1.4초마다 옆으로 한 칸씩 옮겨 가며, 옮겨 갈 칸에 경고 중인 별똥별이 있으면 그 자리에 머묾 → 언제나 피할 칸이 있음 (tools/pattern_check.js) */
  startRain() {
    const s = this.s, l = this.laneOf(s.player.x);
    s.rain = { t: 0, next: 0.5, safe: l, safe2: l, shift: METEOR.rainShift, last: -1 };
    s.nextRain = s.dist + METEOR.rainEvery[0] + this.R() * (METEOR.rainEvery[1] - METEOR.rainEvery[0]);
    this.ev('rain', {});
  }
  laneBusy(l) { const p = this.s.player; return this.s.meteors.some(m => !m.dead && m.lane === l && (m.warn > 0 || m.y < p.y + 100)); }
  rainStep(dt) {
    const s = this.s, r = s.rain, R = this.R;
    r.t += dt;
    if (r.t >= METEOR.rainDur) { s.rain = null; s.rowY = rowGapPx(s.dist, s.speed) * 0.3; s.nextMeteor = Math.max(s.nextMeteor, s.dist + 200); this.ev('rainEnd', {}); return; }
    r.shift -= dt;
    if (r.shift <= 0) {
      r.shift = METEOR.rainShift;
      r.safe = r.safe2;
      const c = [r.safe - 1, r.safe + 1].filter(l => l >= 0 && l < LANES && !this.laneBusy(l));
      r.safe2 = c.length ? c[Math.floor(R() * c.length)] : r.safe;
    }
    r.next -= dt;
    if (r.next <= 0 && r.t < METEOR.rainDur - 1.2) {
      r.next = METEOR.rainStep;
      const c = [...Array(LANES).keys()].filter(l => l !== r.safe && l !== r.safe2 && l !== r.last);
      const l = c[Math.floor(R() * c.length)];
      r.last = l;
      s.meteors.push({ id: this.id(), lane: l, x: this.laneX(l), warn: METEOR.rainWarn, y: -200, big: false, rain: 1 });
      this.ev('meteorWarn', { lanes: [l], rain: true });
    }
  }

  // 출현 패턴 고르기: 거리에 따라 열리는 패턴을 비중대로 · 기본 벽이 아닌 패턴은 두 번 연달아 나오지 않음
  pickPattern(d) {
    const s = this.s, open = PATTERNS.filter(([n, at]) => d >= at && (n === 'wall' || n !== s.lastPat));
    let r = this.R() * open.reduce((a, p) => a + p[2], 0);
    for (const [n, , w] of open) { r -= w; if (r <= 0) return n; }
    return 'wall';
  }

  // 한 무리 내보내기: 모든 패턴에 지나갈 길(약한 칸 · 빈 칸)이 반드시 있음 → tools/pattern_check.js
  //   wall 벽 · v V자 · stair 계단 · split 엇갈린 두 무리 · hole 구멍 벽 · sweep 좌우로 흐르는 줄 · column 두 줄 행렬
  //   칸마다 등급: 약한 칸 = weakGrade(거리) · 나머지 = strongGrade(새 등급 또는 그 아래)
  spawnWave() {
    const s = this.s, R = this.R, d = s.dist;
    const wg = weakGrade(d), G = topGrade(d);
    const pat = this.pickPattern(d);
    s.lastPat = pat; s.pats[pat] = (s.pats[pat] || 0) + 1;
    const rowId = this.id();
    let n = 0, fire = false;
    const add = (l, kind, dy = 0, more) => {
      const g = GRADE_OF[kind], sp = SPECIAL[kind];
      const hp = g != null ? GRADES[g].hp : kind === 'firebat' ? GRADES[1].hp : kind === 'chest' ? 0.01 : sp.special === 'elite' ? GRADES[G].hp * 1.3 : GRADES[wg].hp;
      s.enemies.push({ id: this.id(), row: rowId, kind, g: g ?? -1, lane: l, x: this.laneX(l), y: -110 - dy, hp, maxHp: hp, pts: g != null ? GRADES[g].pts : sp.pts, frozen: 0, wob: R() * 6.28, ...more });
      n++;
      if (g != null && g > s.grade) { s.grade = g; this.ev('newGrade', { g }); }
    };
    // 벽: lanes 칸에 등급을 깔고 약한 칸(뚫을 곳)을 정한 뒤 특수 칸은 약한 칸이 아닌 곳에만 (뚫을 곳을 엘리트 · 폭탄 적이 막지 않게)
    const wall = (lanes, offs, opt = {}) => {
      const row = lanes.map(() => (opt.top ? G : strongGrade(d, R())));
      const weak = new Set(opt.weakAt ? opt.weakAt.map(l => lanes.indexOf(l)) : []);
      const nWeak = opt.weak ?? (d < 2500 ? 2 : 1);
      while (!opt.weakAt && weak.size < Math.min(nWeak, lanes.length)) weak.add(Math.floor(R() * lanes.length));
      for (const i of weak) row[i] = opt.weakG ?? wg;
      const kinds = row.map(g => GRADES[g].kind);
      const strong = lanes.map((_, i) => i).filter(i => !weak.has(i) && lanes[i] !== opt.hole);   /* 구멍 칸엔 특수 칸을 두지 않음 (두면 안 나옴) */
      const somewhere = () => strong[Math.floor(R() * strong.length)];
      const rollFire = () => (d >= FIREBAT.mid ? (!fire && s.noFire >= FIREBAT.every - 1) || R() < FIREBAT.pMid : R() < FIREBAT.p);
      /* 붙은 두 줄(double): 화염몹은 앞 벽에만 — 앞 벽이 두 벽 몫(fireRolls 2)을 굴리고 뒤 벽(noFire)은 굴리지 않음 (대표 12-10 '앞줄 한 놈 뚫고 둘째 줄 노리러 갈 틈이 없다')
         예전: 두 벽이 따로 굴려 뒤 벽에만 화염몹이 서는 일이 두 줄 붙음의 약 14%(4.5km 뒤) — 앞 벽이 가려 못 맞힘 · 비율(두 벽 몫)은 그대로 */
      if (!opt.noFire && strong.length && d > FIREBAT.from && (rollFire() || (opt.fireRolls > 1 && rollFire()))) { kinds[somewhere()] = 'firebat'; fire = true; }
      const put = (k, i = somewhere()) => { if (kinds[i] !== 'firebat') kinds[i] = k; };   /* 상자 · 정예가 화염몹 자리를 덮지 않게 (덮으면 '정해진 비율'이 깨짐) */
      if (strong.length && d > 250 && R() < 0.06) put('chest');
      if (strong.length && d > 800 && R() < 0.035) put(ELITES[Math.floor(R() * 3)]);
      lanes.forEach((l, i) => { if (!(opt.hole != null && l === opt.hole)) add(l, kinds[i], offs[i] || 0); });
    };
    const all = [...Array(LANES).keys()];
    let extent = 0;
    if (pat === 'v') {                                  // V자(가운데 먼저) · ^자(양 끝 먼저)
      const inv = R() < 0.5, mid = (LANES - 1) / 2;
      wall(all, all.map(l => (inv ? mid - Math.abs(l - mid) : Math.abs(l - mid)) * 80));
      extent = mid * 80;
    } else if (pat === 'stair') {                       // 계단: 한쪽 끝부터 차례로
      const rev = R() < 0.5;
      wall(all, all.map(l => (rev ? LANES - 1 - l : l) * 85));
      extent = (LANES - 1) * 85;
    } else if (pat === 'split') {                       // 엇갈린 두 무리: 반쪽 벽 두 개가 시간차로 (반쪽마다 약한 칸 1개)
      const left = [0, 1, 2], right = [3, 4, 5], first = R() < 0.5 ? left : right;
      wall(first, [], { weak: 1 }); wall(first === left ? right : left, [440, 440, 440], { weak: 1 });
      extent = 440;
    } else if (pat === 'hole') {                        // 구멍 벽: 한 칸이 비었지만 나머지는 모두 새 등급
      wall(all, [], { top: true, hole: Math.floor(R() * LANES), weak: 0 });
    } else if (pat === 'sweep') {                       // 흐르는 줄: 약한 몬스터 3마리가 붙어서 좌우로 오감 (벽에 닿으면 함께 돌아섬)
      const fromLeft = R() < 0.5, v = Math.min(380, 220 + d * 0.03) * (fromLeft ? 1 : -1);
      const k = GRADES[Math.max(0, wg - 1)].kind;
      for (let i = 0; i < 3; i++) { const l = fromLeft ? i : LANES - 1 - i; add(l, k, 0, { vx: v }); }
    } else if (pat === 'column') {                      // 두 줄 행렬: 약한 몬스터가 두 칸에 4마리씩 줄줄이 (쏘는 맛 · 코인)
      const a = Math.floor(R() * LANES), far = all.filter(l => Math.abs(l - a) >= 2), c = far[Math.floor(R() * far.length)];
      const k = GRADES[wg].kind;
      for (const l of [a, c]) for (let i = 0; i < 4; i++) add(l, k, i * 150);
      extent = 450;
    } else if (pat === 'double') {                      // 두 줄 붙음 [원작 긴장 장치]: 짧은 간격의 두 벽 — 앞 벽 약한 칸 둘(a · b) · 뒤 벽 약한 칸은 b 하나(한 등급 아래)
      const b = Math.floor(R() * LANES), a = b === 0 ? 1 : b === LANES - 1 ? LANES - 2 : b + (R() < 0.5 ? -1 : 1);
      wall(all, [], { weakAt: [a, b], fireRolls: 2 });  //   b 에 머물면 언제나 뚫림 · a 로 뚫었으면 앞 벽이 지나간 뒤 옆으로 한 칸 옮겨야 함
      wall(all, all.map(() => 320), { weakAt: [b], weakG: Math.max(0, wg - 1), noFire: true });   /* 화염몹은 앞 벽에만 — 맞히면 같은 무리(row)라 뒤 벽까지 함께 터짐 */
      extent = 320;
    } else wall(all, []);
    s.rows[rowId] = { n, k: 0, pts: 0 };               /* 한 줄 전멸 셈 [원작: ALL KILL] */
    if (pat !== 'sweep' && pat !== 'column') s.noFire = fire ? 0 : s.noFire + 1;   /* 화염몹 없이 이어진 벽 수 (FIREBAT.every) */
    s.rowY = -extent;                                   // 긴 무리는 그만큼 다음 무리를 늦춤
  }

  // ── 이동 ──────────────────────────────────────────────────
  moveAll(dt, dy) {
    const s = this.s, H = s.H;
    for (const b of s.bullets) { if (b.home) this.homing(b, dt); b.x += b.vx * dt; b.y += b.vy * dt; }
    s.bullets = s.bullets.filter(b => b.y > -120 && b.x > -100 && b.x < W + 100 && !b.dead);
    for (const e of s.enemies) {
      e.y += dy * (e.kind === 'skull' ? 1.3 : 1) + (e.vy || 0) * dt;
      if (e.vx && !(e.frozen > 0)) e.x += e.vx * dt;    /* 흐르는 줄 (얼리면 멈춤) */
      if (e.frozen > 0) e.frozen -= dt;
    }
    // 흐르는 줄: 무리 중 하나가 벽에 닿으면 무리 전체가 함께 돌아섬 (간격 유지)
    for (const e of s.enemies) {
      if (!e.vx || e.hp <= 0) continue;
      if ((e.x < LANE_W / 2 && e.vx < 0) || (e.x > W - LANE_W / 2 && e.vx > 0)) { const v = -e.vx; for (const o of s.enemies) if (o.row === e.row && o.vx) o.vx = v; }
      e.lane = this.laneOf(e.x);
    }
    const gone = s.enemies.filter(e => e.y > H + 120);
    if (gone.length) { for (const e of gone) delete s.rows[e.row]; s.enemies = s.enemies.filter(e => e.y <= H + 120); }   /* 놓친 몬스터가 있는 줄은 전멸 아님 */
    for (const d of s.drops) {
      /* 마법 구슬: 천천히 내려오며 좌우로 살랑 (자석에 끌려오는 중이면 collect 가 옮김) */
      if (d.kind === 'orb') { d.y += dy * 0.3 + 70 * dt; if (!d.pulled) d.x = Math.max(90, Math.min(W - 90, d.x0 + Math.sin(s.t * 1.8 + d.ph) * 110)); continue; }
      d.y += (dy * 0.55 + d.vy * dt); d.vy = Math.min(d.vy + 900 * dt, 400); d.x += d.vx * dt; d.vx *= 0.96;
    }
    s.drops = s.drops.filter(d => d.y < H + 80 && !d.got);
    for (const m of s.meteors) {
      if (m.warn > 0) { m.warn -= dt; if (m.warn <= 0) this.ev('meteorFall', { lane: m.lane, fake: m.fake }); continue; }
      m.y += 2600 * dt;
    }
    s.meteors = s.meteors.filter(m => m.y < H + 300 && !m.dead);
    for (const b of s.ebullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    s.ebullets = s.ebullets.filter(b => b.y < H + 60 && b.y > -200 && b.x > -60 && b.x < W + 60);
    for (const m of s.marks) m.t -= dt;
    const boom = s.marks.filter(m => m.t <= 0);
    for (const m of boom) {
      this.ev('markBoom', { x: m.x, y: m.y, r: m.r });
      if (Math.hypot(s.player.x - m.x, s.player.y - m.y) < m.r + s.player.r * 0.6) this.hurt('mark');
    }
    s.marks = s.marks.filter(m => m.t > 0);
  }

  // 반딧불 나비: 가장 가까운 위쪽 몬스터(없으면 보스)를 향해 조금씩 꺾임 (초당 7라디안)
  homing(b, dt) {
    const s = this.s;
    let t = b.tid && s.enemies.find(e => e.id === b.tid && e.hp > 0);
    if (!t) {
      let bd = 1e9; t = null;
      for (const e of s.enemies) { if (e.hp <= 0 || e.y > b.y - 40 || e.y < -60) continue; const dd = Math.hypot(e.x - b.x, e.y - b.y); if (dd < bd) { bd = dd; t = e; } }
      if (!t && s.boss && s.boss.state === 'fight') t = s.boss;
      b.tid = t && t !== s.boss ? t.id : 0;
    }
    if (!t) return;
    const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy);
    let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const a = cur + Math.max(-7 * dt, Math.min(7 * dt, da));
    b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
  }

  // ── 충돌 ──────────────────────────────────────────────────
  collide() {
    const s = this.s, p = s.player;
    // 내 탄 → 적
    for (const b of s.bullets) {
      if (b.dead) continue;
      const bx = HIT.bx + (b.sp === 'lance' ? 14 : 0);
      for (const e of s.enemies) {
        if (e.hp <= 0 || Math.abs(b.x - e.x) > bx || Math.abs(b.y - e.y) > HIT.by) continue;
        if (b.pierce) {                                  /* 달빛 창: 한 마리에 한 번씩 · Lv+1 마리까지 꿰뚫음 */
          if (b.hits.includes(e.id)) continue;
          b.hits.push(e.id); this.damage(e, b.dmg, b);
          if (b.hits.length >= b.pierce) { b.dead = true; break; }
          continue;
        }
        b.dead = true;
        this.damage(e, b.dmg, b);
        break;
      }
      if (!b.dead && s.boss && s.boss.state === 'fight' && Math.abs(b.x - s.boss.x) < 195 && Math.abs(b.y - s.boss.y) < 160) {
        b.dead = true; this.hitBoss(b.dmg, b);
      }
      /* 마법 구슬 맞히기: 마녀 탄(고양이 털뭉치 X)이 높이 있는 구슬에 닿으면 다음 종류로 · 한 번 바뀌면 ORB_HIT_CD 동안은 그냥 지나감 */
      if (!b.dead && b.kind !== 'furball') for (const d of s.drops) {
        if (d.kind !== 'orb' || d.got || orbLocked(d, p) || s.t - (d.hitT ?? -9) < ORB_HIT_CD || Math.abs(b.x - d.x) > 75 || Math.abs(b.y - d.y) > 75) continue;
        d.n = (d.n || 0) + 1; d.hitT = s.t;
        if (!b.pierce) b.dead = true;
        this.ev('orbHit', { id: d.id, x: d.x, y: d.y, kind: orbKind(d) });
        break;
      }
      if (!b.dead) for (const m of s.meteors) {
        if (m.warn > 0 || !m.big || Math.abs(b.x - m.x) > 62 || Math.abs(b.y - m.y) > 80) continue;
        b.dead = true; m.hp = (m.hp ?? 3 * GRADES[topGrade(s.dist)].hp) - b.dmg;
        if (m.hp <= 0) { m.dead = true; this.ev('meteorBreak', { x: m.x, y: m.y }); this.drop('gem', m.x, m.y, 2); s.score += 500; s.sc.hunt += 500; }
        break;
      }
    }
    // 적 → 나
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      // 충돌 판정은 그림보다 작게 (뚫린 칸 안에서 손가락이 조금 흔들려도 괜찮게)
      if (this.touches(e)) {
        if (s.items.dash > 0) { e.hp = 0; this.kill(e, true); continue; }
        if (this.hurt('enemy', e)) { e.hp = 0; this.kill(e, false); }
      }
    }
    for (const m of s.meteors) {
      if (m.warn > 0 || m.dead) continue;
      if (Math.abs(m.x - p.x) < HIT.mx + p.r * 0.5 && Math.abs(m.y - p.y) < HIT.my) {
        m.dead = true;
        if (m.fake) { s.lucky++; this.drop('coin', p.x, p.y - 40, 6); this.ev('lucky', { x: m.x, y: p.y - 60 }); continue; }   /* 행운의 별똥별: 무해 · 코인 */
        if (s.items.dash > 0) continue;
        this.hurt('meteor');
      }
    }
    for (const b of s.ebullets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r * 0.55) { b.y = 99999; this.hurt('bullet'); }
    }
    if (s.boss && s.boss.state === 'fight' && Math.abs(s.boss.x - p.x) < 140 && Math.abs(s.boss.y - p.y) < 120) this.hurt('boss');
    s.enemies = s.enemies.filter(e => e.hp > 0);
  }

  // 피격: 대시·무적·보호막 순서로 막음. 실패하면 판 종료 · 보스전 중 맞으면 보스 등급이 내려감(2번에 1단계)
  hurt(src) {
    const s = this.s, p = s.player;
    if (s.items.dash > 0 || p.inv > 0) return false;
    if (s.boss && s.boss.state === 'fight') { s.boss.hits++; this.ev('bossHurt', { hits: s.boss.hits }); }
    if (p.shield) { p.shield = 0; p.inv = 1.2; this.ev('shieldBreak', {}); return true; }
    s.status = 'dead';
    this.ev('dead', { src });
    return true;
  }

  // 이어하기: 화면의 몬스터 · 탄 · 별똥별을 모두 치우고 3초 무적 + 다음 줄은 한 칸 쉬었다가
  //   예전엔 마녀 위 700px 안만 치워서, 살아나자마자 남은 줄에 다시 막혀 떨어졌음 (테스터 12-08 · 광고/골드를 쓴 사람에게 특히 나쁨)
  revive() {
    const s = this.s;
    s.status = 'play'; s.revived++;
    s.player.inv = REVIVE_INV;
    const cleared = s.enemies.filter(e => e.hp > 0 && e.y > -150).map(e => ({ x: e.x, y: e.y }));
    s.enemies = []; s.rows = {};
    s.ebullets = []; s.meteors = []; s.marks = []; s.rain = null;
    s.rowY = -rowGapPx(s.dist, s.speed) * 0.5;
    s.nextMeteor = Math.max(s.nextMeteor, s.dist + 250);
    this.ev('revive', { cleared });
  }

  // 혜성 대시가 끝나는 순간 충격파: 화면 안 몬스터를 모두 쓸어냄 [원작 규칙: 돌진 뒤 충격파로 화면 정리]
  shockwave() {
    const s = this.s;
    let n = 0;
    for (const e of s.enemies) if (e.hp > 0 && e.y > -60 && e.y < s.player.y + 40) { e.hp = 0; this.kill(e, true); n++; }
    for (const m of s.meteors) if (m.warn <= 0) m.dead = true;
    s.express = 0; s.shock++;
    this.ev('shockwave', { x: s.player.x, y: s.player.y, n });
  }

  damage(e, dmg, b) {
    const s = this.s;
    let d = dmg;
    if (e.frozen > 0) d *= 1.5;
    e.hp -= d;
    this.ev('hit', { id: e.id, x: e.x, y: e.y, kind: b.kind });
    // 마녀 고유 능력
    if (b.kind === 'ice' && b.n % 5 === 0) e.frozen = 1.5;
    if (b.kind === 'bolt' && b.n % 3 === 0) {
      const nb = s.enemies.filter(o => this.nextTo(o, e));
      for (const o of nb) { o.hp -= dmg * 0.5; this.ev('chain', { from: [e.x, e.y], to: [o.x, o.y] }); if (o.hp <= 0) this.kill(o, true); }
    }
    // 꽃불 폭탄: 맞은 자리 둘레(rad)의 다른 몬스터도 같이 터짐
    if (b.sp === 'bloom') {
      this.ev('bloom', { x: e.x, y: e.y, r: b.rad });
      for (const o of s.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < b.rad) { o.hp -= dmg * b.splash; if (o.hp <= 0) this.kill(o, true); }
    }
    if (e.hp <= 0) {
      this.kill(e, true);
      if (b.kind === 'fire') {
        for (const o of s.enemies) if (this.nextTo(o, e)) { o.hp -= dmg * 0.3 * 4; this.ev('splash', { x: o.x, y: o.y }); if (o.hp <= 0) this.kill(o, true); }
      }
    }
  }

  // 같은 무리의 바로 옆 칸 (V자 · 계단처럼 높이가 조금 달라도 옆 칸으로 봄)
  nextTo(o, e) { return o !== e && o.hp > 0 && o.row === e.row && Math.abs(Math.abs(o.x - e.x) - LANE_W) < LANE_W * 0.5 && Math.abs(o.y - e.y) < 200; }

  kill(e, byPlayer) {
    const s = this.s, p = s.player;
    if (e.dead) return; e.dead = true; e.hp = 0;
    s.kills++;
    /* 가까이서 잡을수록 ×2 · ×3 · ×5 [원작 규칙 '위험할수록 보상'] · 별가루 ×2 아이템이면 한 번 더 2배 */
    const near = closeMult(p.y - e.y), mult = (byPlayer ? near : 1) * (s.items.star > 0 ? 2 : 1);
    const pts = Math.round((e.pts || 50) * mult);
    s.score += pts; s.sc.hunt += pts;
    if (byPlayer && near > 1) s.close[near]++;
    this.ev('kill', { id: e.id, x: e.x, y: e.y, kind: e.kind, g: e.g, pts, close: byPlayer && near > 1, mult: byPlayer ? near : 1 });
    // 한 줄 전멸: 그 줄을 모두 내가 잡으면 그 줄 점수의 2배를 더 [원작: ALL KILL]
    const row = e.row > 0 && s.rows[e.row];
    if (row) {
      if (!byPlayer) delete s.rows[e.row];
      else {
        row.k++; row.pts += pts;
        if (row.k >= row.n) { const bonus = row.pts * 2; s.score += bonus; s.sc.bonus += bonus; s.allKills++; delete s.rows[e.row]; this.ev('allKill', { x: e.x, y: e.y, bonus, n: row.n }); }
      }
    }
    const sp = SPECIAL[e.kind] && SPECIAL[e.kind].special;
    if (sp === 'explode') {
      this.ev('explode', { x: e.x, y: e.y });
      for (const o of s.enemies) if (o.row === e.row && o.hp > 0 && o !== e) { o.hp = 0; this.kill(o, true); }
    }
    // 드롭
    const R = this.R;
    if (sp === 'chest') { this.drop('coin', e.x, e.y, 10); this.drop('jewel', e.x, e.y, 1 + (R() < 0.4 ? 1 : 0)); this.drop('gem', e.x, e.y, 1 + (R() < 0.3 ? 1 : 0)); if (R() < 0.35) this.dropItem(e.x, e.y); else if (R() < 0.5) this.dropOrb(e.x, e.y); }
    else if (sp === 'elite') { this.drop('crystal', e.x, e.y, 1); this.drop('coin', e.x, e.y, 5); this.drop('jewel', e.x, e.y, 2); }
    else {
      const coin = e.g >= 0 ? GRADES[e.g].coin : (SPECIAL[e.kind] || {}).coin || 1;
      this.drop('coin', e.x, e.y, coin);
      if (R() < JEWEL_P) this.drop('jewel', e.x, e.y, 1);
      if (R() < 0.018) this.dropItem(e.x, e.y);
      else if (R() < 0.005) this.dropOrb(e.x, e.y);
      if (s.adoptTarget && R() < 0.02) this.drop('paw', e.x, e.y, 1);
      if (R() < 0.008 + (s.cats.some(c => c.ability === 'treat') ? 0.006 : 0)) this.drop('treat', e.x, e.y, 1);
    }
  }

  /* 아이템 떨구기: 효과 중이거나 이미 화면에 떨어져 있는 아이템은 다시 안 나옴 [원작 규칙] — 고를 게 없으면 코인 */
  dropItem(x, y) {
    const s = this.s, R = this.R;
    const open = ITEMS.filter(k => s.items[k] <= 0 && !s.drops.some(d => d.kind === 'item' && d.item === k));
    if (!open.length) return this.drop('coin', x, y, 3);
    this.drop('item', x, y, 1, open[Math.floor(R() * open.length)]);
  }
  drop(kind, x, y, n, item) {
    const s = this.s, R = this.R;
    for (let i = 0; i < n; i++) {
      const d = { id: this.id(), kind, x, y, vx: (R() - 0.5) * 520, vy: -420 - R() * 300 };
      if (kind === 'item') { d.item = item || ITEMS[Math.floor(R() * ITEMS.length)]; d.vx *= 0.3; d.vy = -200; }
      if (kind === 'jewel') d.v = jewelValue(s.dist, R());
      s.drops.push(d);
    }
  }

  // ── 줍기 (자석 범위 안이면 끌려옴) ──────────────────────────
  collect(dt) {
    const s = this.s, p = s.player;
    let mag = 120;
    if (s.items.magnet > 0 || s.items.dash > 0) mag = 2000;
    for (const c of s.cats) if (c.ability === 'magnet') mag = Math.max(mag, 240 + c.lv * 8);
    for (const d of s.drops) {
      const dx = p.x - d.x, dy2 = p.y - d.y, dist = Math.hypot(dx, dy2), orb = d.kind === 'orb';
      /* 마법 구슬은 자석에 멀리서 끌려오지 않음 (색을 보고 먹는 때를 고르는 재미) — 가까이(200)만 */
      if (dist < (orb ? 200 : mag) && d.vy > -100) { const sp = 1600 * dt; d.x += dx / dist * Math.min(sp, dist); d.y += dy2 / dist * Math.min(sp, dist); d.vy = 0; d.vx = 0; d.pulled = 1; }
      if (dist < (orb ? 95 : 70)) {
        if (orb) { d.got = true; const k = orbKind(d); this.pickShot(k); this.ev('pick', { kind: 'orb', item: k, x: d.x, y: d.y }); continue; }
        d.got = true;
        const coinBonus = 1 + (s.passive === 'coin10' ? 0.1 : 0) + s.cats.filter(c => c.ability === 'coin').reduce((a, c) => a + 0.1 + c.lv * 0.01, 0);
        if (d.kind === 'coin') { s.coins = Math.min(RUN_COIN_CAP, s.coins + coinBonus); s.score += 20; s.sc.hunt += 20; }
        else if (d.kind === 'jewel') { s.coins = Math.min(RUN_COIN_CAP, s.coins + d.v * coinBonus); s.jewels++; s.score += d.v * 10; s.sc.hunt += d.v * 10; }
        else if (d.kind === 'gem') { if (s.gems < RUN_GEM_CAP) s.gems++; else s.coins = Math.min(RUN_COIN_CAP, s.coins + 10); }
        else if (d.kind === 'paw') s.paws++;
        else if (d.kind === 'treat') s.treats++;
        else if (d.kind === 'crystal') s.crystals++;
        else if (d.kind === 'item') {
          if (d.item === 'express') {   /* 급행: 다음 보스 250m 앞까지 혜성 대시 (최대 12초) [원작: 모든 보스 SSS 면 다음 보스까지 급행] */
            const need = Math.max(0, s.nextBoss - 250 - s.dist) * PX_PER_M / (speedAt(s.dist) * 2.5);
            s.items.dash = Math.max(s.items.dash, Math.min(12, Math.max(1.5, need))); s.express = 1;
          } else s.items[d.item] = s.itemTime[d.item];
        }
        this.ev('pick', { kind: d.kind, item: d.item, v: d.v, x: d.x, y: d.y });
      }
    }
  }

  // ── 보스 ──────────────────────────────────────────────────
  hitBoss(dmg, b) {
    const s = this.s, B = s.boss;
    B.hp -= dmg;
    this.ev('bossHit', { x: b.x, y: b.y, kind: b.kind });
    if (B.phase === 1 && B.hp < B.maxHp * 0.5) { B.phase = 2; this.ev('bossPhase', { phase: 2 }); }
    if (B.hp <= 0) this.bossEnd(true);
  }

  bossEnd(killed) {
    const s = this.s, B = s.boss, R = this.R;
    const rank = killed ? rankOf(B.age, B.hits) : 'X';
    const fin = B.type === 'final';
    const pts = Math.round(3000 * B.lvl * (fin ? 3 : 1) * RANK_MULT[rank]);
    s.score += pts; s.sc.boss += pts;
    s.ranks.push(rank);
    // 보스 보상은 자석으로 모두 끌려옴 · 빨리 잡을수록 보석 · 별가루가 많음
    if (killed) {
      s.items.magnet = Math.max(s.items.magnet, 3);
      const ri = RANKS.indexOf(rank);
      this.drop('coin', B.x, B.y, 20 + B.lvl * 5);
      this.drop('jewel', B.x, B.y, [5, 4, 3, 2, 1, 1, 0][ri] + (fin ? 8 : B.type === 'elite' ? 3 : 0));
      this.drop('gem', B.x, B.y, (ri <= 1 ? 2 : 1) + (fin ? 3 : 0));
      this.dropItem(B.x, B.y); this.dropOrb(B.x, B.y + 120);
      /* 지금까지 모든 보스가 SSS 면 '급행' (잘하는 사람 보상) */
      if (s.ranks.every(r => r === 'SSS') && !fin) this.drop('item', B.x, B.y + 60, 1, 'express');
    }
    this.ev('bossEnd', { killed, rank, x: B.x, y: B.y, boss: B.type, n: B.lvl, idx: B.idx, pts, mult: RANK_MULT[rank], hits: B.hits, t: B.age });
    if (fin && killed) { s.finals++; s.castle = false; this.ev('finalClear', { lap: B.lap + 1 }); }
    else if (fin) s.castle = false;
    if (B.idx === CASTLE_AFTER) { s.castle = true; this.ev('castle', {}); }
    s.ebullets = []; s.marks = [];
    s.boss = null;
    s.nextBoss = s.dist + BOSS_EVERY;
    s.nextRain = Math.max(s.nextRain, s.dist + 400);   /* 보스 끝나자마자 소나기가 겹치지 않게 (도장 · 보상 줍기 시간) */
    s.rowY = 0;
  }

  shoot(x, y, ang, sp, r = 18, kind = 'orb') { this.s.ebullets.push({ id: this.id(), x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r, kind }); }
  aim(x, y) { const p = this.s.player; return Math.atan2(p.y - y, p.x - x); }

  // 보스 패턴 조각 (보스마다 2~3개 · 정예 = 섞음 · 최종 = 5개를 6초씩 돌아가며)
  patFan(B, hard, more, ph2) { B.pt = (ph2 ? 1.5 : 2.0) / hard; const n = (ph2 ? 6 : 5) + more; for (let i = 0; i < n; i++) this.shoot(B.x, B.y + 100, Math.PI / 2 + (i - (n - 1) / 2) * 0.2, 420 * hard, 20, 'skull'); this.ev('bossShot', {}); }
  /* 조준 대포: 여러 발은 나란히(구석 함정) 대신 0.28초 간격으로 매번 다시 겨눠 쏨 → 계속 움직이면 피함 */
  patCannon(B, hard, more) { B.pt2 = 3.0 / hard; B.burst = 1 + Math.min(2, more); B.bt = 0; }
  cannonTick(B, hard, dt) { if (B.burst > 0 && (B.bt -= dt) <= 0) { B.burst--; B.bt = 0.28; const a = this.aim(B.x, B.y); this.s.ebullets.push({ id: this.id(), x: B.x, y: B.y + 60, vx: Math.cos(a) * 540 * hard, vy: Math.sin(a) * 540 * hard, r: 26, kind: 'cannon' }); this.ev('cannon', {}); } }
  patMinion(B) { const s = this.s, l = Math.floor(this.R() * LANES), hp = GRADES[weakGrade(s.dist)].hp; s.enemies.push({ id: this.id(), row: -1, kind: 'skull', g: -1, pts: 50, lane: l, x: this.laneX(l), y: B.y + 80, hp, maxHp: hp, frozen: 0, wob: 0, vy: 160 }); }
  patMarks(B, hard, more, ph2, t = 2.5, cnt) { const s = this.s, p = s.player, R = this.R; B.pt = (ph2 ? t * 0.72 : t) / hard; const n = cnt ?? (ph2 ? 3 : 2) + Math.min(1, more); for (let i = 0; i < n; i++) s.marks.push({ id: this.id(), x: i === 0 ? p.x : 120 + R() * (W - 240), y: p.y - R() * 260, r: 115, t: 1.0 }); this.ev('mochi', {}); }
  patRing(B, hard, more) { B.pt2 = 3.4 / hard; const n = 10 + more * 2; for (let i = 0; i < n; i++) this.shoot(B.x, B.y, (i / n) * Math.PI * 2 + B.age, 360 * hard, 18, 'moon'); this.ev('bossShot', {}); }
  patSpiral(B, hard, more, ph2) { B.pt = 0.11 / hard; B.ang += 0.41; const arms = (ph2 ? 2 : 1) + (more >= 2 ? 1 : 0); for (let i = 0; i < arms; i++) this.shoot(B.x, B.y, B.ang + i * Math.PI * 2 / arms, 360 * hard, 16, 'spark'); }
  patAimed(B, hard) { B.pt2 = 2.3 / hard; const a = this.aim(B.x, B.y); for (let i = -1; i <= 1; i++) this.shoot(B.x, B.y, a + i * 0.16, 560 * hard, 20, 'star'); this.ev('bossShot', {}); }
  patClones(B, hard) { B.pt3 = 2.4; for (const cx of [180, W - 180]) { const a = this.aim(cx, 300); this.shoot(cx, 300, a, 560 * hard, 18, 'spark'); } this.ev('clone', {}); }
  dashTick(B, dt) {
    const p = this.s.player;
    B.x += (B.dx - B.x) * Math.min(1, dt * 4);
    B.y += (B.dashing === 1 ? 1400 : -900) * dt;
    if (B.dashing === 1 && B.y > p.y - 200) B.dashing = 2;
    if (B.dashing === 2 && B.y <= 430) { B.y = 430; B.dashing = 0; }
  }

  bossAct(dt) {
    const s = this.s, B = s.boss, p = s.player;
    if (B.state === 'warn') { B.t -= dt; if (B.t <= 0) { B.state = 'enter'; this.ev('bossEnter', { boss: B.type }); } return; }
    if (B.state === 'enter') { B.y += 520 * dt; if (B.y >= 430) { B.y = 430; B.state = 'fight'; } return; }
    B.age += dt;
    if (B.age > B.limit) { this.bossEnd(false); return; }
    const { hard, more } = bossHard(B.lvl);
    const ph2 = B.phase === 2;
    // 좌우 흔들림
    if (!B.dashing) B.x = W / 2 + Math.sin(B.age * 0.8) * 300;
    B.pt -= dt; B.pt2 -= dt; B.pt3 -= dt;
    let type = B.type;
    if (type === 'final') {
      /* 최종 보스: 다섯 가지 패턴을 6초씩 돌아가며 (바뀔 때 0.8초 쉼) — 해적선 부채 · 달토끼 떡방아 · 라이벌 나선 · 조준 세 발 + 분신 · 돌진 */
      const pat = Math.floor(B.age / 6) % 5;
      if (pat !== B.pat) { B.pat = pat; B.pt = 0.8; B.pt2 = 1.6; B.pt3 = 2.4; this.ev('bossPattern', { pat }); }
      type = ['ghostship', 'moonrabbit', 'rival', 'aim', 'dash'][pat];
      if (type === 'aim') { if (B.pt2 <= 0) this.patAimed(B, hard); if (B.pt3 <= 0) this.patClones(B, hard); if (B.pt <= 0) { B.pt = 3; this.patMinion(B); } return; }
      if (type === 'dash') {
        if (B.pt3 <= 0 && !B.dashing) { B.pt3 = 2.2; B.dashing = 1; B.dx = p.x; this.ev('bossDash', {}); }
        if (B.dashing) this.dashTick(B, dt);
        if (B.pt2 <= 0) this.patRing(B, hard * 0.85, more);
        return;
      }
    }
    if (type === 'ghostship') {
      if (B.pt <= 0) this.patFan(B, hard, more, ph2);
      if (B.pt2 <= 0) this.patCannon(B, hard, more);
      this.cannonTick(B, hard, dt);
      if (B.pt3 <= 0) { B.pt3 = 6; this.patMinion(B); }
    } else if (type === 'moonrabbit') {
      if (B.pt <= 0) this.patMarks(B, hard, more, ph2, 2.5, B.type === 'moonrabbit' ? mochiCount(B.lvl) : undefined);   /* 달토끼 보스만 나온 횟수대로 (최종 보스의 떡방아 차례는 그대로) */
      if (B.pt2 <= 0) this.patRing(B, hard, more);
      if (B.pt3 <= 0 && !B.dashing) { B.pt3 = 7; B.dashing = 1; B.dx = p.x; this.ev('bossDash', {}); }
      if (B.dashing) this.dashTick(B, dt);
    } else if (type === 'elite') {
      /* 정예 보스 (6번째): 해적선 부채 + 조준 대포 + 떡방아 — 세 패턴을 한꺼번에 */
      if (B.pt <= 0) this.patFan(B, hard, more, ph2);
      if (B.pt2 <= 0) this.patCannon(B, hard, more);
      this.cannonTick(B, hard, dt);
      if (B.pt3 <= 0) { B.pt3 = ph2 ? 3.2 : 4.2; const t = B.pt; this.patMarks(B, hard, more, false); B.pt = t; }
    } else {   // rival witch
      if (B.pt <= 0) this.patSpiral(B, hard, more, ph2);
      if (B.pt2 <= 0) this.patAimed(B, hard);
      if (ph2 && B.pt3 <= 0) this.patClones(B, hard);
      // 나선이 너무 촘촘해지지 않게 2초 쏘고 1초 쉼
      if ((B.age % 3) > 2) B.pt = Math.max(B.pt, 0.2);
    }
  }
}
