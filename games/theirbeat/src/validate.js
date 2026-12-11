// 검증 봇 3단계 — 통과해야 순찰을 올릴 수 있다(막힘 0)
//  ㉠ 안 들키고 다 털고 걸어서 나가는 길이 있는가 (시간축 길찾기 · 순찰이 40초 주기라 정확히 셈)
//  ㉡ 수배 3단계에서 걸어서도 · 차로도 빠져나갈 길이 있는가 (실제 게임 엔진으로 탈출 봇을 여러 번)
//  ㉢ 바리케이드가 차 탈출선을 다 막지 않는가
import * as M from './map.js?v=777828d376';
import { cone, inPoly, los, polyBox, VIEW, VIEW_DAY } from './vision.js?v=777828d376';
import { carAt, guardAt, camAngle, PERIOD } from './patrol.js?v=777828d376';
import { createSim, step, copView, copViewDay, forceWanted, inShade, inLamp, TUNE, phaseAt, inDayShade, crowdsAt, lightTimes, itemOf } from './sim.js?v=777828d376';
import { escapeBot, planBot, carField, barBlock } from './bots.js?v=777828d376';
import { usePatrolLevel } from '../levels/index.js?v=777828d376';

const DTV = 0.25, P = PERIOD / DTV;
/* 16px 칸 표(걷기 · 그늘 · 탈출선 · 털 곳 · 가로등 빛) — 지도가 바뀌면 다시
   PS: 시야 표 걸음 수 — 40초 주기 지도는 P(160 · 시각을 40초로 접음), 장소 시간표 지도(파리)는 판 시각 절대값(0.25초 × end) */
