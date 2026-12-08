// 게임 밖 성장: 마녀 강화 · 고양이 입양/성장 · 미션 · 출석 · 업적 · 산책 · 상점 · 주간 랭킹
// 확률형 뽑기 없음 — 고양이는 비행 중 모은 발바닥 도장으로 "정해 둔 고양이"를 입양한다.
import { load, save, todayKey, weekKey } from './save.js?v=0.99.162';

export const WITCH_INFO = {
  luna: { name: '루나', title: '별빛 마녀', desc: '별빛 마법탄 · 코인 +10%', unlock: null, color: 0xB89AFF },
  pia: { name: '피아', title: '불꽃 마녀', desc: '불꽃탄 · 처치 시 양옆에 불똥', unlock: { coins: 15000 }, color: 0xFF7A8A },
  ciel: { name: '시엘', title: '얼음 마녀', desc: '얼음탄 · 5발마다 빙결 (피해 1.5배)', unlock: { gems: 120 }, color: 0x7AD8FF },
  volt: { name: '볼트', title: '번개 마녀', desc: '번개탄 · 3발마다 옆 칸 연쇄', unlock: { crystals: 30 }, color: 0xFFE14D },
};
export const WITCH_ORDER = ['luna', 'pia', 'ciel', 'volt'];
/* 마녀(무기) 강화 [원작 숫자 그대로 · 2026-12-08]: 상한 Lv50 · Lv m → m+1 = (m+2) × 100 코인 · 합계 132,300
   예전(v1.12.1): 상한 30 · 300 × 1.19^(m-1) (Lv29→30 한 번에 약 39,000 · 합계 약 243,000) → 첫 강화 300 은 같고 뒤로 갈수록 훨씬 쌈
   기존 저장의 레벨(≤30)은 그대로 이어짐 (core/run.js witchPower 가 Lv30 까지 예전과 같은 힘) */
export const WITCH_MAX = 50;
// 마법탄 단계 (마녀 레벨 5 · 10 · 20 · 30 · 40 · 50 에서 진화)
export const SHOT_TIERS = [5, 10, 20, 30, 40, 50];
export const shotTier = lv => SHOT_TIERS.filter(v => lv >= v).length + 1;
/* 성장 비용 = 원작 모양 (m+2)×100 · (n+1)×2,000 에 배수를 곱한 비례 환산 [추정 · 사업 2026-12-08]
   우리 판은 별가루 교환(10 → 코인 3,000)이 있어서 원작 숫자 그대로면 무과금 3~4일에 Lv50 · 9일에 연구 끝 (tools/growth_sim.js)
   → 마녀 배수는 Lv1 ×1.1 에서 Lv40 ×6 까지 천천히 올림(첫 판들은 한두 판에 한 번 강화 = 성장 손맛) · 연구는 ×5
   → 무과금 하루 6판: Lv30 ≈ 예전과 같은 9~10일 · Lv50 ≈ 3주 · 연구 다 함 ≈ 6주+ */
