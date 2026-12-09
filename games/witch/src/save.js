// 저장 (localStorage). load() 는 항상 같은 객체를 돌려주고, save() 로 기록한다.
const KEY = 'witch_whiskers_v1';
let data = null;

function fresh() {
  return {
    v: 1, coins: 800, gems: 30, treats: 6, crystals: 0,
    witch: 'luna', witches: { luna: 1 },
    cats: { cheese: 1 }, equip: ['cheese', null], adopt: 'tuxedo', paws: {},
    boosters: { dash: false, shield: false },
    best: 0, bestDist: 0,
    totals: { runs: 0, dist: 0, kills: 0, bosses: 0, coins: 0, sRank: 0, items: 0, finals: 0 },
    missions: { date: '', list: [] }, daily: { last: '', streak: 0 }, ach: {},
    walk: { cat: null, until: 0 }, ads: { day: '' }, outfit: null, help: { day: '', n: 0, streak: 0 },
    orbs: 1, orbPick: null, outfitAds: 0,   /* 마법 구슬 개수 · 출발 때 쓸 종류(null = 안 씀) · 오로라 망토 광고 모은 횟수 (2026-12-03) */
    skills: {}, seenGrade: -1,   /* 마법 연구 단계(능력 5종 × 8) · 만난 가장 높은 몬스터 등급 (2026-12-08) */
    sens: 'mid',   /* 조작 감도: slow 느리게(예전 그대로) · mid 보통(기본) · fast 빠르게 (2026-12-09 테스터 '한 번에 끝까지') */
    sfx: true, music: true, tutorial: false, tips: {}, createdAt: Date.now(),
  };
}

export function load() {
  if (data) return data;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const f = fresh();
  if (!data || data.v !== 1) data = f;
  for (const k of Object.keys(f)) if (data[k] === undefined) data[k] = f[k];
  for (const k of Object.keys(f.totals)) if (data.totals[k] === undefined) data.totals[k] = 0;
  delete data.weekly;   /* 예전 연습 랭킹용 이번 주 최고 (2026-12-09 연습 랭킹 없앰) — 남아 있어도 안 씀 */
  return data;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(load())); } catch { /* 저장 공간 없음 */ } }
export function reset() { data = fresh(); save(); }
export function todayKey(d = new Date()) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
export function weekKey(d = new Date()) { const t = new Date(d); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return todayKey(t); }