let N, WALK, SHADE, ESC, LOOTC, LAMPC, LAMPL, DSH, PS, ABS, NWR, NWMAX;
M.onLevel(() => {
  N = M.GC * M.GR; WALK = M.buildWalkGrid();
  /* 바닥 소리(시간표 지도): 칸마다 걷기 소리 반경 — 가방은 의뢰 필수 물건을 든 무게로(털고 난 뒤가 더 시끄러움 → 보수적) */
  NWR = null; NWMAX = 0;
  if (M.SCHED && M.MATS) { const mul = M.BAG ? 1 + M.BAG.soundMul * (M.NEED.length ? M.NEED : M.LOOT.map(l => l.id)).reduce((a, id) => a + (M.LOOT[id].weight ?? 1), 0) : 1; NWR = new Float32Array(N); for (let i = 0; i < N; i++) { NWR[i] = M.floorNoise((i % M.GC) * M.C + 8, ((i / M.GC) | 0) * M.C + 8, false) * mul; if (NWR[i] > NWMAX) NWMAX = NWR[i]; } }
  SHADE = new Uint8Array(N); ESC = new Uint8Array(N); LOOTC = new Int8Array(N).fill(-1); LAMPC = []; LAMPL = [];
  ABS = !!M.SCHED; PS = ABS ? Math.round(M.SCHED.end / DTV) : P;
  DSH = ABS && M.DAY_SHADE ? M.DAY_SHADE.map(st => { const a = new Uint8Array(N); for (let i = 0; i < N; i++) { const x = (i % M.GC) * M.C + 8, y = ((i / M.GC) | 0) * M.C + 8; if (st.some(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h)) a[i] = 1; } return a; }) : null;
  for (let r = 0; r < M.GR; r++) for (let c = 0; c < M.GC; c++) {
    const i = r * M.GC + c, x = c * M.C + 8, y = r * M.C + 8;
    if (inShade(x, y)) SHADE[i] = 1;
    if (M.ESCAPES.some(e => x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h)) ESC[i] = 1;
    M.LOOT.forEach(l => { if (Math.hypot(l.x - x, l.y - y) < l.r - 6) LOOTC[i] = l.id; });
    if (WALK[i] && inLamp(x, y)) { LAMPC.push(i); LAMPL.push({ i, ls: M.LAMPS.map((l, k) => Math.hypot(l.x - x, l.y - y) < l.r ? k : -1).filter(k => k >= 0) }); }
  }
});
export function copsAt(patrol, t) {
  const out = [];
  if (patrol.car && patrol.car.route && patrol.car.route.length >= 2) out.push({ type: 'car', ...carAt(patrol.car, t) });
  (patrol.guards || []).forEach(g => g.path && g.path.length && out.push({ type: 'guard', ...guardAt(g, t) }));
  (patrol.cams || []).forEach(c => out.push({ type: 'cam', x: c.x, y: c.y, a: camAngle(c, t) }));
  for (const c of out) { const v = copView(c); c.poly = cone(v.x, v.y, c.a, v.fov, v.range, v.n); }
  if (M.SCHED && phaseAt(t) !== 'night') for (const c of out) { const d = copViewDay(c); c.dpoly = cone(d.x, d.y, c.a, d.fov, d.range, d.n); }
  return out;
}
/* 칸 돌기: 다각형 상자 안 칸 중 다각형 안 */
function eachIn(poly, fn) {
  const [x0, y0, x1, y1] = polyBox(poly);
  for (let r = Math.max(0, Math.floor(y0 / M.C)); r <= Math.min(M.GR - 1, Math.floor(y1 / M.C)); r++) for (let cc = Math.max(0, Math.floor(x0 / M.C)); cc <= Math.min(M.GC - 1, Math.floor(x1 / M.C)); cc++)
    if (inPoly(poly, cc * M.C + 8, r * M.C + 8)) fn(r * M.GC + cc, cc * M.C + 8, r * M.C + 8);
}
/* 몸 둘레(닿으면 들킴) */
function body(c, out, v) { if (c.type === 'cam') return; const rad = c.type === 'guard' ? 24 : 44; for (let r = Math.floor((c.y - rad) / M.C); r <= Math.floor((c.y + rad) / M.C); r++) for (let cc = Math.floor((c.x - rad) / M.C); cc <= Math.floor((c.x + rad) / M.C); cc++) if (r >= 0 && cc >= 0 && r < M.GR && cc < M.GC && Math.hypot(cc * M.C + 8 - c.x, r * M.C + 8 - c.y) < rad) out[r * M.GC + cc] = v; }
/* 밤 판정 칸(빛 = 판정): out 에 v 를 씀 · lamps 켜진 빛 칸 */
function markNight(cops, out, lamps, v) {
  for (const c of cops) { eachIn(c.poly, i => { out[i] = v; }); body(c, out, v); }
  for (const i of lamps) { if (out[i]) continue; const x = (i % M.GC) * M.C + 8, y = ((i / M.GC) | 0) * M.C + 8; for (const c of cops) if (c.type !== 'cam' && Math.hypot(c.x - x, c.y - y) < TUNE.lampSee && los(c.x, c.y, x, y)) { out[i] = v; break; } }
}
/* 낮 판정 칸: 닫힌 구역이 보이면 3(서 있어도 위험) · 무리 원이 보이면 2(흐름을 모르니 움직이면 위험) · 그림자 칸은 120px 밖이면 안 보임 */
function markDay(cops, t, out) {
  const sh = DSH ? DSH[t < M.SCHED.shade2 ? 0 : 1] : null, cr = crowdsAt(t);
  for (const c of cops) {
    const v = copViewDay(c);
    eachIn(c.dpoly, (i, x, y) => {
      if (sh && sh[i] && Math.hypot(x - v.x, y - v.y) > TUNE.dayShadeSee) return;
      if (M.closedAt(x, y, t)) out[i] = 3; else if (!out[i] && cr.some(g => Math.hypot(g.x - x, g.y - y) < g.r)) out[i] = 2;
    });
    body(c, out, 3);
  }
}
/* 소리에 돌아봄(시간표 지도 · 보수적): 순찰 경비는 소리 반경 안 소리 쪽으로 1.5초 고개를 돌림(sim hear) → 그 경비가 벽에 안 막히고 시야 거리 안이면 돌아본 원뿔에 든다고 봄
   4 = 그 칸으로 '걸어 들어가면' 위험(걷기 소리 · 플래너는 걷기만 함 — 뛰기는 안 함) · 8 = 그 칸에서 '털면' 위험(털기 소리 · 진열장 120 · 금고 80)
   낮은 수상할 때만 눈치가 차므로 닫힌 구역(걷기) · 털기(늘 수상)만 · 해 질 녘은 낮 규칙 + 밤 시야 거리 · 밤은 다 */