export const COST_K = lv => Math.min(6, 1 + lv / 8);
export const SKILL_K = 5;
export const witchUpCost = lv => Math.round(COST_K(lv) * (lv + 2) * 10) * 10;
/* 마법 연구 [원작: 판 안 아이템 강화 5종 × 8단계 · n → n+1 = (n+1) × 2,000 · 한 종 72,000]: 판 중 아이템 · 마법탄이 오래감 */
export const SKILLS = {
  twin: { name: '쌍둥이 마법', unit: '초', base: 10, step: 1, icon: 'item_twin', desc: '탄이 두 줄로' },
  magnet: { name: '방울 자석', unit: '초', base: 10, step: 1, icon: 'item_magnet', desc: '코인 · 보석을 끌어당김' },
  star: { name: '별가루 ×2', unit: '초', base: 10, step: 1, icon: 'item_star', desc: '점수 두 배' },
  dash: { name: '혜성 대시', unit: '초', base: 1.5, step: 0.15, icon: 'item_dash', desc: '무적 돌진 · 충격파' },
  orb: { name: '마법 구슬', unit: '초', base: 15, step: 1, icon: 'orb_fan', desc: '마법탄 지속' },
};
export const NEW_GRADE_GEMS = 2;
export const SKILL_ORDER = ['twin', 'magnet', 'star', 'dash', 'orb'];
export const SKILL_MAX = 8;
export const skillCost = n => SKILL_K * (n + 1) * 2000;
export const skillLevel = id => (load().skills || {})[id] || 0;
export const skillValue = (id, n = skillLevel(id)) => +(SKILLS[id].base + SKILLS[id].step * n).toFixed(2);
export function upgradeSkill(id) {
  const d = load(), n = (d.skills[id] || 0);
  if (n >= SKILL_MAX || !pay({ coins: skillCost(n) })) return false;
  d.skills[id] = n + 1; save(); return true;
}
/* 다음 강화까지 (결과 화면 '성장 막대'): 무기 먼저, 무기가 최대면 가장 싼 연구 */
export function nextGoal() {
  const d = load(), lv = d.witches[d.witch] || 1;
  if (lv < WITCH_MAX) return { kind: 'witch', name: `${WITCH_INFO[d.witch].name} Lv${lv + 1}`, cost: witchUpCost(lv) };
  const id = SKILL_ORDER.filter(k => (d.skills[k] || 0) < SKILL_MAX).sort((a, b) => (d.skills[a] || 0) - (d.skills[b] || 0))[0];
  return id ? { kind: 'skill', id, name: `${SKILLS[id].name} ${(d.skills[id] || 0) + 1}단계`, cost: skillCost(d.skills[id] || 0) } : null;
}

export const CAT_INFO = {
  cheese: { name: '치즈', paws: 0, desc: '털뭉치 공격' },
  tuxedo: { name: '턱시도', paws: 12, desc: '털뭉치 공격' },
  tabby: { name: '고등어', paws: 16, desc: '털뭉치 공격' },
  calico: { name: '삼색이', paws: 22, desc: '털뭉치 공격' },
  russian: { name: '러시안블루', paws: 18, desc: '아이템·코인 끌어당기기' },
  persian: { name: '페르시안', paws: 26, desc: '주기적으로 보호막' },
  munchkin: { name: '먼치킨', paws: 20, desc: '코인 획득 +10%' },
  ragdoll: { name: '랙돌', paws: 32, desc: '주기적으로 보호막' },
  mainecoon: { name: '메인쿤', paws: 28, desc: '간식 발견 · 산책 보상↑' },
  siamese: { name: '샴', paws: 24, desc: '간식 발견 · 산책 보상↑' },
  scottish: { name: '스코티시', paws: 30, desc: '간식 발견 · 산책 보상↑' },
  sphynx: { name: '스핑크스', paws: 40, desc: '간식 발견 · 산책 보상↑' },
};
export const CAT_ORDER = Object.keys(CAT_INFO);
export const CAT_MAX = 20;
export const catUpCost = lv => ({ treats: 1 + Math.floor(lv * 0.8), coins: 200 * lv });
export const ROLE_NAME = { attack: '공격', support: '지원', explore: '탐험' };

export const BOOSTERS = { dash: { name: '출발 대시', cost: 400, desc: '시작하자마자 혜성 대시' }, shield: { name: '보호막', cost: 250, desc: '한 번 막아 주는 보호막' } };
export const REVIVE_COST = [5, 10, 20];
export const REVIVE_MAX = REVIVE_COST.length;   /* 한 판 이어하기 전체 상한 (별가루 · 원어데이 합쳐서) */
export const OAD_REVIVE_MAX = 2;                /* 원어데이 이어하기: 첫 번째 광고 또는 🪙20 · 두 번째 🪙40 · 세 번째 없음 */
export const REVIVE_SEC = 10;                   /* 이어하기 창 카운트다운 (8초 이상 — 압박하지 않기) */

