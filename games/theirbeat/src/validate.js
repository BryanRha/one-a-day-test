// 검증 봇 3단계 — 통과해야 순찰을 올릴 수 있다(막힘 0)
//  ㉠ 안 들키고 다 털고 걸어서 나가는 길이 있는가 (시간축 길찾기 · 순찰이 40초 주기라 정확히 셈)
//  ㉡ 수배 3단계에서 걸어서도 · 차로도 빠져나갈 길이 있는가 (실제 게임 엔진으로 탈출 봇을 여러 번)
//  ㉢ 바리케이드가 차 탈출선을 다 막지 않는가
import * as M from './map.js?v=0.99.137';
import { cone, inPoly, los, polyBox } from './vision.js?v=0.99.137';
import { carAt, guardAt, camAngle, PERIOD } from './patrol.js?v=0.99.137';
import { createSim, step, copView, forceWanted, inShade, inLamp, TUNE } from './sim.js?v=0.99.137';
import { escapeBot, planBot, carField, barBlock } from './bots.js?v=0.99.137';

const DTV = 0.25, P = PERIOD / DTV, N = M.GC * M.GR;
const WALK = M.buildWalkGrid();
const SHADE = new Uint8Array(N), ESC = new Uint8Array(N), LOOTC = new Int8Array(N).fill(-1), LAMPC = [];
for (let r = 0; r < M.GR; r++) for (let c = 0; c < M.GC; c++) {
  const i = r * M.GC + c, x = c * M.C + 8, y = r * M.C + 8;
  if (inShade(x, y)) SHADE[i] = 1;
  if (M.ESCAPES.some(e => x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h)) ESC[i] = 1;
  M.LOOT.forEach(l => { if (Math.hypot(l.x - x, l.y - y) < l.r - 6) LOOTC[i] = l.id; });
  if (WALK[i] && inLamp(x, y)) LAMPC.push(i);
}
export function copsAt(patrol, t) {
  const out = [];
  if (patrol.car && patrol.car.route && patrol.car.route.length >= 2) out.push({ type: 'car', ...carAt(patrol.car, t) });
  (patrol.guards || []).forEach(g => g.path && g.path.length && out.push({ type: 'guard', ...guardAt(g, t) }));
  (patrol.cams || []).forEach(c => out.push({ type: 'cam', x: c.x, y: c.y, a: camAngle(c, t) }));
  for (const c of out) { const v = copView(c); c.poly = cone(v.x, v.y, c.a, v.fov, v.range, v.n); }
  return out;
}
/* 40초 동안 0.25초마다 '보이는 칸' — 시간줄 표시에도 씀 */
export function unsafeRaster(patrol) {
  const U = new Uint8Array(P * N);
  for (let k = 0; k < P; k++) for (const sub of [0, 0.125]) {
    const cops = copsAt(patrol, k * DTV + sub), base = k * N;
    for (const c of cops) {
      const [x0, y0, x1, y1] = polyBox(c.poly);
      for (let r = Math.max(0, Math.floor(y0 / M.C)); r <= Math.min(M.GR - 1, Math.floor(y1 / M.C)); r++) for (let cc = Math.max(0, Math.floor(x0 / M.C)); cc <= Math.min(M.GC - 1, Math.floor(x1 / M.C)); cc++)
        if (inPoly(c.poly, cc * M.C + 8, r * M.C + 8)) U[base + r * M.GC + cc] = 1;
      if (c.type !== 'cam') { const rad = c.type === 'guard' ? 24 : 44; for (let r = Math.floor((c.y - rad) / M.C); r <= Math.floor((c.y + rad) / M.C); r++) for (let cc = Math.floor((c.x - rad) / M.C); cc <= Math.floor((c.x + rad) / M.C); cc++) if (r >= 0 && cc >= 0 && r < M.GR && cc < M.GC && Math.hypot(cc * M.C + 8 - c.x, r * M.C + 8 - c.y) < rad) U[base + r * M.GC + cc] = 1; }
    }
    for (const i of LAMPC) { if (U[base + i]) continue; const x = (i % M.GC) * M.C + 8, y = ((i / M.GC) | 0) * M.C + 8; for (const c of cops) if (c.type !== 'cam' && Math.hypot(c.x - x, c.y - y) < TUNE.lampSee && los(c.x, c.y, x, y)) { U[base + i] = 1; break; } }
  }
  return U;
}
const cellOf = (x, y) => Math.floor(y / M.C) * M.GC + Math.floor(x / M.C);
const holdSteps = id => Math.ceil(M.LOOT[id].hold / DTV) + 1;

