// 저장 (localStorage). load() 는 항상 같은 객체를 돌려주고, save() 로 기록한다.
const KEY = 'panda_blocks_v1';
let data = null;
function fresh() {
  return {
    v: 1, best: 0, plays: 0, lines: 0, bestCombo: 0, tips: {}, sfx: true, music: true,
    stars: 0, skin: 'jewel', skins: { jewel: true }, streak: { last: '', count: 0 }, missions: { date: '', list: [] },
    adv: { season: -1, cleared: 0, winStreak: 0 }, gallery: [], trophies: 0, theme: 0, recent: [], todayBest: { date: '', score: 0 },
    help: { date: '', shown: 0, adv: { n: 0, fails: 0, at: 0 }, short: 0 },
    week: null, ach: {}, advTotal: 0, items: { date: '', ad: 0 },   /* 2026-11-09 QA 시트: 이번 주 미션 · 누적 업적 · 어드벤처 누적 · 판 안 광고 하루 횟수 */
    rows: { date: '', ad: 0 },   /* 2026-12-03 테스터 시트 8: 막혔을 때 광고 '위쪽 두 줄 비우기' 하루 횟수 */
  };
}
export function load() {
  if (data) return data;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const f = fresh();
  if (!data || data.v !== 1) data = f;
  for (const k of Object.keys(f)) if (data[k] === undefined) data[k] = f[k];
  return data;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(load())); } catch { /* */ } }
