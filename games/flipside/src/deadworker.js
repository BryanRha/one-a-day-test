/* 플립사이드 막다른 길 확인 일꾼(Web Worker · QA 12-04) — 화면을 멈추지 않고 넓은 해결기를 돌린다
   main.js 가 { id, em(1 뒤집기 · 2 추리 · 3 손), s(지금 판), hist([가까운 것부터 판 …]) } 를 보내면
   단계 TIERS(폭 · 시간)로 풀어 보고 → { id, res: 'alive' | 'dead' | 'unknown', k(몇 수 전으로 가면 풀리나 · 0 = 모름) }
   tools/deadsim.js 가 같은 단계로 무작위 판 수천 개를 재서 놓침 · 헛경보를 센다 */
/* global importScripts */
importScripts('rules.js', 'rules2.js', 'rulesW.js');
const ENG = { 1: self.FS, 2: self.FS2, 3: self.FSW };
const TIERS = [[60, 300], [250, 1500], [600, 4000], [1500, 15000]];
const tiles = s => s.cols.reduce((a, c) => a + c.length, 0) + (s.tray ? s.tray.length : 0);
const wide = s => tiles(s) <= 40 || s.flipLimit > 0 || s.flipMax > 0;
const solveT = (em, F, s, w, ms) => (em === 2 ? F.solve(s, w, 200, { ms, timeout: 1 }) : F.solve(s, w, 240, { ms, timeout: 1 }));
self.onmessage = e => {
  const { id, em, s, hist } = e.data, F = ENG[em];
  if (!F) { self.postMessage({ id, res: 'unknown', k: 0 }); return; }
  if (F.won(s)) { self.postMessage({ id, res: 'alive', k: 0 }); return; }
  let res = F.isStuck(s) ? 'dead' : null, r = null;
  if (!res) {
    for (const [w, ms] of TIERS) { r = solveT(em, F, s, w, ms); if (r && r.path) { res = 'alive'; break; } }
    if (!res) res = r && r.timeout ? 'unknown' : 'dead';
    /* 작은 판(타일 40장 이하) · 뒤집기 횟수 판(얼음 · 건넴)은 '막다른 길'을 말하기 전에 아주 넓게 한 번 더 — 헛경보 0(deadsim)
       12-06: 얼음이 6장 큰 판(60 · 48장)에도 다시 나와 '타일 수'만으로는 얼음 판을 못 가림 → 횟수 제한 판이면 크기와 상관없이 */
    if (res === 'dead' && wide(s)) { const q = solveT(em, F, s, 3000, 25000); if (q && q.path) res = 'alive'; }
  }
  let k = 0;
  if (res === 'dead') for (let i = 0; i < hist.length && !k; i++) { for (const [w, ms] of TIERS.slice(0, 3)) { const q = solveT(em, F, hist[i], w, ms); if (q && q.path) { k = i + 1; break; } } }
  self.postMessage({ id, res, k });
};