export function stageA(patrol, U) {
  U = U || unsafeRaster(patrol);
  const FULL = (1 << M.LOOT.length) - 1, KMAX = P * 5;
  const vis = new Uint8Array(N * P), par = new Uint8Array(N * P * 8), buckets = [];
  const safe = (i, k) => !U[(k % P) * N + i], safeStay = (i, k) => SHADE[i] || safe(i, k);
  const start = cellOf(M.START.x, M.START.y);
  const push = (i, k, m, code) => { const key = i * P + (k % P); if (vis[key] & (1 << m)) return false; vis[key] |= 1 << m; par[key * 8 + m] = code; (buckets[k] || (buckets[k] = [])).push(i * 8 + m); return true; };
  push(start, 0, 0, 7);
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const reached = new Uint8Array(1 << M.LOOT.length);
  let goal = null;
  for (let k = 0; k < KMAX && !goal; k++) {
    const b = buckets[k]; if (!b) continue; buckets[k] = null;
    for (const it of b) {
      const i = it >> 3, m = it & 7, c = i % M.GC, r = (i / M.GC) | 0;
      reached[m] = 1;
      if (m === FULL && ESC[i]) { goal = { i, k, m }; break; }
      if (safeStay(i, k + 1)) push(i, k + 1, m, 1);
      for (let d = 0; d < 4; d++) { const nc = c + D[d][0], nr = r + D[d][1]; if (nc < 0 || nr < 0 || nc >= M.GC || nr >= M.GR) continue; const j = nr * M.GC + nc; if (WALK[j] && safe(j, k + 1)) push(j, k + 1, m, 2 + d); }
      const l = LOOTC[i];
      if (l >= 0 && !(m & (1 << l))) { const h = holdSteps(l); let ok = true; for (let q = 1; q <= h; q++) if (!safeStay(i, k + q)) { ok = false; break; } if (ok) push(i, k + h, m | (1 << l), 6); }
    }
  }
  if (!goal) {
    const miss = M.LOOT.filter(l => !reached.some((v, m) => v && (m & (1 << l.id))));
    const msg = miss.length ? miss.map(l => l.name).join(' · ') + '까지 안 들키고 갈 길이 없어요' : '다 털고 안 들키고 나갈 길이 없어요';
    return { ok: false, msg, where: miss.length ? miss.map(l => ({ x: l.x, y: l.y })) : M.ESCAPES.map(e => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 })) };
  }
  /* 길 되짚기 */
  const steps = []; let { i, k, m } = goal;
  for (let guard = 0; guard < KMAX * 2; guard++) {
    const code = par[(i * P + (k % P)) * 8 + m];
    steps.push({ k, x: (i % M.GC) * M.C + 8, y: ((i / M.GC) | 0) * M.C + 8 });
    if (code === 7) break;
    if (code === 1) k -= 1;
    else if (code >= 2 && code <= 5) { const d = D[code - 2]; i = i - d[0] - d[1] * M.GC; k -= 1; }
    else if (code === 6) { const l = LOOTC[i], h = holdSteps(l); for (let q = 1; q < h; q++) steps.push({ k: k - q, x: (i % M.GC) * M.C + 8, y: ((i / M.GC) | 0) * M.C + 8, rob: true }); k -= h; m &= ~(1 << l); steps[steps.length - h].rob = true; }
    else break;
  }
  steps.reverse();
  /* 털기 칸은 rob 표시: 그 칸에 머무는 동안 */
  const plan = [];
  for (const s of steps) plan[s.k] = s;
  for (let q = 0; q < plan.length; q++) if (!plan[q]) plan[q] = plan[q - 1];
  return { ok: true, msg: `${(goal.k * DTV).toFixed(0)}초 만에 안 들키고 다 털어 나가는 길이 있어요`, plan, time: goal.k * DTV };
}

