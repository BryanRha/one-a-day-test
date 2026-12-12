/* 궤도 스위치 — 진행 저장(키 하나: railswitch_v1) · 깬 역 · 별 · 최고 점수 · 처음 만난 차
   { v: 1, stations: { <역>: { stars, best, plays } }, seen: { <차종>: 처음 본 날 } } */
const KEY = 'railswitch_v1';
function blank() { return { v: 1, stations: {}, seen: {} }; }
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && d.v === 1 ? { ...blank(), ...d } : blank(); } catch (e) { return blank(); }
}
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 저장 못 해도 판은 계속 */ } }
/* 판 끝: 별 · 점수는 더 좋은 것만 남김 */
export function record(station, stars, score) {
  const d = load();
  const s = d.stations[station] || { stars: 0, best: 0, plays: 0 };
  s.stars = Math.max(s.stars, stars); s.best = Math.max(s.best, score); s.plays++;
  d.stations[station] = s; save(d);
  return s;
}
/* 장 완주 장면을 본 적 있나 · 봤다고 기록(12-12 1장 끝판) */
export function chapterSeen(n) { return !!(load().chapters || {})[n]; }
export function markChapter(n) { const d = load(); d.chapters = { ...(d.chapters || {}), [n]: new Date().toISOString().slice(0, 10) }; save(d); }
/* 처음 만난 차면 true(그리고 기록) */
export function firstSeen(kind) {
  const d = load();
  if (d.seen[kind]) return false;
  d.seen[kind] = new Date().toISOString().slice(0, 10); save(d);
  return true;
}