// 이어하기 권유 판단 — "희망일 때 권하고, 좌절일 때 선물한다"
//   early: 초반 실패(처음 3판 · 30초 안 · 400m 안) → 창 없이 바로 칭찬 결과
//   record: 신기록 비행 중 · near: 최고 기록의 70% 이상 · boss: 보스 체력 35% 이하 → 원어데이 이어하기까지 권유
//   none: 그 밖 → 예전처럼 별가루 이어하기만 (별가루가 있을 때)
export function reviveMood({ dist, best, runs, t, bossHp }) {
  if (runs < 3 || t < 30 || dist < 400) return 'early';
  if (best > 0 && dist >= best) return 'record';
  if (best > 0 && dist >= best * 0.7) return 'near';
  if (bossHp != null && bossHp <= 0.35) return 'boss';
  return 'none';
}
// 원어데이 보상형 광고: 게임 쪽 하루 횟수 (앱의 게임당 한도와 별개로 자리별로 아끼기)
export const AD_DAY = { coins2x: 3, walk: 2, shop: 2, orb: 2, outfit: 2 };
/* 판 중 마법탄 (테스터 시트 2 · 3): 마법 구슬은 팔지 않음 — 비행 중 드랍 · 보스 격파(1개) · 미션 · 광고(하루 2번)로만
   모아 둔 구슬은 출발 때 1개 써서 고른 마법탄으로 시작 (Lv1 · 20초) */
export const SHOT_INFO = {
  fan: { name: '별 부채', desc: '여러 갈래로 퍼져요', color: 0xFFD95A, css: '#FFE14D' },
  lance: { name: '달빛 창', desc: '줄줄이 꿰뚫어요', color: 0x9AF0FF, css: '#BFF6FF' },
  moth: { name: '반딧불 나비', desc: '알아서 쫓아가요', color: 0xB8FF7A, css: '#C8FF9A' },
  bloom: { name: '꽃불 폭탄', desc: '맞으면 둘레까지 터져요', color: 0xFF7AB8, css: '#FF9EC4' },
};
export const SHOT_ORDER = ['fan', 'lance', 'moth', 'bloom'];
export function setOrbPick(kind) { const d = load(); d.orbPick = kind && SHOT_INFO[kind] ? kind : null; save(); }
/* 출발 때: 고른 종류가 있고 구슬이 있으면 1개 쓰고 그 종류를 돌려줌 */
export function useStartOrb() { const d = load(); if (!d.orbPick || !SHOT_INFO[d.orbPick] || d.orbs <= 0) return null; d.orbs--; save(); return d.orbPick; }
/* 상점 '광고 보고 별가루': 광고 1회 = 🪙20 값 = 별가루 20 (별가루 100 = 🪙100 과 같은 교환비 · bm-policy 3장) */
export const AD_GEMS = 20;
export function adLeft(place) { const d = load(); if (!d.ads || d.ads.day !== todayKey()) return AD_DAY[place]; return Math.max(0, AD_DAY[place] - (d.ads[place] || 0)); }
export function adUse(place) { const d = load(); if (!d.ads || d.ads.day !== todayKey()) d.ads = { day: todayKey() }; d.ads[place] = (d.ads[place] || 0) + 1; save(); }

export const ZONES = ['별빛 마을', '속삭이는 숲', '구름 바다', '호박 언덕', '달빛 성'];
export const BOSS_NAME = { ghostship: '유령 해적선', moonrabbit: '달토끼 대장', rival: '라이벌 마녀 노아', elite: '진홍 유령선', final: '그림자 여왕' };
export const ITEM_NAME = { twin: '쌍둥이 마법!', magnet: '방울 자석!', star: '별가루 ×2!', dash: '혜성 대시!' };