/* 실제 엔진으로 봇 한 판 */
export function runBot(patrol, bot, opts = {}) {
  const s = createSim(patrol, opts);
  if (opts.post) opts.post(s);
  const max = (opts.maxT || 240) * 60;
  for (let i = 0; i < max && !s.over; i++) step(s, bot(s) || {});
  return s;
}
const STAND = [{ x: 382, y: 531, bag: [0, 1, 2] }, { x: 484, y: 1142, bag: [0, 1, 2] }];
export function* stageB(patrol) {
  const res = { foot: 0, car: 0, footN: 0, carN: 0, caughtAt: [], runs: [] };
  const tries = [];
  for (const st of STAND) for (const off of [0, 6, 12, 18, 24, 30, 36].filter(o => copsAt(patrol, o).every(c => c.type === 'cam' || Math.hypot(c.x - st.x, c.y - st.y) > 280)).slice(0, 2)) {
    for (const e of M.ESCAPES) tries.push({ st, off, mode: 'foot', e: e.id });
    for (const pick of [0, 1]) tries.push({ st, off, mode: 'car', e: 'east', pick });
  }
  let n = 0;
  for (const tr of tries) {
    if (tr.mode === 'foot' && res.foot) continue;
    if (tr.mode === 'car' && res.car) continue;
    const s = runBot(patrol, escapeBot(tr.mode, tr.e, 7 + n), {
      maxT: 70, inject: (s) => { s.t = tr.off; s.p.x = tr.st.x; s.p.y = tr.st.y; s.p.bag = tr.st.bag.slice(); s._carPick = tr.pick || 0; }, post: s => forceWanted(s, 3),
    });
    n++;
    if (tr.mode === 'foot') res.footN++; else res.carN++;
    if (s.over === 'escaped') res[tr.mode]++; else if (s.over === 'caught') res.caughtAt.push({ x: s.p.x, y: s.p.y });
    res.runs.push({ mode: tr.mode, over: s.over, frames: s.frames });
    yield n / tries.length;
  }
  const ok = res.foot > 0 && res.car > 0;
  return { ok, msg: ok ? '수배 3단계에서도 걸어서 · 차로 빠져나갈 수 있어요' : (!res.foot ? '수배 3단계에서 걸어서 빠져나갈 길이 없어요' : '수배 3단계에서 차로 빠져나갈 길이 없어요'), where: res.caughtAt.slice(0, 6), res };
}
export function stageC(patrol) {
  const bars = [...(patrol.bars || []), { x: 640, y: 164, horiz: true }];
  for (const k of M.KEY_CARS) for (const e of M.ESCAPES.filter(e => e.car)) {
    const f = carField(e.x + e.w / 2, e.y + e.h / 2, bars);
    const c = Math.floor(k.x / M.T), r = Math.floor(k.y / M.T);
    if (f && f.dist[r * M.COLS + c] >= 0) return { ok: true, msg: '바리케이드가 차 탈출선을 다 막지 않아요' };
  }
  return { ok: false, msg: '바리케이드가 차 탈출선을 다 막아요 (3단계엔 다리 입구도 막혀요)', where: (patrol.bars || []).map(b => ({ x: b.x, y: b.y })) };
}
/* 세 단계를 차례로 · 진행률을 내보냄 */
export function* validate(patrol) {
  const out = { ok: false, stages: [] };
  const C = stageC(patrol); out.stages.push({ id: 'C', ...C }); yield { p: 0.05, label: '㉢ 탈출선' };
  const U = unsafeRaster(patrol); yield { p: 0.2, label: '㉠ 시야 계산' };
  const A = stageA(patrol, U); yield { p: 0.4, label: '㉠ 숨은 길' };
  if (A.ok) { const s = runBot(patrol, planBot(A.plan), { maxT: A.time + 20 }); A.sim = { over: s.over, maxWanted: s.maxWanted, frames: s.frames, events: s.events }; }
  out.stages.push({ id: 'A', ...A });
  yield { p: 0.5, label: '㉠ 실제 엔진 재생' };
  const g = stageB(patrol); let r;
  while (!(r = g.next()).done) yield { p: 0.5 + r.value * 0.5, label: '㉡ 수배 3단계 탈출' };
  out.stages.push({ id: 'B', ...r.value });
  out.ok = out.stages.every(s => s.ok);
  return out;
}
export function validateSync(patrol) { const g = validate(patrol); let r; while (!(r = g.next()).done); return r.value; }
export { P as STEPS, DTV, N as CELLS };