function markNoise(cops, t, ph, out) {
  if (!NWR) return;
  for (const c of cops) {
    if (c.type !== 'guard') continue;
    const rng = ph === 'day' ? VIEW_DAY.guard.range : VIEW.guard.range, R = Math.max(NWMAX, 120);
    for (let r = Math.max(0, Math.floor((c.y - R) / M.C)); r <= Math.min(M.GR - 1, Math.floor((c.y + R) / M.C)); r++) for (let cc = Math.max(0, Math.floor((c.x - R) / M.C)); cc <= Math.min(M.GC - 1, Math.floor((c.x + R) / M.C)); cc++) {
      const i = r * M.GC + cc; if (!WALK[i]) continue;
      const x = cc * M.C + 8, y = r * M.C + 8, d = Math.hypot(x - c.x, y - c.y); if (d >= rng) continue;
      const walk = d < NWR[i] && (ph === 'night' || M.closedAt(x, y, t)), l = LOOTC[i], rob = l >= 0 && d < (M.LOOT[l].sound || 0);
      if ((walk && !(out[i] & 4)) || (rob && !(out[i] & 8))) { if (!los(c.x, c.y, x, y)) continue; if (walk) out[i] |= 4; if (rob) out[i] |= 8; }
    }
  }
}
/* 0.25초마다 '보이는 칸'(0 안전 · 1/3 위험 · 2 움직이면 위험 · 4 걸어 들어가면 위험(소리) · 8 털면 위험(소리)) — 시간줄 표시에도 씀
   40초 주기 지도: 40초 한 바퀴(예전 그대로) · 시간표 지도: 판 시각 0 ~ end, 낮/해 질 녘/밤 규칙(해 질 녘은 둘 다 위험할 때만) */
export function unsafeRaster(patrol) {
  usePatrolLevel(patrol);
  const U = new Uint8Array(PS * N);
  if (!ABS) {
    for (let k = 0; k < P; k++) for (const sub of [0, 0.125]) markNight(copsAt(patrol, k * DTV + sub), U.subarray(k * N, k * N + N), LAMPC, 1);
    return U;
  }
  const on = lightTimes(patrol), A = new Uint8Array(N), B = new Uint8Array(N), TMP = new Uint8Array(N);
  for (let k = 0; k < PS; k++) {
  if (k) widen(U.subarray((k - 1) * N, k * N), TMP);
  for (const sub of [0, 0.125]) {
    const t = k * DTV + sub, ph = phaseAt(t), cops = copsAt(patrol, t), out = U.subarray(k * N, k * N + N);
    const lamps = () => LAMPL.filter(e => e.ls.some(l => t >= on[l])).map(e => e.i);
    if (ph === 'night') { markNight(cops, out, lamps(), 3); markNoise(cops, t, ph, out); continue; }
    A.fill(0); markDay(cops, t, A);
    if (ph === 'dusk') { B.fill(0); markNight(cops, B, lamps(), 3); for (let i = 0; i < N; i++) A[i] &= B[i]; }
    for (let i = 0; i < N; i++) if (A[i] > (out[i] & 3)) out[i] = (out[i] & 12) | A[i];
    markNoise(cops, t, ph, out);
  }
  }
  widen(U.subarray((PS - 1) * N, PS * N), TMP);
  return U;
}
/* 시간표 지도: 위험(1 · 무리 2 · 걷기 소리 4)을 옆 칸으로 한 칸 넓힘 — 계획은 16px 칸 가운데로 가지만 실제 몸은 칸 안 어디든(±8px) 있어서
   (실제 엔진으로 계획을 다시 걸으면 칸 경계에서 닿거나 보이던 것을 막음 · 털기 소리 8 은 털 자리에 서서 하므로 그대로) */