// ── 마녀 ──────────────────────────────────────────────
export function witchLevel(id) { return load().witches[id] || 0; }
export function canAfford(cost) { const d = load(); return Object.entries(cost).every(([k, v]) => (d[k] || 0) >= v); }
export function pay(cost) { const d = load(); if (!canAfford(cost)) return false; for (const [k, v] of Object.entries(cost)) d[k] -= v; save(); return true; }
export function unlockWitch(id) { const d = load(); if (d.witches[id] || !pay(WITCH_INFO[id].unlock)) return false; d.witches[id] = 1; d.witch = id; save(); return true; }
export function upgradeWitch(id) {
  const d = load(), lv = d.witches[id];
  if (!lv || lv >= WITCH_MAX || !pay({ coins: witchUpCost(lv) })) return false;
  d.witches[id] = lv + 1; save(); return true;
}

// ── 고양이 ────────────────────────────────────────────
export function catLevel(id) { return load().cats[id] || 0; }
export function setAdopt(id) { const d = load(); if (d.cats[id]) return; d.adopt = id; save(); }
export function addPaws(n) {
  const d = load();
  if (!d.adopt || !n) return null;
  d.paws[d.adopt] = (d.paws[d.adopt] || 0) + n;
  save();
  return d.adopt;
}
export function canAdopt(id) { const d = load(); return !d.cats[id] && (d.paws[id] || 0) >= CAT_INFO[id].paws; }
export function adopt(id) {
  const d = load();
  if (!canAdopt(id)) return false;
  d.cats[id] = 1; d.paws[id] = 0;
  if (!d.equip[1]) d.equip[1] = id; else if (!d.equip[0]) d.equip[0] = id;
  d.adopt = CAT_ORDER.find(c => !d.cats[c]) || null;
  save(); return true;
}
export function upgradeCat(id) {
  const d = load(), lv = d.cats[id];
  if (!lv || lv >= CAT_MAX || !pay(catUpCost(lv))) return false;
  d.cats[id] = lv + 1; save(); return true;
}
export function toggleEquip(id) {
  const d = load();
  if (!d.cats[id]) return;
  const i = d.equip.indexOf(id);
  if (i >= 0) d.equip[i] = null;
  else { const free = d.equip.indexOf(null); d.equip[free >= 0 ? free : 1] = id; }
  if (d.walk.cat === id) d.walk = { cat: null, until: 0 };
  save();
}

// ── 산책 (탐험): 고양이 한 마리를 보내면 일정 시간 뒤 보상 ──────────
export const WALK_MIN = 30;
export function walkReward(id) {
  const lv = catLevel(id), explorer = ['mainecoon', 'siamese', 'scottish', 'sphynx'].includes(id);
  return { coins: 300 + lv * 60 + (explorer ? 300 : 0), treats: 1 + Math.floor(lv / 5) + (explorer ? 2 : 0) };
}
export function startWalk(id) { const d = load(); if (d.walk.cat || !d.cats[id] || d.equip.includes(id)) return false; d.walk = { cat: id, until: Date.now() + WALK_MIN * 60000 }; save(); return true; }
export function walkLeft() { const d = load(); return d.walk.cat ? Math.max(0, d.walk.until - Date.now()) : 0; }
// 바로 받기 값 (docs/bm-policy.md 2-1 '즉시 완성', 2026-10-29): 30분 산책 = 5 × 남은 비율 → 올림 · 최소 1 · 10초 미만이면 0(버튼 숨김)
//   골드는 서버 SHOP.witch instN(N골드) 등급 · 별가루도 같은 값 (예전: 1분 남아도 5 고정)
export const WALK_FULL = 5, WALK_MIN_MS = 10e3;
export const walkCost = (left = walkLeft()) => (left >= WALK_MIN_MS ? Math.max(1, Math.min(WALK_FULL, Math.ceil(WALK_FULL * left / (WALK_MIN * 60000)))) : 0);
// skip: true = 별가루(walkCost)로 바로 · 'free' = 원어데이(광고 · 골드)로 이미 값을 치름
export function finishWalk(skipWithGems = false) {
  const d = load();
  if (!d.walk.cat) return null;
  if (walkLeft() > 0 && skipWithGems !== 'free') { const c = Math.max(1, walkCost()); if (!skipWithGems || !pay({ gems: c })) return null; }
  const r = walkReward(d.walk.cat);
  d.coins += r.coins; d.treats += r.treats; d.walk = { cat: null, until: 0 };
  save(); return r;
}

