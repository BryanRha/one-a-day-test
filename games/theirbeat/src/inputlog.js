// 입력 기록 — 도둑 판 한 판의 입력(60Hz)을 줄여 담고, 서버가 같은 sim 으로 다시 돌려 결과를 확인한다(클라이언트 결과를 믿지 않음).
// 한 칸: [같은 입력이 이어진 걸음 수, mx×100, my×100, 단추 비트(1 act · 2 sec · 4 boost · 8 rewind · 16 tool · 32 drop 내려놓기), tapX, tapY]
// 머리: { v: 1, tool: 고른 도둑 도구(없으면 null), start: 시작 자리 번호(파리 S1~S3 · 0 이면 없음), runs: [...] }
import { createSim, step, rewind, score } from './sim.js?v=777828d376';
import { LOOT } from './map.js?v=777828d376';

const q = v => Math.max(-100, Math.min(100, Math.round((v || 0) * 100)));
/* 걸음에 넣기 전에 입력을 기록과 같은 꼴로 맞춘다(소수 둘째 자리 · 탭은 정수) — 화면 · 서버가 같은 값을 쓰게 */
export function quantInput(inp) {
  return { mx: q(inp.mx) / 100, my: q(inp.my) / 100, act: !!inp.act, sec: !!inp.sec, boost: !!inp.boost, tool: !!inp.tool, drop: !!inp.drop, tap: inp.tap ? { x: Math.round(inp.tap.x), y: Math.round(inp.tap.y) } : null };
}
export function newLog(tool = null, start = 0) { const l = { v: 1, tool, runs: [] }; if (start) l.start = start; return l; }
/* 한 걸음 입력을 적는다(step 에 넣은 그대로). rewind 는 그 걸음 앞에 되감기가 일어났다는 표시 */
export function logStep(log, inp, rw = false) {
  const mx = q(inp.mx), my = q(inp.my), b = (inp.act ? 1 : 0) | (inp.sec ? 2 : 0) | (inp.boost ? 4 : 0) | (rw ? 8 : 0) | (inp.tool ? 16 : 0) | (inp.drop ? 32 : 0);
  const tx = inp.tap ? Math.round(inp.tap.x) : null, ty = inp.tap ? Math.round(inp.tap.y) : null;
  const r = log.runs, last = r[r.length - 1];
  if (last && tx === null && last[4] == null && last[1] === mx && last[2] === my && last[3] === b && !(b & 62)) { last[0]++; return; }
  r.push(tx === null ? [1, mx, my, b] : [1, mx, my, b, tx, ty]);
}
/* 기록 → 입력 하나씩 (서버 · 시험 공용) */
export function* readLog(log) {
  for (const e of log.runs) {
    const [n, mx, my, b, tx, ty] = e;
    for (let k = 0; k < n; k++) yield { inp: { mx: mx / 100, my: my / 100, act: !!(b & 1), sec: k === 0 && !!(b & 2), boost: k === 0 && !!(b & 4), tool: k === 0 && !!(b & 16), drop: k === 0 && !!(b & 32), tap: k === 0 && tx != null ? { x: tx, y: ty } : null }, rw: k === 0 && !!(b & 8) };
  }
}
/* 기록을 sim 에 다시 돌림 — 결과 · 점수 · 다시 보기 프레임. maxSteps: 너무 긴 기록 거부(약 6분) · onStep(s): 걸음마다 읽기만(지표 도구) */
export function replayLog(patrol, log, maxSteps = 60 * 60 * 6, maxRewinds = 9, onStep = null) {
  if (!log || log.v !== 1 || !Array.isArray(log.runs) || log.runs.length > 20000) return { ok: false, why: 'bad-log' };
  let total = 0; for (const e of log.runs) { if (!Array.isArray(e) || e.length < 4 || !(e[0] >= 1)) return { ok: false, why: 'bad-entry' }; total += e[0]; }
  if (total > maxSteps) return { ok: false, why: 'too-long' };
  if (log.start != null && !(Number.isInteger(log.start) && log.start >= 0 && log.start < 8)) return { ok: false, why: 'bad-start' };
  const s = createSim(patrol, { tool: log.tool, start: log.start || 0 });
  let rewinds = 0;
  for (const { inp, rw } of readLog(log)) {
    if (rw) { if (!s.over || ++rewinds > maxRewinds) return { ok: false, why: 'bad-rewind' }; rewind(s); }
    if (s.over) continue; /* 끝난 뒤 남은 입력은 무시(되감기 표시가 오면 위에서 처리) */
    step(s, inp); if (onStep) onStep(s);
  }
  const sc = score(s);
  return { ok: true, sim: s, over: s.over || 'quit', t: s.t, bag: s.p.bag.length, rewinds, maxWanted: s.maxWanted, score: sc, steps: total };
}
/* 진행 비율: 순찰 점수에 셀지(30% 미만 = 일부러 잡히기 · 바로 나가기 → 안 셈) */
export const progressOf = r => Math.min(1, r.bag / LOOT.length * 0.7 + Math.min(1, r.t / 60) * 0.3); /* 털 곳 수는 지금 지도(replayLog 가 켬) */