function widen(out, T) {
  T.set(out); const G = M.GC;
  for (let i = 0; i < N; i++) {
    const v = T[i] & 7; if (!v) continue;
    const m = (v & 1 ? 3 : 0) | (v & 6), c = i % G;
    if (c > 0) out[i - 1] |= m; if (c < G - 1) out[i + 1] |= m; if (i >= G) out[i - G] |= m; if (i + G < N) out[i + G] |= m;
  }
}
const cellOf = (x, y) => Math.floor(y / M.C) * M.GC + Math.floor(x / M.C);
const holdSteps = id => Math.ceil(M.LOOT[id].hold / DTV) + 1;

/* ㉠ 한 시작 자리에서: 시각 × 칸 × '턴 필수 표적 묶음'(비트) 너비 우선 — 필수 표적은 의뢰(M.NEED · 없으면 모두) · 여섯까지(2^6 묶음) */
export function stageA(patrol, U, si = 0) {
  usePatrolLevel(patrol);
  U = U || unsafeRaster(patrol);
  const REQ = M.NEED.length ? M.NEED : M.LOOT.map(l => l.id), MM = 1 << REQ.length, SH = REQ.length, VB = Math.max(1, MM >> 3);
  const LB = id => REQ.indexOf(id); /* 털 곳 id → 묶음 비트(필수가 아니면 -1 · 지나가기만) */
  const FULL = MM - 1, KMAX = ABS ? PS : P * 5, KK = k => ABS ? Math.min(k, PS - 1) : k % P;
  const vis = new Uint8Array(N * PS * VB), par = new Uint8Array(N * PS * MM), buckets = [];
  /* 시간표 지도: 밤 그늘은 밤에만 숨겨 줌 · 2(무리 속) 는 서 있으면 안전 */
  const safe = (i, k) => !U[KK(k) * N + i], safeStay = ABS ? (i, k) => (SHADE[i] && phaseAt(k * DTV) === 'night') || !(U[KK(k) * N + i] & 1) : (i, k) => SHADE[i] || safe(i, k);
  const safeRob = ABS ? (i, k) => safeStay(i, k) && !(U[KK(k) * N + i] & 8) : safeStay; /* 털기 소리에 돌아본 경비(그늘도 못 가림 — 털 때는 보임) */
  const st = M.STARTS[si] || M.START, start = cellOf(st.x, st.y);
  const push = (i, k, m, code) => { const key = i * PS + KK(k), vb = key * VB + (m >> 3), bit = 1 << (m & 7); if (vis[vb] & bit) return false; vis[vb] |= bit; par[key * MM + m] = code; (buckets[k] || (buckets[k] = [])).push(i * MM + m); return true; };
  push(start, 0, 0, 7);
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const reached = new Uint8Array(MM);
  let goal = null;
  for (let k = 0; k < KMAX && !goal; k++) {
    const b = buckets[k]; if (!b) continue; buckets[k] = null;
    for (const it of b) {
      const i = it >> SH, m = it & (MM - 1), c = i % M.GC, r = (i / M.GC) | 0;
      reached[m] = 1;
      if (m === FULL && ESC[i]) { goal = { i, k, m }; break; }
      if (safeStay(i, k + 1)) push(i, k + 1, m, 1);
      for (let d = 0; d < 4; d++) { const nc = c + D[d][0], nr = r + D[d][1]; if (nc < 0 || nr < 0 || nc >= M.GC || nr >= M.GR) continue; const j = nr * M.GC + nc; if (WALK[j] && safe(j, k + 1)) push(j, k + 1, m, 2 + d); }
      const l = LOOTC[i], lb = l >= 0 ? LB(l) : -1;
      if (lb >= 0 && !(m & (1 << lb))) { const h = holdSteps(l); let ok = true; for (let q = 1; q <= h; q++) if (!safeRob(i, k + q)) { ok = false; break; } if (ok) push(i, k + h, m | (1 << lb), 6); }
    }
  }
  if (!goal) {
    const miss = REQ.map(id => M.LOOT[id]).filter(l => !reached.some((v, m) => v && (m & (1 << LB(l.id)))));
    const msg = miss.length ? miss.map(l => l.name).join(' · ') + '까지 안 들키고 갈 길이 없어요' : '다 털고 안 들키고 나갈 길이 없어요';
    const out = { ok: false, msg, where: miss.length ? miss.map(l => ({ x: l.x, y: l.y })) : M.ESCAPES.map(e => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 })) };
    if (M.STARTS.length > 1) out.start = st.id;
    return out;
  }
  /* 길 되짚기 */
  const steps = []; let { i, k, m } = goal;
  for (let guard = 0; guard < KMAX * 2; guard++) {
    const code = par[(i * PS + KK(k)) * MM + m];
    steps.push({ k, x: (i % M.GC) * M.C + 8, y: ((i / M.GC) | 0) * M.C + 8 });
    if (code === 7) break;
    if (code === 1) k -= 1;
    else if (code >= 2 && code <= 5) { const d = D[code - 2]; i = i - d[0] - d[1] * M.GC; k -= 1; }
    else if (code === 6) { const l = LOOTC[i], h = holdSteps(l); for (let q = 1; q < h; q++) steps.push({ k: k - q, x: (i % M.GC) * M.C + 8, y: ((i / M.GC) | 0) * M.C + 8, rob: true }); k -= h; m &= ~(1 << LB(l)); steps[steps.length - h].rob = true; }
    else break;
  }
  steps.reverse();
  /* 털기 칸은 rob 표시: 그 칸에 머무는 동안 */
  const plan = [];
  for (const s of steps) plan[s.k] = s;
  for (let q = 0; q < plan.length; q++) if (!plan[q]) plan[q] = plan[q - 1];
  const res = { ok: true, msg: `${(goal.k * DTV).toFixed(0)}초 만에 안 들키고 다 털어 나가는 길이 있어요`, plan, time: goal.k * DTV };
  if (M.STARTS.length > 1) res.start = st.id;
  return res;
}
/* ㉠ 시작 자리 모두(파리 S1~S3): 하나라도 길이 없으면 그 자리 결과 · 다 있으면 첫 자리 계획 + 자리별 시간. 시작 자리가 하나면 stageA 그대로 */
export function stageAll(patrol, U) {
  usePatrolLevel(patrol);
  U = U || unsafeRaster(patrol);
  if (M.STARTS.length <= 1) return stageA(patrol, U);
  const all = M.STARTS.map((_, si) => stageA(patrol, U, si)), bad = all.find(a => !a.ok);
  if (bad) return bad;
  return { ...all[0], starts: all.map(a => ({ id: a.start, time: a.time })) };
}