// ── 일일 미션 (날마다 3개) ─────────────────────────────
const MISSION_POOL = [
  { id: 'dist1', kind: 'runDist', goal: 1000, text: '한 번에 1,000m 날기', reward: { gems: 3 } },
  { id: 'dist2', kind: 'runDist', goal: 2500, text: '한 번에 2,500m 날기', reward: { gems: 6 } },
  { id: 'kills', kind: 'kills', goal: 300, text: '몬스터 300마리 물리치기', reward: { coins: 600 } },
  { id: 'kills2', kind: 'kills', goal: 800, text: '몬스터 800마리 물리치기', reward: { gems: 5 } },
  { id: 'coins', kind: 'coins', goal: 400, text: '코인 400개 모으기', reward: { treats: 2 } },
  { id: 'boss', kind: 'bosses', goal: 1, text: '보스 1마리 물리치기', reward: { gems: 4 } },
  { id: 'boss3', kind: 'bosses', goal: 3, text: '보스 3마리 물리치기', reward: { crystals: 3 } },
  { id: 'items', kind: 'items', goal: 5, text: '마법 아이템 5개 줍기', reward: { coins: 500 } },
  { id: 'runs', kind: 'runs', goal: 5, text: '5번 비행하기', reward: { treats: 2 } },
  { id: 'orbs', kind: 'orbs', goal: 4, text: '마법 구슬 4개 먹기', reward: { orbs: 2 } },
  /* 2026-12-08: 손맛 장치를 쓰게 하는 미션 (한 줄 전멸 · 가까이서 ×5 · 보스 S 이상) */
  { id: 'allkill', kind: 'allKills', goal: 5, text: '한 줄 전부 잡기 5번', reward: { gems: 4 } },
  { id: 'close5', kind: 'close5', goal: 15, text: '바로 앞에서 ×5 처치 15번', reward: { coins: 1500 } },
  { id: 'sboss', kind: 'sRank', goal: 2, text: '보스 S 이상 2번', reward: { gems: 5 } },
];
export function missions() {
  const d = load(), day = todayKey();
  if (d.missions.date !== day) {
    let h = 0; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const pool = MISSION_POOL.slice(), list = [];
    while (list.length < 3) { h = (h * 1103515245 + 12345) >>> 0; const m = pool.splice(h % pool.length, 1)[0]; if (!list.some(x => x.kind === m.kind)) list.push({ id: m.id, prog: 0, claimed: false }); }
    d.missions = { date: day, list };
    save();
  }
  return d.missions.list.map(m => ({ ...MISSION_POOL.find(p => p.id === m.id), ...m, done: m.prog >= MISSION_POOL.find(p => p.id === m.id).goal }));
}
export function claimMission(id) {
  const d = load(), m = d.missions.list.find(x => x.id === id), def = MISSION_POOL.find(p => p.id === id);
  if (!m || m.claimed || m.prog < def.goal) return null;
  m.claimed = true; for (const [k, v] of Object.entries(def.reward)) d[k] += v; save(); return def.reward;
}

