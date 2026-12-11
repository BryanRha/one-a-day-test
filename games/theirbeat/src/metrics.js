// 지표(기획서 4-3) — 한 판을 걸음마다 지켜보며 센다. 게임(내 판 기록 tb.metrics) · 도구(tools/metrics.mjs: 봇 판 · 내보낸 기록 다시 돌리기)가 같은 코드를 쓴다.
// 판정에는 손대지 않는다(읽기만). 판 하나 = 요약 한 줄 { 아슬아슬 횟수 · 들킴 · 탈출 · 탈출선 · 들어간 문 · 낮 판정을 써 봤나 … }
import * as M from './map.js?v=777828d376';
import { DT, phaseAt } from './sim.js?v=777828d376';

/* 아슬아슬: 수배 없이 눈치가 HI 를 넘었다가 LO 아래로 내려오면 한 번(그사이 수배가 붙으면 안 셈) */
export const CLOSE = { hi: 0.7, lo: 0.5 };
/* 낮 판정 이해: 낮 · 공개 구역 · 평범하게 걸으며(뛰기 · 숙이기 · 수상함 없음) 경비 · 순찰차 눈길 띠 안에 이만큼 이어 있었나 */
export const DAY_WALK_T = 0.5;

export function newMeter() { return { close: 0, armed: false, peak: 0, dayWalk: false, dwT: 0, lastDoor: null, entry: null, rope: 0, ir: 0, steps: 0 }; }
const doorAt = (c, r) => { if (!M.ROOM) return null; for (const id in M.ROOM.doors) if (M.ROOM.doors[id].some(q => q[0] === c && q[1] === r)) return id; return null; };
const inRoom = (c, r) => { const R = M.ROOM && M.ROOM.rect; return !!R && c >= R[0] && c <= R[2] && r >= R[1] && r <= R[3]; };
/* step(s, …) 바로 뒤에 부름 */
export function meterStep(m, s) {
  m.steps++;
  if (s.wanted) m.armed = false; else if (s.notice > CLOSE.hi) m.armed = true; else if (m.armed && s.notice < CLOSE.lo) { m.armed = false; m.close++; }
  if (s.notice > m.peak && !s.wanted) m.peak = s.notice;
  const p = s.p;
  if (M.SCHED && !m.dayWalk) {
    const ok = phaseAt(s.t) === 'day' && p.mode === 'foot' && p.moving && !p.run && !p.crouch && !s.sus && s.wanted === 0 && !M.closedAt(p.x, p.y, s.t) && (s.visBy || []).some(i => s.cops[i] && s.cops[i].type !== 'cam');
    if (ok) { m.dwT += DT; if (m.dwT >= DAY_WALK_T - 1e-9) m.dayWalk = true; } else m.dwT = 0;
  }
  if (M.ROOM && !m.entry && p.mode === 'foot') { const c = Math.floor(p.x / M.T), r = Math.floor(p.y / M.T), d = doorAt(c, r); if (d) m.lastDoor = d; else if (inRoom(c, r)) m.entry = m.lastDoor || '?'; }
}
/* 도구 쓴 횟수(이벤트에서) · 판 요약 */
export function meterEnd(m, s, extra = {}) {
  for (const e of s.events) { if (e.type === 'tool' && e.tool === 'rope') m.rope++; if (e.type === 'tool' && e.tool === 'ir' && e.on) m.ir++; }
  return {
    block: M.LEVEL.id, over: s.over || 'quit', t: Math.round(s.t * 10) / 10, escape: s.over === 'escaped' ? s.escape : null,
    closeCalls: m.close, peak: Math.round(m.peak * 100) / 100, maxWanted: s.maxWanted, detected: s.maxWanted > 0, escaped: s.over === 'escaped',
    entry: m.entry, dayWalk: M.SCHED ? m.dayWalk : null, tool: s.tool || null, rope: m.rope, ir: m.ir, start: s.start || 0, rewinds: s.rewinds || 0,
    bag: s.p.bag.map(b => b.id), haul: s.over === 'escaped' ? s.p.bag.reduce((a, b) => a + b.value, 0) : 0, ...extra,
  };
}
/* 난이도 구간(의뢰 ① · ② · ③ 목표와 맞춤 — 기획서 4-3 첫 시도 성공률 ① 70%+ · ② 40~55% · ③ 20~35%) */
export const tierOf = d => d == null ? null : d < 0.3 ? 1 : d < 0.55 ? 2 : 3;
/* 여러 판 요약 → 기획서 4-3 지표 */
export function summarize(runs) {
  const n = runs.length, frac = (a, b) => b ? Math.round(a / b * 1000) / 1000 : null, cnt = f => runs.filter(f).length;
  const det = runs.filter(r => r.detected), succ = runs.filter(r => r.escaped);
  const dist = (arr, k) => { const o = {}; for (const r of arr) { const v = r[k] || '-'; o[v] = (o[v] || 0) + 1; } return o; };
  const top = o => { const v = Object.values(o), s = v.reduce((a, b) => a + b, 0); return s ? Math.round(Math.max(...v) / s * 1000) / 1000 : null; };
  const cc = runs.map(r => r.closeCalls).sort((a, b) => a - b);
  const firstTry = {}; for (const r of runs) { const tr = r.tier; if (!tr || r.firstTry === false) continue; const o = firstTry[tr] || (firstTry[tr] = { n: 0, ok: 0 }); o.n++; if (r.escaped && !r.rewinds) o.ok++; }
  for (const k in firstTry) firstTry[k].rate = frac(firstTry[k].ok, firstTry[k].n);
  const day = runs.filter(r => r.dayWalk != null), byIdx = i => { const a = day.filter(r => r.runIdx === i); return a.length ? { n: a.length, rate: frac(a.filter(r => r.dayWalk).length, a.length) } : null; };
  const again = runs.filter(r => r.again != null);
  return {
    runs: n, escaped: succ.length, caught: cnt(r => r.over === 'caught'),
    closeCalls: { mean: n ? Math.round(cc.reduce((a, b) => a + b, 0) / n * 100) / 100 : null, median: n ? cc[n >> 1] : null, zero: frac(cnt(r => r.closeCalls === 0), n), over8: frac(cnt(r => r.closeCalls >= 8), n), inBand: frac(cnt(r => r.closeCalls >= 2 && r.closeCalls <= 5), n) },
    escapeAfterDetection: { detected: det.length, escaped: det.filter(r => r.escaped).length, rate: frac(det.filter(r => r.escaped).length, det.length) },
    dayUnderstanding: { runs: day.length, rate: frac(day.filter(r => r.dayWalk).length, day.length), first: byIdx(1), third: byIdx(3) },
    routes: { escapes: dist(succ, 'escape'), entries: dist(succ.filter(r => r.entry !== undefined), 'entry'), topEscape: top(dist(succ, 'escape')), topEntry: top(dist(succ.filter(r => r.entry), 'entry')) },
    firstTry,
    again: again.length ? { n: again.length, rate: frac(again.filter(r => r.again).length, again.length) } : null,
  };
}