/* ㉠ 시간표 지도(파리): 시작 자리마다 계획을 실제 엔진으로 걸어 봄 → 눈치가 조금이라도 오르면(소리에 돌아본 고개 · 인파 흐름 · 칸 경계 · 닿음)
   그 자리 · 앞 1.5초(돌아본 고개가 남는 시간)를 위험으로 표시하고 다시 계획(반례로 고침 · 시작 자리마다 8번까지). 다 안 되면 실패 — '길이 있다'는 실제 엔진이 확인한 길만 */
const REPLAN = 8;
export function stageAllChecked(patrol, U) {
  usePatrolLevel(patrol);
  U = U || unsafeRaster(patrol);
  const V = U.slice(), starts = []; let first = null;
  for (let si = 0; si < M.STARTS.length; si++) {
    let a = null, sim = null, spot = null, tries = 0;
    for (; tries < REPLAN; tries++) {
      a = stageA(patrol, V, si); if (!a.ok) return a;
      const s = createSim(patrol, { start: si }), bot = planBot(a.plan), max = Math.round((a.time + 20) * 60);
      spot = null;
      for (let i = 0; i < max && !s.over; i++) { const n0 = s.notice; step(s, bot(s) || {}); if (!spot && (s.notice > n0 || s.wanted)) spot = { t: s.t, x: s.p.x, y: s.p.y }; }
      sim = s;
      if (!spot && s.over === 'escaped') break;
      if (!spot) spot = { t: s.t, x: s.p.x, y: s.p.y };
      const k0 = Math.floor(spot.t / DTV), c = Math.floor(spot.x / M.C), r = Math.floor(spot.y / M.C);
      for (let k = Math.max(0, k0 - 6); k <= Math.min(PS - 1, k0 + 1); k++) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const cc = c + dc, rr = r + dr; if (cc >= 0 && rr >= 0 && cc < M.GC && rr < M.GR) V[k * N + rr * M.GC + cc] |= 3; }
    }
    if (tries >= REPLAN) { const out = { ok: false, msg: '숨은 길을 실제로 걸어 보면 들켜요(소리 · 인파 흐름)', where: [{ x: spot.x, y: spot.y }] }; if (M.STARTS.length > 1) out.start = M.STARTS[si].id; return out; }
    starts.push({ id: a.start, time: a.time, tries });
    if (!si) first = { ...a, sim: { over: sim.over, maxWanted: sim.maxWanted, frames: sim.frames, events: sim.events } };
  }
  return M.STARTS.length > 1 ? { ...first, starts } : first;
}
/* 실제 엔진으로 봇 한 판 */
export function runBot(patrol, bot, opts = {}) {
  const s = createSim(patrol, opts);
  if (opts.post) opts.post(s);
  const max = (opts.maxT || 240) * 60;
  for (let i = 0; i < max && !s.over; i++) step(s, bot(s) || {});
  return s;
}
export function* stageB(patrol) {
  usePatrolLevel(patrol);
  const STAND = M.STAND_B, res = { foot: 0, car: 0, footN: 0, carN: 0, caughtAt: [], runs: [] };
  /* 열쇠 차 · 차 탈출선이 없는 지도는 걸어서만 셈 · 차 탈출선이 하나뿐인데 3단계 바리케이드가 막으면(파리 B1) 걸어서 · 배만 셈 */
  let carOK = M.KEY_CARS.length > 0 && M.ESCAPES.some(e => e.car);
  if (carOK && M.ESCAPES.filter(e => e.car).length < 2 && M.EXTRA_BAR) carOK = carReach([...(patrol.bars || []), M.EXTRA_BAR]);
  const tries = [], o0 = M.SCHED ? M.SCHED.dusk[1] : 0; /* 시간표 지도: 밤이 된 뒤에 털고 나오는 때 */
  for (const st of STAND) for (const off of [0, 6, 12, 18, 24, 30, 36].map(o => o + o0).filter(o => copsAt(patrol, o).every(c => c.type === 'cam' || Math.hypot(c.x - st.x, c.y - st.y) > 280)).slice(0, 2)) {
    for (const e of M.ESCAPES) tries.push({ st, off, mode: 'foot', e: e.id });
    if (carOK) for (const pick of [0, 1].slice(0, M.KEY_CARS.length)) tries.push({ st, off, mode: 'car', e: null, pick }); /* 차 탈출 봇은 가까운 차 탈출선을 스스로 고름(탈출선 id 안 씀) */
  }
  let n = 0;
  for (const tr of tries) {
    if (tr.mode === 'foot' && res.foot) continue;
    if (tr.mode === 'car' && res.car) continue;
    const s = runBot(patrol, escapeBot(tr.mode, tr.e, 7 + n), {
      maxT: 70, inject: (s) => { s.t = tr.off; s.p.x = tr.st.x; s.p.y = tr.st.y; s.p.bag = tr.st.bag.map((id, k) => itemOf(M.LOOT[id], k)); if (s.slotN != null) s.slotN = s.p.bag.length; s._carPick = tr.pick || 0; }, post: s => forceWanted(s, 3),
    });
    n++;
    if (tr.mode === 'foot') res.footN++; else res.carN++;
    if (s.over === 'escaped') res[tr.mode]++; else if (s.over === 'caught') res.caughtAt.push({ x: s.p.x, y: s.p.y });
    res.runs.push({ mode: tr.mode, over: s.over, frames: s.frames });
    yield n / tries.length;
  }
  const ok = res.foot > 0 && (res.car > 0 || !carOK);
  return { ok, msg: ok ? (carOK ? '수배 3단계에서도 걸어서 · 차로 빠져나갈 수 있어요' : '수배 3단계에서도 걸어서 빠져나갈 수 있어요') : (!res.foot ? '수배 3단계에서 걸어서 빠져나갈 길이 없어요' : '수배 3단계에서 차로 빠져나갈 길이 없어요'), where: res.caughtAt.slice(0, 6), res };
}
/* 열쇠 차 하나라도 차 탈출선에 닿는가(바리케이드 bars 가 막은 채로) */
function carReach(bars) {
  for (const k of M.KEY_CARS) for (const e of M.ESCAPES.filter(e => e.car)) {
    const f = carField(e.x + e.w / 2, e.y + e.h / 2, bars);
    const c = Math.floor(k.x / M.T), r = Math.floor(k.y / M.T);
    if (f && f.dist[r * M.COLS + c] >= 0) return true;
  }
  return false;
}
export function stageC(patrol) {
  usePatrolLevel(patrol);
  /* 3단계 바리케이드도 넣어 셈 — 단 차 탈출선이 하나뿐인 지도(파리)는 3단계엔 걸어서 · 배만 남는 게 규칙이라 순찰 바리케이드만 */
  const bars = [...(patrol.bars || []), ...(M.EXTRA_BAR && M.ESCAPES.filter(e => e.car).length >= 2 ? [{ x: M.EXTRA_BAR.x, y: M.EXTRA_BAR.y, horiz: M.EXTRA_BAR.horiz }] : [])];
  if (!M.KEY_CARS.length || !M.ESCAPES.some(e => e.car)) return { ok: true, msg: '이 지도엔 차 탈출선이 없어요' };
  if (carReach(bars)) return { ok: true, msg: '바리케이드가 차 탈출선을 다 막지 않아요' };
  return { ok: false, msg: '바리케이드가 차 탈출선을 다 막아요 (3단계엔 다리 입구도 막혀요)', where: (patrol.bars || []).map(b => ({ x: b.x, y: b.y })) };
}
/* 세 단계를 차례로 · 진행률을 내보냄 */
export function* validate(patrol) {
  usePatrolLevel(patrol);
  const out = { ok: false, stages: [] };
  const C = stageC(patrol); out.stages.push({ id: 'C', ...C }); yield { p: 0.05, label: '㉢ 탈출선' };
  const U = unsafeRaster(patrol); yield { p: 0.2, label: '㉠ 시야 계산' };
  const A = ABS ? stageAllChecked(patrol, U) : stageAll(patrol, U); yield { p: 0.4, label: '㉠ 숨은 길' };
  if (A.ok && !A.sim) { const s = runBot(patrol, planBot(A.plan), { maxT: A.time + 20 }); A.sim = { over: s.over, maxWanted: s.maxWanted, frames: s.frames, events: s.events }; }
  out.stages.push({ id: 'A', ...A });
  yield { p: 0.5, label: '㉠ 실제 엔진 재생' };
  const g = stageB(patrol); let r;
  while (!(r = g.next()).done) yield { p: 0.5 + r.value * 0.5, label: '㉡ 수배 3단계 탈출' };
  out.stages.push({ id: 'B', ...r.value });
  out.ok = out.stages.every(s => s.ok);
  return out;
}
export function validateSync(patrol) { const g = validate(patrol); let r; while (!(r = g.next()).done); return r.value; }
export { PS as STEPS, DTV, N as CELLS, ABS as ABS_TIME };