// ── 업적 (단계별) ─────────────────────────────────────
export const ACHIEVEMENTS = [
  { id: 'best', text: '최고 거리 {g}m', stat: () => load().bestDist, goals: [1000, 3000, 6000, 10000, 20000], reward: [5, 10, 20, 30, 50] },
  { id: 'kills', text: '몬스터 {g}마리 처치', stat: () => load().totals.kills, goals: [500, 3000, 10000, 30000, 100000], reward: [5, 10, 15, 25, 40] },
  { id: 'bosses', text: '보스 {g}마리 처치', stat: () => load().totals.bosses, goals: [1, 10, 30, 100, 300], reward: [5, 10, 15, 25, 40] },
  { id: 'cats', text: '고양이 {g}마리 가족', stat: () => Object.keys(load().cats).length, goals: [2, 4, 6, 9, 12], reward: [10, 15, 20, 30, 60] },
  { id: 'srank', text: '보스 S랭크 {g}번', stat: () => load().totals.sRank, goals: [1, 5, 20, 60, 150], reward: [5, 10, 15, 25, 40] },
  { id: 'dist', text: '누적 비행 {g}m', stat: () => load().totals.dist, goals: [10000, 50000, 200000, 500000, 1000000], reward: [5, 10, 20, 30, 50] },
  { id: 'final', text: '그림자 여왕 {g}번 격파', stat: () => load().totals.finals, goals: [1, 3, 10, 30, 100], reward: [30, 30, 40, 50, 80] },
  { id: 'grades', text: '몬스터 {g}종 만나기', stat: () => (load().seenGrade ?? -1) + 1, goals: [3, 5, 7, 8, 13], reward: [5, 10, 20, 30, 60] },
];
export function achState(a) {
  const tier = load().ach[a.id] || 0, done = tier >= a.goals.length;
  const goal = a.goals[Math.min(tier, a.goals.length - 1)];
  return { tier, done, goal, val: a.stat(), ready: !done && a.stat() >= goal, reward: done ? 0 : a.reward[tier], text: a.text.replace('{g}', goal.toLocaleString()) };
}
export function claimAch(id) {
  const a = ACHIEVEMENTS.find(x => x.id === id), st = achState(a);
  if (!st.ready) return 0;
  const d = load(); d.ach[id] = st.tier + 1; d.gems += st.reward; save(); return st.reward;
}
export function notices() {
  return {
    missions: missions().some(m => m.done && !m.claimed),
    ach: ACHIEVEMENTS.some(a => achState(a).ready),
    daily: load().daily.last !== todayKey(),
    cats: CAT_ORDER.some(canAdopt) || (load().walk.cat && walkLeft() === 0),
  };
}

// ── 출석 (7일 주기) ────────────────────────────────────
export const DAILY = [{ coins: 500 }, { treats: 3 }, { gems: 5 }, { coins: 1500 }, { treats: 5 }, { crystals: 5 }, { gems: 20 }];
export function dailyState() { const d = load(); return { day: d.daily.streak % 7, can: d.daily.last !== todayKey() }; }
export function claimDaily() {
  const d = load(); if (d.daily.last === todayKey()) return null;
  const r = DAILY[d.daily.streak % 7];
  for (const [k, v] of Object.entries(r)) d[k] += v;
  d.daily.streak++; d.daily.last = todayKey(); save(); return r;
}

// ── 비행 결과 반영 ─────────────────────────────────────
export function applyRun(r) {
  const d = load(), out = { newBest: false, adopted: null };
  d.coins += r.coins; d.gems += r.gems; d.treats += r.treats; d.crystals += r.crystals;
  d.orbs += r.bosses || 0;   /* 보스 격파 보상: 마법 구슬 1개씩 */
  const pawCat = addPaws(r.paws);
  out.pawCat = pawCat;
  if (r.score > d.best) { d.best = r.score; out.newBest = true; }
  if (r.dist > d.bestDist) d.bestDist = r.dist;
  const wk = weekKey();
  if (d.weekly.week !== wk) d.weekly = { week: wk, best: 0 };
  d.weekly.best = Math.max(d.weekly.best, r.score);
  const t = d.totals;
  t.runs++; t.dist += r.dist; t.kills += r.kills; t.bosses += r.bosses; t.coins += r.coins; t.sRank += r.sRank; t.items += r.items; t.finals += r.finals || 0;
  /* 처음 만난 몬스터 (등급) — 결과 화면 '새로 만난 몬스터' · 업적 */
  out.newGrades = [];
  if (r.grade != null) { for (let g = (d.seenGrade ?? -1) + 1; g <= r.grade; g++) out.newGrades.push(g); d.seenGrade = Math.max(d.seenGrade ?? -1, r.grade); }
  /* 처음 만난 몬스터 한 종마다 별가루 2 (1~2등급은 첫 판에 바로 만나니 3등급부터) — 도감 보상 */
  out.gradeGems = out.newGrades.filter(g => g >= 2).length * NEW_GRADE_GEMS; d.gems += out.gradeGems;
  missions();
  for (const m of d.missions.list) {
    const def = MISSION_POOL.find(p => p.id === m.id);
    const add = { runDist: 0, kills: r.kills, coins: r.coins, bosses: r.bosses, items: r.items, runs: 1, orbs: r.orbsGot || 0, allKills: r.allKills || 0, close5: r.close5 || 0, sRank: r.sRank || 0 }[def.kind];
    m.prog = def.kind === 'runDist' ? Math.max(m.prog, r.dist) : m.prog + add;
  }
  save();
  return out;
}

// ── 주간 랭킹 (연습 상대: 게임 속 마녀들) ─────────────────
const RIVALS = [['노아', 'rival'], ['세라', 'luna'], ['미르', 'ciel'], ['하루', 'pia'], ['비비', 'volt'], ['토토', 'luna'], ['엘라', 'ciel'], ['코코', 'pia'], ['모모', 'volt'], ['리리', 'luna']];
export function ranking() {
  const d = load(), wk = weekKey();
  let h = 0; for (const c of wk) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const scale = Math.max(30000, d.best * 0.9);
  const list = RIVALS.map(([name, w], i) => { h = (h * 1103515245 + 12345) >>> 0; return { name, w, score: Math.round(scale * (2.2 - i * 0.2) * (0.8 + (h % 400) / 1000) / 10) * 10 }; });
  list.push({ name: '나', w: d.witch, score: d.weekly.week === wk ? d.weekly.best : 0, me: true });
  list.sort((a, b) => b.score - a.score);
  return list;
}

// ── 상점 (게임 재화 교환만 — 현금 결제는 출시 단계에서 연결) ─────
export const SHOP = [
  { id: 'c1', give: { coins: 3000 }, cost: { gems: 10 }, label: '코인 3,000' },
  { id: 'c2', give: { coins: 10000 }, cost: { gems: 30 }, label: '코인 10,000' },
  { id: 't1', give: { treats: 5 }, cost: { gems: 8 }, label: '간식 5개' },
  { id: 't2', give: { treats: 5 }, cost: { crystals: 4 }, label: '간식 5개' },
  { id: 'g1', give: { gems: 10 }, cost: { crystals: 6 }, label: '별가루 10' },
  { id: 'p1', give: { paws: 5 }, cost: { gems: 15 }, label: '발바닥 도장 5' },
];
// 원어데이 골드 상품 (가격은 서버 gold.js SHOP.witch 가 정함 · 여기는 효과만)
export const OAD_SHOP = [{ id: 'gems100', give: { gems: 100 }, label: '별가루 100' }];
export function grant(give) { const d = load(); for (const [k, v] of Object.entries(give)) d[k] += v; save(); }
export function buy(id) {
  const it = SHOP.find(s => s.id === id), d = load();
  if (it.give.paws && !d.adopt) return false;
  if (!pay(it.cost)) return false;
  for (const [k, v] of Object.entries(it.give)) { if (k === 'paws') addPaws(v); else d[k] += v; }
  save(); return true;
}
