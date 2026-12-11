// 도둑 판 시뮬레이션 — 결정적(같은 입력 = 같은 결과). 게임 화면 · 검증 봇 · 회귀 봇이 모두 이 코드를 쓴다.
import * as M from './map.js?v=777828d376';
import { cone, inPoly, los, ray, VIEW, VIEW_DAY } from './vision.js?v=777828d376';
import { carAt, guardAt, camAngle, barRect, PERIOD } from './patrol.js?v=777828d376';
import { usePatrolLevel } from '../levels/index.js?v=777828d376';

export const DT = 1 / 60;
/* 판정 버전: sim · 지도 · 순찰 규칙이 바뀌면 올림 — 서버가 다른 버전의 기록은 받지 않음(다시 돌리면 결과가 달라지므로) */
export const SIM_VER = 4; /* 3: 장소 시간표 · 낮 판정 · 바닥 소리 · 가방 물건(파리) — 블록 1 결과는 2 와 같음 · 4: 도구 밧줄 · 안경 + 파리 검증 ㉠ 소리 · 실제 엔진 확인(B2) — 도구 없는 판 · 블록 1 결과는 3 과 같음 */
export const TUNE = {
  walk: 80, run: 132, crouch: 44, bagSlow: 0.07, bodyR: 8,
  carMax: 262, carBoost: 410, boostTime: 1.3, boosts: 3,
  notice: { near: 2.3, far: 0.75, lamp: 0.5, decay: 0.5 }, /* 11-30 처음 하는 사람 손맛: 가장자리를 스칠 때 덜 억울하게(2.6 · 0.9 · 0.42 → ) */
  oosDown: 4, seenUp: 3, lampSee: 260,
  guardChase: 104, guardSearch: 82, copCar: [0, 175, 218, 238],
  par: 150,
  /* 파리(장소 시간표가 있는 지도)부터: 소리에 돌아보는 시간 · 고개 돌리는 빠르기 · 낮 그림자 안에서 보이는 거리 · 흐름 거스르기 눈치 배율 · 다시 줍는 거리 */
  lookT: 1.5, lookTurn: 9, dayShadeSee: 120, flowMul: 1.5, pickR: 26,
};
/* 도둑 도구(판 시작 전에 하나 고름 · 걸어 다닐 때만 씀) — 남이 짠 순찰을 '잠깐' 흔드는 것까지만, 판정은 그대로 그려 보임
   jam  전파 방해기: 가까운(300px) 카메라를 8초 끔(시야가 사라짐) · 1번
   lure 소리 미끼: 바라보는 쪽 140px(벽에서 멈춤)에 동전을 던짐 → 260px 안에서 그 자리가 보이는(벽에 안 막힌) 경비가 가 보고 2초 둘러본 뒤 제 순찰로 돌아감 · 2번
   rope 밧줄 발사기(기획서 8-2 ④): 지도의 걸 자리(M.ANCHORS) 한쪽 40px 안에서만 · 1.2초 무방비(못 움직임 · 눈치는 그대로 셈 · 낮엔 수상) 뒤 짝 자리로 · 3번 · 쏠 때 소리 80
   ir   적외선 안경(기획서 8-2 ②): 켜고 끔 · 전지 20초(켠 동안만 닳음) · 정보만 — 판정 · 수상함 · 순찰 어디에도 안 들어감(그리기만 바뀜). 입력 기록엔 도구 비트(16)로 켜고 끈 것만 */
export const TOOLS = {
  jam: { name: '전파 방해기', uses: 1, range: 300, time: 8 },
  lure: { name: '소리 미끼', uses: 2, throw: 140, hear: 260, time: 7 },
  rope: { name: '밧줄 발사기', uses: 3, reach: 40, time: 1.2, sound: 80 },
  ir: { name: '적외선 안경', uses: 1, battery: 20 },
};
/* 밧줄: 가장 가까운 걸 자리(40px 안) → { id, x, y 지금 끝 · to 짝 끝 } · 없으면 null */
export function nearAnchor(s) {
  let best = null, bd = TOOLS.rope.reach;
  for (const a of M.ANCHORS) for (const [u, v] of [[a.a, a.b], [a.b, a.a]]) { const d = Math.hypot(u[0] - s.p.x, u[1] - s.p.y); if (d < bd) { bd = d; best = { id: a.id, x: u[0], y: u[1], to: v }; } }
  return best;
}

/* 걷기 칸 · 경찰 도로 칸(흐름장 길찾기) — 지도가 바뀌면 다시 */
let WALK, RG, LIGHT_T, CROWD_PATHS;
M.onLevel(() => {
  WALK = M.buildWalkGrid();
  RG = new Uint8Array(M.COLS * M.ROWS);
  for (let r = 0; r < M.ROWS; r++) for (let c = 0; c < M.COLS; c++) RG[r * M.COLS + c] = M.POLICE_ROAD.has(M.GRID[r][c]) ? 1 : 0;
  LIGHT_T = new WeakMap();
  CROWD_PATHS = M.CROWDS.map(c => { const pts = c.mode === 'ring' ? [...c.pts, c.pts[0]] : c.pts, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, len: cum[cum.length - 1] }; });
});

/* ── 장소 시간표(파리): 모두 판 시각 t 의 함수 — 상태가 아니므로 되감기 · 재생에 따로 담을 것 없음 ─────────── */
/* 시간대: 시간표가 없는 지도(b1)는 늘 밤(예전 판정 그대로) */
export function phaseAt(t) { const S = M.SCHED; if (!S) return 'night'; return t < S.dusk[0] ? 'day' : t < S.dusk[1] ? 'dusk' : 'night'; }
/* 낮 그림자(1:30 전까지 · 0:50 부터 2단계) */
export function inDayShade(x, y, t) {
  if (!M.DAY_SHADE || !M.SCHED || t >= M.SCHED.dusk[1]) return false;
  const st = M.DAY_SHADE[t < M.SCHED.shade2 ? 0 : 1];
  return st.some(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
}
/* 빛 켜지는 시각(순찰의 lightOrder A/B/C · 없으면 A): 무리 차례 → 무리 안 정렬(x 서→동 · pyr 피라미드에서 가까운 순) → 해 질 녘 6초에 고르게. 무리 없는 빛은 늘 켜짐(-1) */
export function lightTimes(patrol) {
  let a = LIGHT_T.get(patrol); if (a) return a;
  a = new Float64Array(M.LAMPS.length).fill(-1);
  if (M.SCHED && M.LIGHT_GROUPS) {
    const ord = M.LIGHT_GROUPS[patrol && M.LIGHT_GROUPS[patrol.lightOrder] ? patrol.lightOrder : 'A'], pyr = M.LAMPS.reduce((b, l) => l.r > b.r ? l : b, M.LAMPS[0]);
    const list = M.LAMPS.map((l, i) => ({ l, i })).filter(o => o.l.g).sort((u, v) => { const gu = ord.findIndex(o => o[0] === u.l.g), gv = ord.findIndex(o => o[0] === v.l.g); if (gu !== gv) return gu - gv; const k = ord[gu][1], f = o => k === 'pyr' ? Math.hypot(o.l.x - pyr.x, o.l.y - pyr.y) : o.l.x * 4 + o.l.y / 1000; return f(u) - f(v) || u.i - v.i; });
    const [d0, d1] = M.SCHED.dusk; list.forEach((o, k) => { a[o.i] = d0 + (d1 - d0) * k / list.length; });
  }
  LIGHT_T.set(patrol, a);
  return a;
}
/* 켜진 빛 원 안인가(시간표가 있는 지도: 그 시각 켜진 빛만) */
export function litAt(patrol, x, y, t) { const on = lightTimes(patrol); return M.LAMPS.some((l, i) => t >= on[i] && Math.hypot(l.x - x, l.y - y) < l.r); }
/* 인파 무리: 시각 t 의 무리 원들 [{x, y, dx, dy, r, night, id}] — 순찰과 같은 꼴(되풀이 길 · 정해진 때 나타남 · 빠짐) */
function pathAt(P, u) {
  u = Math.max(0, Math.min(P.len - 1e-6, u));
  let k = 1; while (k < P.cum.length - 1 && P.cum[k] < u) k++;
  const a = P.pts[k - 1], b = P.pts[k], L = P.cum[k] - P.cum[k - 1] || 1, f = (u - P.cum[k - 1]) / L;
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: (b[0] - a[0]) / L, dy: (b[1] - a[1]) / L };
}
export function crowdsAt(t) {
  const out = [];
  M.CROWDS.forEach((c, ci) => {
    if (t < c.from || t >= c.to) return;
    const P = CROWD_PATHS[ci];
    for (let j = 0; j < c.n; j++) {
      const off = j * P.len / c.n, u = tt => (tt - c.from) * c.speed + off;
      let q = null;
      if (c.mode === 'ping') { const m = u(t) % (2 * P.len); q = m < P.len ? pathAt(P, m) : (z => ({ ...z, dx: -z.dx, dy: -z.dy }))(pathAt(P, 2 * P.len - m)); }
      else if (!c.drain || t < c.drain.at) q = pathAt(P, u(t) % P.len);
      else if (c.drain.exit) { const k = (t - c.drain.at) / c.drain.dur; if (k >= 1) continue; const a = pathAt(P, u(c.drain.at) % P.len), ex = c.drain.exit, l = Math.hypot(ex[0] - a.x, ex[1] - a.y) || 1; q = { x: a.x + (ex[0] - a.x) * k, y: a.y + (ex[1] - a.y) * k, dx: (ex[0] - a.x) / l, dy: (ex[1] - a.y) / l }; }
      else { const uu = u(c.drain.at) % P.len + (t - c.drain.at) * c.speed; if (uu >= P.len) continue; q = pathAt(P, uu); }
      out.push({ ...q, r: c.r, night: !!c.night, id: c.id, j });
    }
  });
  return out;
}
/* 내 자리의 무리: in 원 안 · against 흐름 거스름(움직이는 쪽이 흐름과 반대) */
function crowdHit(s, t, night) {
  const p = s.p, res = { in: false, against: false };
  if (!M.CROWDS.length || p.mode !== 'foot') return res;
  for (const g of crowdsAt(t)) {
    if (night && !g.night) continue;
    if (Math.hypot(g.x - p.x, g.y - p.y) >= g.r) continue;
    res.in = true;
    if (p.moving && Math.cos(p.a) * g.dx + Math.sin(p.a) * g.dy < -0.3) res.against = true;
  }
  return res;
}

export function flowField(grid, cols, rows, cell, tx, ty, block) {
  const N = cols * rows, dist = new Int32Array(N).fill(-1), q = new Int32Array(N);
  let tc = Math.floor(tx / cell), tr = Math.floor(ty / cell);
  tc = Math.max(0, Math.min(cols - 1, tc)); tr = Math.max(0, Math.min(rows - 1, tr));
  let start = tr * cols + tc;
  if (!grid[start] || (block && block[start])) {
    /* 가장 가까운 열린 칸 */
    let best = -1, bd = 1e9;
    for (let r = Math.max(0, tr - 8); r <= Math.min(rows - 1, tr + 8); r++) for (let c = Math.max(0, tc - 8); c <= Math.min(cols - 1, tc + 8); c++) { const i = r * cols + c; if (grid[i] && !(block && block[i])) { const d = (c - tc) ** 2 + (r - tr) ** 2; if (d < bd) { bd = d; best = i; } } }
    if (best < 0) return null; start = best;
  }
  let h = 0, t = 0; q[t++] = start; dist[start] = 0;
  while (h < t) {
    const i = q[h++], c = i % cols, r = (i / cols) | 0, d = dist[i] + 1;
    if (c > 0 && grid[i - 1] && dist[i - 1] < 0 && !(block && block[i - 1])) { dist[i - 1] = d; q[t++] = i - 1; }
    if (c < cols - 1 && grid[i + 1] && dist[i + 1] < 0 && !(block && block[i + 1])) { dist[i + 1] = d; q[t++] = i + 1; }
    if (r > 0 && grid[i - cols] && dist[i - cols] < 0 && !(block && block[i - cols])) { dist[i - cols] = d; q[t++] = i - cols; }
    if (r < rows - 1 && grid[i + cols] && dist[i + cols] < 0 && !(block && block[i + cols])) { dist[i + cols] = d; q[t++] = i + cols; }
  }
  return { dist, cols, rows, cell, tx, ty };
}
/* 흐름장에서 다음 목표점(몇 칸 앞) */
export function flowNext(f, x, y, ahead) {
  if (!f) return null;
  let c = Math.floor(x / f.cell), r = Math.floor(y / f.cell), i = r * f.cols + c;
  if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) return null;
  if (f.dist[i] < 0) {
    let best = -1, bd = 1e9;
    for (let rr = r - 2; rr <= r + 2; rr++) for (let cc = c - 2; cc <= c + 2; cc++) { if (cc < 0 || rr < 0 || cc >= f.cols || rr >= f.rows) continue; const j = rr * f.cols + cc; if (f.dist[j] >= 0 && f.dist[j] < bd) { bd = f.dist[j]; best = j; } }
    if (best < 0) return null; i = best;
  }
  for (let k = 0; k < ahead; k++) {
    const cc = i % f.cols, rr = (i / f.cols) | 0; let best = i, bd = f.dist[i];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nc = cc + dc, nr = rr + dr; if (nc < 0 || nr < 0 || nc >= f.cols || nr >= f.rows) continue;
      const j = nr * f.cols + nc; if (f.dist[j] < 0) continue;
      if (dc && dr && (f.dist[rr * f.cols + nc] < 0 || f.dist[nr * f.cols + cc] < 0)) continue;
      if (f.dist[j] < bd) { bd = f.dist[j]; best = j; }
    }
    if (best === i) break; i = best;
  }
  return { x: (i % f.cols) * f.cell + f.cell / 2, y: ((i / f.cols) | 0) * f.cell + f.cell / 2, d: f.dist[i] };
}
export const walkField = (tx, ty) => flowField(WALK, M.GC, M.GR, M.C, tx, ty);
export const roadField = (tx, ty) => flowField(RG, M.COLS, M.ROWS, M.T, tx, ty);

/* ── 부딪힘 ─────────────────────────────── */
function pushCircleRect(o, r, x, y, w, h) {
  const cx = Math.max(x, Math.min(o.x, x + w)), cy = Math.max(y, Math.min(o.y, y + h));
  let dx = o.x - cx, dy = o.y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 < 1e-6) { /* 안에 묻힘: 가장 가까운 변으로 */
    const l = o.x - x, rr = x + w - o.x, t = o.y - y, b = y + h - o.y, m = Math.min(l, rr, t, b);
    if (m === l) { dx = -1; dy = 0; } else if (m === rr) { dx = 1; dy = 0; } else if (m === t) { dx = 0; dy = -1; } else { dx = 0; dy = 1; }
    const pen = m + r; o.x += dx * pen; o.y += dy * pen; return [dx, dy];
  }
  const d = Math.sqrt(d2), pen = r - d; dx /= d; dy /= d; o.x += dx * pen; o.y += dy * pen; return [dx, dy];
}
function solidTilesPush(o, r, solid) {
  let hit = null;
  const c0 = Math.floor((o.x - r) / M.T), c1 = Math.floor((o.x + r) / M.T), r0 = Math.floor((o.y - r) / M.T), r1 = Math.floor((o.y + r) / M.T);
  for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) {
    const out = cc < 0 || rr < 0 || cc >= M.COLS || rr >= M.ROWS;
    if (out || solid.has(M.GRID[rr][cc])) { const n = pushCircleRect(o, r, cc * M.T, rr * M.T, M.T, M.T); if (n) hit = n; }
  }
  return hit;
}
/* 지도 밖: 탈출선 바깥쪽만 열림 */
function escapeEdge(c, r) { return M.ESCAPES.some(e => c * M.T + 16 >= e.x - 64 && c * M.T + 16 <= e.x + e.w + 64 && r * M.T + 16 >= e.y - 64 && r * M.T + 16 <= e.y + e.h + 64); }
const carCircles = (c) => { const dx = Math.cos(c.a), dy = Math.sin(c.a); return [-20, 0, 20].map(k => ({ x: c.x + dx * k, y: c.y + dy * k })); };
const CAR_R = 18;

/* ── 가방: 물건 목록 { id, value, weight, slot, twoHand } — 탈출선을 넘을 때 든 것만 내 것 ─────────── */
export const bagHas = (p, id) => p.bag.some(b => b.id === id);
export const bagIds = p => p.bag.map(b => b.id);
/* 무게 합(블록 1 물건은 무게 1 → 예전 '가방 하나에 -7%' 와 같은 셈) */
export const bagLoad = p => { let w = 0; for (const b of p.bag) w += b.weight; return w; };
export function itemOf(l, slot) { const it = { id: l.id, value: l.value, weight: l.weight == null ? 1 : l.weight, slot }; if (l.twoHand) it.twoHand = true; return it; }
/* 털었던 물건(가방에 있거나 떨어뜨림) — 진열장을 다시 털 수 없음 */
export const taken = (s, id) => bagHas(s.p, id) || (s.dropped || []).some(d => d.id === id);
/* 잃는 길 자리(대표 11-30): 맞음 · 넘어짐 · 무거워 버림 · 내려놓기 — 떨어진 물건은 그 자리에 남고 다시 주울 수 있음 */
export function dropItem(s, slot, why) {
  const p = s.p, k = p.bag.findIndex(b => b.slot === slot); if (k < 0) return false;
  const it = p.bag.splice(k, 1)[0];
  (s.dropped || (s.dropped = [])).push({ ...it, x: Math.round(p.x), y: Math.round(p.y) });
  addEvent(s, 'drop', { id: it.id, why }); return true;
}
/* 내려놓기 입력: 두 손 물건부터, 없으면 마지막에 든 것 */
function dropInput(s) {
  const p = s.p; if (p.mode !== 'foot' || !p.bag.length) { addEvent(s, 'dropNo'); return; }
  const two = p.bag.find(b => b.twoHand);
  dropItem(s, (two || p.bag[p.bag.length - 1]).slot, 'put');
}
export function nearDropped(s) { const d = s.dropped || []; for (let i = 0; i < d.length; i++) if (Math.hypot(d[i].x - s.p.x, d[i].y - s.p.y) < TUNE.pickR) return i; return -1; }

/* ── 상태 ─────────────────────────────── */
export function createSim(patrol, opts = {}) {
  usePatrolLevel(patrol); /* 순찰의 지도(block · 없으면 b1)를 켬 */
  const st0 = M.STARTS[opts.start | 0] || M.START; /* 시작 자리(파리 S1~S3) */
  const s = {
    t: 0, patrol, over: null, overT: 0,
    p: { x: st0.x, y: st0.y, a: -Math.PI / 2, mode: 'foot', car: -1, crouch: false, bag: [], rob: {}, speed: 0, auto: null, moving: false },
    cars: [], cops: [], bars: (patrol.bars || []).map(b => ({ ...b })), extraBar: null,
    notice: 0, wanted: 0, seenT: 0, oos: 0, lastSeen: null, maxWanted: 0, seenNow: false, seenBy: [], exposed: false, hidden: false,
    caughtT: 0, boosts: TUNE.boosts, boostT: 0, events: [], skids: [], frames: [], frameT: 0, snaps: [], snapT: 0,
    reinf: 0, rewinds: 0, firstSeenAt: -1,
    tool: TOOLS[opts.tool] ? opts.tool : null, toolLeft: TOOLS[opts.tool] ? TOOLS[opts.tool].uses : 0, lure: null,
  };
  if (s.tool === 'ir') { s.irOn = false; s.irLeft = TOOLS.ir.battery; } /* 안경을 고른 판에만 생기는 값(다른 판의 상태 · 기록은 예전 그대로) */
  M.KEY_CARS.forEach((k, i) => s.cars.push({ id: i, kind: 'key', x: k.x, y: k.y, a: k.a, v: 0, vl: 0, stuck: 0, rev: 0, last: [k.x, k.y] }));
  M.PARKED.forEach((k, i) => s.cars.push({ id: 100 + i, kind: 'parked', x: k.x, y: k.y, a: k.a, v: 0, vl: 0, look: k.kind }));
  if (patrol.car && patrol.car.route && patrol.car.route.length >= 2) s.cops.push({ type: 'car', i: 0, mode: 'patrol', x: 0, y: 0, a: 0, v: 0, vl: 0, stuck: 0, rev: 0, last: [0, 0] });
  (patrol.guards || []).forEach((g, i) => { if (g.path && g.path.length) s.cops.push({ type: 'guard', i, mode: 'patrol', x: g.path[0][0], y: g.path[0][1], a: g.path[0][2] }); });
  (patrol.cams || []).forEach((c, i) => s.cops.push({ type: 'cam', i, mode: 'patrol', x: c.x, y: c.y, a: c.a }));
  if (opts.start) s.start = opts.start | 0;
  if (M.SCHED) { s.dropped = []; s.noise = 0; s.sus = null; s.slotN = 0; }
  if (opts.inject) opts.inject(s);
  placeCops(s, true);
  updateVision(s);
  return s;
}

function scheduled(s, cop, t) {
  if (cop.type === 'car') return carAt(s.patrol.car, t);
  if (cop.type === 'guard') return guardAt(s.patrol.guards[cop.i], t);
  if (cop.type === 'cam') { const c = s.patrol.cams[cop.i]; return { x: c.x, y: c.y, a: camAngle(c, t) }; }
  return null;
}
function placeCops(s, force) {
  for (const cop of s.cops) if (cop.mode === 'patrol' || force && cop.type !== 'reinf') { const q = scheduled(s, cop, s.t); if (q) { cop.x = q.x; cop.y = q.y; cop.a = q.a; } }
}
function addEvent(s, type, extra) { s.events.push({ t: s.t, type, x: s.p.x, y: s.p.y, ...extra }); }

/* ── 한 걸음 ─────────────────────────────── */
/* inp: { mx, my, act(누르고 있음), sec(눌림), boost(눌림), tool(눌림), tap:{x,y} } */
export function step(s, inp) {
  if (s.over) { s.overT += DT; return; }
  s.t += DT;
  const p = s.p;
  if (inp.tap && p.mode === 'foot') p.auto = { x: inp.tap.x, y: inp.tap.y, f: walkField(inp.tap.x, inp.tap.y), until: s.t + 30 };
  let mx = inp.mx || 0, my = inp.my || 0;
  if (Math.hypot(mx, my) > 0.15) p.auto = null;
  if (p.auto && p.mode === 'foot') {
    const nx = flowNext(p.auto.f, p.x, p.y, 2);
    const dd = Math.hypot(p.auto.x - p.x, p.auto.y - p.y);
    if (!nx || dd < 6 || s.t > p.auto.until) p.auto = null;
    else { const tx = nx.d <= 1 ? p.auto.x : nx.x, ty = nx.d <= 1 ? p.auto.y : nx.y, l = Math.hypot(tx - p.x, ty - p.y) || 1; mx = (tx - p.x) / l * 0.7; my = (ty - p.y) / l * 0.7; }
  }
  if (inp.sec && !s.rope) secondary(s);
  if (inp.tool) useTool(s);
  if (inp.drop && !s.rope) dropInput(s);
  if (s.rope) roped(s);
  else if (p.mode === 'foot') footStep(s, mx, my, inp.act); else { carStep(s, s.cars[p.car], mx, my, !!inp.boost); if (M.SCHED) { s.noise = 0; p.run = Math.abs(s.cars[p.car].v) > 140; } }
  if (s.toolNoise) { if (M.SCHED) s.noise = Math.max(s.noise || 0, s.toolNoise); s.toolNoise = 0; } /* 밧줄 쏘는 소리 */
  if (s.irOn) { s.irLeft -= DT; if (s.irLeft <= 1e-9) { s.irLeft = 0; s.irOn = false; addEvent(s, 'irOff'); } }
  if (M.SCHED) hear(s);
  copsStep(s);
  updateVision(s);
  detect(s);
  checkEnd(s);
  record(s);
}

function useTool(s) {
  const p = s.p, T = TOOLS[s.tool];
  /* 안경: 켜고 끔만(판정 · 수상함과 무관 · 차 안에서도) */
  if (s.tool === 'ir') { if (!s.irOn && s.irLeft <= 0) { addEvent(s, 'toolNo', { why: 'battery' }); return; } s.irOn = !s.irOn; addEvent(s, 'tool', { tool: 'ir', on: s.irOn }); return; }
  if (!T || s.toolLeft <= 0 || p.mode !== 'foot' || s.rope) { addEvent(s, 'toolNo'); return; }
  if (s.tool === 'rope') {
    const a = nearAnchor(s); if (!a) { addEvent(s, 'toolNo', { why: 'anchor' }); return; }
    s.rope = { id: a.id, x: a.to[0], y: a.to[1], fx: a.x, fy: a.y, t0: s.t, until: s.t + T.time }; s.toolNoise = T.sound;
    p.auto = null; p.crouch = false; p.a = Math.atan2(a.to[1] - p.y, a.to[0] - p.x);
    if (M.SCHED) s.toolAt = s.t;
    s.toolLeft--; addEvent(s, 'tool', { tool: 'rope', id: a.id }); return;
  }
  if (M.SCHED) s.toolAt = s.t; /* 낮: 도구 쓰는 그 걸음은 수상 */
  if (s.tool === 'jam') {
    const hit = s.cops.filter(c => c.type === 'cam' && Math.hypot(c.x - p.x, c.y - p.y) < T.range);
    if (!hit.length) { addEvent(s, 'toolNo', { why: 'far' }); return; }
    for (const c of hit) c.off = s.t + T.time;
  } else {
    const d = ray(p.x, p.y, p.a, T.throw), lx = p.x + Math.cos(p.a) * Math.max(0, d - 8), ly = p.y + Math.sin(p.a) * Math.max(0, d - 8);
    s.lure = { x: lx, y: ly, t: s.t };
    if (s.wanted === 0) for (const c of s.cops) if (c.type === 'guard' && (c.mode === 'patrol' || c.mode === 'return' || c.mode === 'lure') && Math.hypot(c.x - lx, c.y - ly) < T.hear && los(c.x, c.y, lx, ly)) { c.mode = 'lure'; c.lure = { x: lx, y: ly, until: s.t + T.time }; c.f = null; }
  }
  s.toolLeft--; addEvent(s, 'tool', { tool: s.tool });
}
function secondary(s) {
  const p = s.p;
  if (p.mode === 'car') { exitCar(s); return; }
  const k = nearKeyCar(s);
  if (k >= 0) { enterCar(s, k); return; }
  p.crouch = !p.crouch;
  addEvent(s, p.crouch ? 'crouch' : 'stand');
}
export function nearKeyCar(s) {
  let best = -1, bd = 44;
  for (const c of s.cars) if (c.kind === 'key') { const d = Math.hypot(c.x - s.p.x, c.y - s.p.y); if (d < bd) { bd = d; best = c.id; } }
  return best;
}
export function nearLoot(s) {
  for (const l of M.LOOT) if (!taken(s, l.id) && Math.hypot(l.x - s.p.x, l.y - s.p.y) < l.r) return l;
  return null;
}
function enterCar(s, id) { const p = s.p, c = s.cars[id]; p.mode = 'car'; p.car = id; p.crouch = false; p.auto = null; c.v = 0; c.vl = 0; p.x = c.x; p.y = c.y; addEvent(s, 'enter'); }
function exitCar(s) {
  const p = s.p, c = s.cars[p.car];
  const nx = -Math.sin(c.a), ny = Math.cos(c.a), fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const [ox, oy] of [[nx * -32, ny * -32], [nx * 32, ny * 32], [fx * -50, fy * -50], [fx * 50, fy * 50], [nx * -44 + fx * 20, ny * -44 + fy * 20], [nx * 44 - fx * 20, ny * 44 - fy * 20]]) {
    const o = { x: c.x + ox, y: c.y + oy };
    if (freeFoot(s, o.x, o.y)) { p.x = o.x; p.y = o.y; p.mode = 'foot'; p.car = -1; c.v = 0; c.vl = 0; addEvent(s, 'exit'); return true; }
  }
  addEvent(s, 'exitBlocked');
  return false;
}
function freeFoot(s, x, y) {
  const r = TUNE.bodyR;
  for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (M.SOLID_WALK.has(M.tileAtPx(x + dx, y + dy))) return false;
  if (x < 0 || y < 0 || x > M.W || y > M.H) return false;
  for (const c of s.cars) if (carCircles(c).some(q => Math.hypot(q.x - x, q.y - y) < CAR_R + r)) return false;
  return true;
}

/* 밧줄에 매달림: 못 움직임 · 털기 · 줍기 없음(눈치 · 수배는 detect 가 그대로 셈) → 1.2초 뒤 짝 자리에 섬 */
function roped(s) {
  const p = s.p; p.moving = false; p.speed = 0;
  if (M.SCHED) { s.noise = 0; p.robbing = false; p.run = false; }
  if (s.t >= s.rope.until - 1e-9) { p.x = s.rope.x; p.y = s.rope.y; p.auto = null; addEvent(s, 'ropeEnd', { id: s.rope.id }); s.rope = null; }
}
/* 뛰기 빠르기: 무게 합만큼 느림(블록 1 = 물건 수) · 두 손 물건이면 ×0.7(가방 규칙이 있는 지도만) */
function runSpeed(p) { const sp = TUNE.run * (1 - TUNE.bagSlow * bagLoad(p)); return M.BAG && M.BAG.twoHandRun && p.bag.some(b => b.twoHand) ? sp * M.BAG.twoHandRun : sp; }
function footStep(s, mx, my, act) {
  const p = s.p, mag = Math.min(1, Math.hypot(mx, my));
  if (M.SCHED) { s.noise = 0; p.robbing = false; p.run = false; }
  /* 떨어진 물건 다시 줍기: 그 자리에서 짧게 누름 */
  if (act && mag < 0.35 && s.dropped && s.dropped.length) { const k = nearDropped(s); if (k >= 0) { const d = s.dropped.splice(k, 1)[0]; delete d.x; delete d.y; p.bag.push(d); addEvent(s, 'pick', { id: d.id }); p.moving = false; p.speed = 0; return; } }
  const loot = nearLoot(s);
  if (act && loot && mag < 0.35) {
    p.rob[loot.id] = (p.rob[loot.id] || 0) + DT; p.moving = false; p.speed = 0;
    p.a = Math.atan2(loot.y - p.y, loot.x - p.x);
    if (M.SCHED) { p.robbing = true; if (M.MATS && loot.sound) s.noise = loot.sound; }
    if (p.rob[loot.id] >= loot.hold) { p.bag.push(itemOf(loot, s.slotN == null ? p.bag.length : s.slotN++)); addEvent(s, 'loot', { id: loot.id }); }
    return;
  }
  if (mag < 0.12) { p.speed = 0; p.moving = false; return; }
  let sp = p.crouch ? TUNE.crouch : mag > 0.82 ? runSpeed(p) : TUNE.walk * Math.max(0.35, mag / 0.82);
  if (mag > 0.82 && p.crouch) { p.crouch = false; sp = runSpeed(p); }
  if (M.BAG && M.BAG.walkSlow && mag <= 0.82) sp *= 1 - M.BAG.walkSlow * bagLoad(p);
  const vx = mx / mag * sp, vy = my / mag * sp;
  const o = { x: p.x + vx * DT, y: p.y + vy * DT };
  footCollide(s, o);
  p.speed = Math.hypot(o.x - p.x, o.y - p.y) / DT;
  p.moving = p.speed > 4;
  p.x = o.x; p.y = o.y; p.a = Math.atan2(vy, vx);
  /* 바닥 소리: 걷기 · 뛰기 반경(숙이면 0) × 가방 무게 */
  if (M.SCHED) { p.run = mag > 0.82; if (M.MATS && p.moving && !p.crouch) s.noise = M.floorNoise(p.x, p.y, p.run) * (M.BAG ? 1 + M.BAG.soundMul * bagLoad(p) : 1); }
}
/* 소리 반경 안 순찰 중 경비: 소리 쪽으로 1.5초 돌아봄(자리 · 시각표는 그대로 · 고개만) */
function hear(s) {
  if (!(s.noise > 0)) return;
  for (const c of s.cops) if (c.type === 'guard' && c.mode === 'patrol' && Math.hypot(c.x - s.p.x, c.y - s.p.y) < s.noise) {
    if (!c.look) c.la = c.a;
    c.look = { x: Math.round(s.p.x), y: Math.round(s.p.y), until: s.t + TUNE.lookT };
  }
}
function footCollide(s, o) {
  const r = TUNE.bodyR;
  for (let k = 0; k < 2; k++) {
    solidTilesPush(o, r, M.SOLID_WALK);
    for (const f of M.FURNITURE) pushCircleRect(o, r, f.x, f.y, f.w, f.h);
    for (const c of s.cars) for (const q of carCircles(c)) { const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy); if (d < CAR_R + r && d > 0.01) { o.x = q.x + dx / d * (CAR_R + r); o.y = q.y + dy / d * (CAR_R + r); } }
  }
}

/* 차: '가고 싶은 방향'을 밂 → 차가 알아서 핸들을 꺾음. 끼이면 자동 후진 */
function carStep(s, c, mx, my, boostPress) {
  const mag = Math.min(1, Math.hypot(mx, my));
  if (boostPress && s.boosts > 0 && s.boostT <= 0) { s.boosts--; s.boostT = TUNE.boostTime; addEvent(s, 'boost'); }
  if (s.boostT > 0) s.boostT -= DT;
  driveCar(s, c, mag > 0.15 ? Math.atan2(my, mx) : null, mag, s.boostT > 0 ? TUNE.carBoost : TUNE.carMax, true);
  s.p.x = c.x; s.p.y = c.y; s.p.a = c.a; s.p.speed = Math.abs(c.v);
}
function driveCar(s, c, want, thr, vmax, isPlayer) {
  if (c.rev > 0) {
    c.rev -= DT; c.v = Math.max(c.v - 600 * DT, -120);
    if (want !== null) { const d = wrap(want - c.a); c.a += Math.sign(d) * Math.min(Math.abs(d), 2.0 * DT); }
  } else if (want !== null) {
    const d = wrap(want - c.a), ad = Math.abs(d);
    const steer = 3.1 * Math.max(0.3, Math.min(1, Math.abs(c.v) / 110));
    const turn = Math.max(-steer * DT, Math.min(steer * DT, d));
    c.a += turn;
    c.vl -= turn * c.v * 0.55;
    const target = vmax * thr * (ad > 1.7 ? 0.42 : 1 - 0.4 * ad / 1.7);
    if (c.v < target) c.v = Math.min(target, c.v + (vmax > TUNE.carMax ? 620 : 340) * DT);
    else c.v = Math.max(target, c.v - 420 * DT);
  } else {
    c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 260 * DT);
  }
  c.vl *= Math.exp(-5.5 * DT);
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  const ox = c.x, oy = c.y;
  c.x += (fx * c.v - fy * c.vl) * DT; c.y += (fy * c.v + fx * c.vl) * DT;
  /* 벽 · 바리케이드 · 다른 차 */
  let hitN = null;
  for (let k = 0; k < 2; k++) {
    const cs = carCircles(c);
    for (const q of cs) {
      const o = { x: q.x, y: q.y };
      let n = solidTilesPush(o, CAR_R, isPlayer ? M.SOLID_CAR : M.SOLID_CAR);
      for (const b of allBars(s)) { const r = barRect(b); const nn = pushCircleRect(o, CAR_R, r.x, r.y, r.w, r.h); if (nn) n = nn; }
      if (n) { c.x += o.x - q.x; c.y += o.y - q.y; hitN = n; }
    }
    for (const other of allCars(s)) {
      if (other === c) continue;
      for (const q of carCircles(c)) for (const w of carCircles(other)) {
        const dx = q.x - w.x, dy = q.y - w.y, d = Math.hypot(dx, dy);
        if (d < CAR_R * 2 && d > 0.01) {
          const pen = CAR_R * 2 - d, movable = other.kind === 'key' && other !== c && s.p.car !== other.id ? 0.5 : other.kind === 'parked' || other.kind === 'key' ? 0 : 0.5;
          c.x += dx / d * pen * (1 - movable); c.y += dy / d * pen * (1 - movable);
          other.x -= dx / d * pen * movable; other.y -= dy / d * pen * movable;
          hitN = [dx / d, dy / d];
        }
      }
    }
  }
  if (hitN) {
    const dot = Math.abs(fx * hitN[0] + fy * hitN[1]);
    const before = Math.abs(c.v);
    c.v *= 1 - 0.65 * dot; c.vl *= 0.5;
    if (isPlayer && before > 90 && dot > 0.35) addEvent(s, 'bump', { k: Math.min(1, before / 260) });
  }
  /* 끼임: 밀고 있는데 1초 가까이 거의 못 움직이면 자동 후진 */
  const moved = Math.hypot(c.x - ox, c.y - oy) / DT;
  if (want !== null && thr > 0.3 && c.rev <= 0 && moved < 14) { c.stuck += DT; if (c.stuck > 0.6) { c.rev = 0.85; c.stuck = 0; if (isPlayer) addEvent(s, 'autoReverse'); } } else c.stuck = Math.max(0, c.stuck - DT * 2);
  if (isPlayer && Math.abs(c.vl) > 55 && Math.abs(c.v) > 80) { s.skids.push([c.x - fx * 22, c.y - fy * 22, c.a]); if (s.skids.length > 400) s.skids.shift(); }
}
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const allBars = s => s.extraBar ? [...s.bars, s.extraBar] : s.bars;
const allCars = s => { const out = []; for (const c of s.cars) out.push(c); for (const c of s.cops) if (c.type === 'car' || c.type === 'reinf') out.push(c); return out; };

/* ── 경찰 ─────────────────────────────── */
function copsStep(s) {
  const p = s.p;
  for (const cop of s.cops) {
    if (cop.type === 'cam') { const q = scheduled(s, cop, s.t); cop.a = q.a; continue; }
    if (cop.mode === 'patrol') {
      const q = scheduled(s, cop, s.t);
      if (cop.type === 'car') { cop.v = Math.hypot(q.x - cop.x, q.y - cop.y) / DT; if (cop.v > 400) cop.v = 0; }
      cop.x = q.x; cop.y = q.y; cop.a = q.a;
      if (cop.look) { if (s.t >= cop.look.until) { delete cop.look; delete cop.la; } else { cop.la += Math.max(-TUNE.lookTurn * DT, Math.min(TUNE.lookTurn * DT, wrap(Math.atan2(cop.look.y - cop.y, cop.look.x - cop.x) - cop.la))); cop.a = cop.la; } }
      continue;
    }
    if (cop.type === 'guard') guardAI(s, cop); else carAI(s, cop);
  }
  s.cops = s.cops.filter(c => !c.gone);
}
function targetFor(s, cop) {
  if (cop.mode === 'lure') return cop.lure;
  if (cop.mode === 'return') { const q = scheduled(s, cop, s.t); return q; }
  if (cop.mode === 'leave') return M.SPAWNS[cop.spawn];
  return s.seenNow ? { x: s.p.x, y: s.p.y } : s.lastSeen;
}
function guardAI(s, cop) {
  if (cop.stun > 0) { cop.stun -= DT; const w = Math.atan2(s.p.y - cop.y, s.p.x - cop.x); cop.a += Math.max(-8 * DT, Math.min(8 * DT, wrap(w - cop.a))); return; }
  const tg = targetFor(s, cop); if (!tg) return;
  const key = Math.floor(tg.x / 16) + ',' + Math.floor(tg.y / 16);
  if (!cop.f || cop.fk !== key || s.t - cop.ft > 1.2) { cop.f = walkField(tg.x, tg.y); cop.fk = key; cop.ft = s.t; }
  const d = Math.hypot(tg.x - cop.x, tg.y - cop.y);
  if (cop.mode === 'lure' && s.t > cop.lure.until) { cop.mode = 'return'; cop.f = null; return; }
  const sp = cop.mode === 'return' ? 90 : cop.mode === 'lure' ? 72 : s.seenNow ? TUNE.guardChase - (s.wanted <= 1 ? 10 : 0) : TUNE.guardSearch;
  if (cop.mode === 'return' && d < 14) { cop.mode = 'patrol'; return; } /* 14: 아래 '둘러보기(10 안)'보다 넓어야 제 자리 곁에서 맴돌다 못 돌아가는 막힘이 없음 */
  if (d < 10) { cop.a += 2.2 * DT; return; }   /* 마지막 목격 지점: 둘러봄 */
  const nx = flowNext(cop.f, cop.x, cop.y, 2);
  const tx = !nx || nx.d <= 1 ? tg.x : nx.x, ty = !nx || nx.d <= 1 ? tg.y : nx.y;
  const l = Math.hypot(tx - cop.x, ty - cop.y) || 1;
  const o = { x: cop.x + (tx - cop.x) / l * sp * DT, y: cop.y + (ty - cop.y) / l * sp * DT };
  solidTilesPush(o, 7, M.SOLID_WALK);
  const want = Math.atan2(ty - cop.y, tx - cop.x);
  cop.a += Math.max(-6 * DT, Math.min(6 * DT, wrap(want - cop.a)));
  cop.x = o.x; cop.y = o.y;
}
function carAI(s, cop) {
  const tg = targetFor(s, cop); if (!tg) { driveCar(s, cop, null, 0, 0, false); return; }
  const key = Math.floor(tg.x / 32) + ',' + Math.floor(tg.y / 32);
  if (!cop.f || cop.fk !== key || s.t - cop.ft > 0.8) { cop.f = roadField(tg.x, tg.y); cop.fk = key; cop.ft = s.t; }
  const d = Math.hypot(tg.x - cop.x, tg.y - cop.y);
  if (cop.mode === 'return' && d < 48) { cop.mode = 'patrol'; return; }
  if (cop.mode === 'leave' && (d < 110 || s.t - (cop.leaveT || (cop.leaveT = s.t)) > 15)) { cop.gone = true; return; }
  const nx = flowNext(cop.f, cop.x, cop.y, 3);
  if (!nx || (nx.d <= 1 && d < 70)) { driveCar(s, cop, null, 0, 0, false); return; }
  const want = Math.atan2(nx.y - cop.y, nx.x - cop.x);
  const vmax = cop.mode === 'chase' ? TUNE.copCar[Math.max(1, s.wanted)] : 170;
  driveCar(s, cop, want, nx.d < 3 ? 0.55 : 1, vmax, false);
}
function setWanted(s, w) {
  const prev = s.wanted;
  s.wanted = Math.max(0, Math.min(3, w));
  s.maxWanted = Math.max(s.maxWanted, s.wanted);
  if (s.wanted > prev) {
    if (prev === 0) { s.wantedAt = s.t; for (const c of s.cops) if (c.type === 'guard') c.stun = 0.7; }
    addEvent(s, 'wantedUp', { w: s.wanted });
    /* 1단계: 순찰차 · 경비가 마지막 목격 지점으로 · 2단계: 지원 순찰차 · 3단계: 지원 하나 더 + 다리 입구 바리케이드 */
    for (const cop of s.cops) if (cop.type !== 'cam' && cop.mode !== 'leave') { cop.mode = 'chase'; if (cop.look) { delete cop.look; delete cop.la; } }
    if (s.wanted >= 2 && s.reinf < s.wanted - 1) spawnReinf(s);
    if (s.wanted >= 3 && s.reinf < 2) spawnReinf(s);
    if (s.wanted >= 3 && !s.extraBar && M.EXTRA_BAR) s.extraBar = { x: M.EXTRA_BAR.x, y: M.EXTRA_BAR.y, horiz: M.EXTRA_BAR.horiz, extra: true };
  } else if (s.wanted < prev) {
    addEvent(s, 'wantedDown', { w: s.wanted });
    if (s.wanted === 0) {
      s.notice = 0.35; s.extraBar = null;
      for (const cop of s.cops) { if (cop.type === 'reinf') cop.mode = 'leave'; else if (cop.type !== 'cam') cop.mode = 'return'; cop.f = null; }
    }
  }
}
function spawnReinf(s) {
  if (!M.SPAWNS.length) return; /* 지원 순찰차가 들어올 곳이 없는 지도 */
  const sp = M.SPAWNS.map((q, i) => [i, Math.hypot(q.x - s.p.x, q.y - s.p.y)]).sort((a, b) => b[1] - a[1])[s.reinf % M.SPAWNS.length][0];
  const q = M.SPAWNS[sp];
  s.cops.push({ type: 'reinf', i: s.reinf, spawn: sp, mode: 'chase', x: q.x, y: q.y, a: q.a, v: 120, vl: 0, stuck: 0, rev: 0 });
  s.reinf++;
}

/* ── 시야 · 들킴 ─────────────────────────────── */
export function copView(cop) {
  if (cop.type === 'guard') return { ...VIEW.guard, x: cop.x + Math.cos(cop.a) * 6, y: cop.y + Math.sin(cop.a) * 6 };
  if (cop.type === 'cam') return { ...VIEW.cam, x: cop.x, y: cop.y };
  return { ...VIEW.car, x: cop.x + Math.cos(cop.a) * 34, y: cop.y + Math.sin(cop.a) * 34 };
}
/* 낮 시야(100° · 240px · 카메라는 밤 값 ×1.3) */
export function copViewDay(cop) {
  if (cop.type === 'guard') return { ...VIEW_DAY.guard, x: cop.x + Math.cos(cop.a) * 6, y: cop.y + Math.sin(cop.a) * 6 };
  if (cop.type === 'cam') return { ...VIEW_DAY.cam, x: cop.x, y: cop.y };
  return { ...VIEW_DAY.car, x: cop.x + Math.cos(cop.a) * 34, y: cop.y + Math.sin(cop.a) * 34 };
}
/* poly = 지금 판정에 쓰는 시야(낮엔 낮 시야 · 밤 · 해 질 녘엔 밤 시야) · dpoly = 낮 시야(낮 · 해 질 녘) — 그리는 것도 이 둘 그대로 */
export function updateVision(s) {
  const ph = M.SCHED ? phaseAt(s.t) : 'night';
  for (const cop of s.cops) {
    if (cop.off > s.t) { cop.poly = []; if (M.SCHED) cop.dpoly = []; continue; }
    if (ph !== 'day') { const v = copView(cop); cop.poly = cone(v.x, v.y, cop.a, v.fov, v.range, v.n); }
    if (M.SCHED) { if (ph === 'night') cop.dpoly = null; else { const d = copViewDay(cop); cop.dpoly = cone(d.x, d.y, cop.a, d.fov, d.range, d.n); if (ph === 'day') cop.poly = cop.dpoly; } }
  }
}
export function inShade(x, y) { return M.SHADE.some(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h); }
export function inLamp(x, y) { return M.LAMPS.some(l => Math.hypot(l.x - x, l.y - y) < l.r); }
/* 밤 판정(빛 = 판정): 시야 다각형 · 켜진 빛 원 + 경찰 직접 보임 · 그늘(멈추거나 숙임) */
function judgeNight(s, pts, tile) {
  const p = s.p;
  let hidden = p.mode === 'foot' ? inShade(p.x, p.y) && (p.crouch || !p.moving) && !s.rope : tile === 'g' && Math.abs(s.cars[p.car].v) < 20; /* 밧줄에 매달린 동안은 그늘에서도 안 숨음 */
  if (!hidden && M.CROWDS.length && !s.rope) { const cr = crowdHit(s, s.t, true); if (cr.in && !cr.against && !p.run && !p.crouch) hidden = true; } /* 밤에도 가리는 무리(다리 위 산책) */
  const seenBy = [];
  let rate = 0;
  if (!hidden) for (const cop of s.cops) {
    if (pts.some(q => inPoly(cop.poly, q.x, q.y))) {
      const v = copView(cop), d = Math.hypot(p.x - v.x, p.y - v.y);
      rate = Math.max(rate, TUNE.notice.near + (TUNE.notice.far - TUNE.notice.near) * Math.min(1, d / v.range));
      seenBy.push(cop);
    }
  }
  const exposed = !hidden && (M.SCHED ? litAt(s.patrol, p.x, p.y, s.t) : inLamp(p.x, p.y));
  if (exposed && !seenBy.length) for (const cop of s.cops) {
    if (cop.type === 'cam') continue;
    if (Math.hypot(cop.x - p.x, cop.y - p.y) < TUNE.lampSee && los(cop.x, cop.y, p.x, p.y)) { rate = Math.max(rate, TUNE.notice.lamp); seenBy.push(cop); break; }
  }
  return { hidden, seenBy, visBy: seenBy, rate, exposed, sus: null };
}
/* 수상한 행동(낮): 닫힌 구역 · 뛰기 · 털기 · 숙여 걷기 · 무리 흐름 거스르기 · 도구 쓰는 걸음 — 없으면 보여도 눈치 0 */
export function suspicion(s, cr) {
  const p = s.p;
  if (s.toolAt === s.t || s.rope) return 'tool'; /* 밧줄에 매달린 1.2초 내내 수상 */
  if (p.robbing) return 'rob';
  if (M.closedAt(p.x, p.y, s.t)) return 'closed';
  if (p.run) return 'run';
  if (p.mode === 'foot' && p.crouch && p.moving) return 'crouch';
  if (cr && cr.against) return 'flow';
  return null;
}
/* 낮 판정: 시야 = 낮 시야 다각형(벽 · 차 상자에 잘림) − 무리 속(평범하게 걸을 때) − 그림자(120px 밖) · 눈치는 수상할 때만 */
function judgeDay(s, pts) {
  const p = s.p, cr = crowdHit(s, s.t, false), sus = suspicion(s, cr);
  const hidden = p.mode === 'foot' && cr.in && !sus;
  const sh = p.mode === 'foot' && inDayShade(p.x, p.y, s.t);
  const visBy = []; let rate = 0;
  if (!hidden) for (const cop of s.cops) {
    if (!cop.dpoly || !pts.some(q => inPoly(cop.dpoly, q.x, q.y))) continue;
    const v = copViewDay(cop), d = Math.hypot(p.x - v.x, p.y - v.y);
    if (sh && d > TUNE.dayShadeSee) continue;
    visBy.push(cop);
    rate = Math.max(rate, TUNE.notice.near + (TUNE.notice.far - TUNE.notice.near) * Math.min(1, d / v.range));
  }
  if (!sus) rate = 0; else if (sus === 'flow') rate *= TUNE.flowMul;
  return { hidden, visBy, seenBy: s.wanted > 0 || sus ? visBy : [], rate, exposed: false, sus };
}
function detect(s) {
  const p = s.p;
  const pts = p.mode === 'car' ? carCircles(s.cars[p.car]) : [{ x: p.x, y: p.y }];
  const tile = M.tileAtPx(p.x, p.y);
  let J;
  const ph = M.SCHED ? phaseAt(s.t) : 'night';
  if (ph === 'night') J = judgeNight(s, pts, tile);
  else if (ph === 'day') J = judgeDay(s, pts);
  else { /* 해 질 녘 6초: 켜진 빛 원 안은 밤 판정 · 두 판정 중 도둑에게 유리한 쪽(눈치 증가가 작은 쪽 · 같으면 보는 수가 적은 쪽) */
    const n = judgeNight(s, pts, tile), d = judgeDay(s, pts), sc = j => (s.wanted ? 0 : j.rate) * 1000 + j.seenBy.length;
    J = sc(n) < sc(d) ? n : d; J = { ...J, sus: d.sus };
  }
  s.hidden = J.hidden; s.seenBy = J.seenBy; s.exposed = J.exposed;
  let rate = J.rate;
  if (M.SCHED) { s.visBy = J.visBy.map(c => s.cops.indexOf(c)); s.sus = J.sus; s.phase = ph; }
  /* 몸이 닿음 */
  let touch = false;
  for (const cop of s.cops) {
    if (cop.type === 'guard') { if (Math.hypot(cop.x - p.x, cop.y - p.y) < (p.mode === 'car' ? 30 : 17)) touch = true; }
    else if (cop.type !== 'cam' && p.mode === 'foot') { if (carCircles(cop).some(q => Math.hypot(q.x - p.x, q.y - p.y) < CAR_R + TUNE.bodyR + 2)) touch = true; }
  }
  if (touch && p.mode === 'foot') { if (s.wanted >= 1 && s.t - (s.wantedAt || 0) > 1.3) return caught(s); s.seenBy.push(null); rate = 99; }
  s.seenNow = s.seenBy.length > 0;
  if (M.SCHED && s.wanted === 0 && !s.seenNow) rate = 0;
  if (s.seenNow) { s.lastSeen = { x: p.x, y: p.y }; if (s.firstSeenAt < 0) s.firstSeenAt = s.t; }
  if (s.wanted === 0) {
    if (s.seenNow) s.notice = Math.min(1, s.notice + rate * DT); else s.notice = Math.max(0, s.notice - TUNE.notice.decay * DT);
    if (s.notice >= 1) { s.notice = 1; s.seenT = 0; s.oos = 0; addEvent(s, 'spotted'); setWanted(s, 1); }
  } else {
    if (s.seenNow) { s.oos = 0; s.seenT += DT; if (s.seenT >= TUNE.seenUp && s.wanted < 3) { s.seenT = 0; setWanted(s, s.wanted + 1); } }
    else { s.seenT = Math.max(0, s.seenT - DT); s.oos += DT * (M.HIDE_TILE.has(tile) || s.hidden ? 2 : 1); if (s.oos >= TUNE.oosDown) { s.oos = 0; setWanted(s, s.wanted - 1); } }
  }
  /* 차에 탄 채 순찰차에 막힘 */
  if (p.mode === 'car' && s.wanted >= 1) {
    const c = s.cars[p.car];
    const near = s.cops.some(cop => (cop.type === 'car' || cop.type === 'reinf') && cop.mode === 'chase' && Math.hypot(cop.x - c.x, cop.y - c.y) < 72);
    if (near && Math.abs(c.v) < 32) { s.caughtT += DT; if (s.caughtT > 1.6) caught(s); } else s.caughtT = Math.max(0, s.caughtT - DT * 2);
  } else s.caughtT = 0;
}
function caught(s) { s.over = 'caught'; addEvent(s, 'caught'); recordFrame(s); }
function checkEnd(s) {
  if (s.over) return;
  const p = s.p;
  for (const e of M.ESCAPES) {
    const inside = p.x >= e.x - 40 && p.x <= e.x + e.w + 40 && p.y >= e.y - 40 && p.y <= e.y + e.h + 40 && (p.x < 0 || p.y < 0 || p.x > M.W || p.y > M.H || (p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h));
    if (inside) {
      if (M.NEED.length ? !M.NEED.every(id => bagHas(p, id)) : !p.bag.length) { if (!s.noLootWarn || s.t - s.noLootWarn > 3) { s.noLootWarn = s.t; addEvent(s, 'needLoot'); } return; }
      if (!e.car && p.mode === 'car') return;
      s.over = 'escaped'; s.escape = e.id; addEvent(s, 'escaped', { id: e.id }); recordFrame(s); return;
    }
  }
}
export function score(s) {
  /* 들고 나온 것만 내 것: 잡히면 0 */
  const loot = s.over === 'caught' ? 0 : s.p.bag.reduce((a, b) => a + b.value, 0);
  const stars = [s.p.bag.length === M.LOOT.length, s.maxWanted === 0, s.t <= TUNE.par];
  return { loot, stars, n: stars.filter(Boolean).length, time: s.t };
}

/* ── 다시 보기 기록 · 되감기 ─────────────────────────────── */
function record(s) {
  s.frameT += DT; if (s.frameT >= 0.1) { s.frameT -= 0.1; recordFrame(s); }
  s.snapT += DT; if (s.snapT >= 0.5) { s.snapT = 0; s.snaps.push(snapshot(s)); if (s.snaps.length > 8) s.snaps.shift(); }
}
function recordFrame(s) {
  const p = s.p, r = v => Math.round(v);
  const f = [Math.round(s.t * 10) / 10, r(p.x), r(p.y), Math.round(p.a * 100) / 100, p.mode === 'car' ? 1 : 0, s.wanted, Math.round(s.notice * 100), s.cops.map(c => [CODE[c.type], r(c.x), r(c.y), Math.round(c.a * 100) / 100])];
  if (M.SCHED) f.push([r(s.noise || 0), s.sus || 0, p.bag.length]); /* 파리: 소리 반경 · 수상한 까닭 · 가방 수 */
  s.frames.push(f);
}
const CODE = { car: 'v', guard: 'g', cam: 'm', reinf: 'r' };
const SKIP = new Set(['patrol', 'frames', 'snaps', 'skids', 'events']);
export function snapshot(s) {
  const o = {};
  for (const k in s) if (!SKIP.has(k)) o[k] = s[k];
  return JSON.parse(JSON.stringify(o, (k, v) => (k === 'f' || k === 'poly' || k === 'dpoly' ? undefined : v)));
}
/* 잡히기 약 2초 전으로 */
export function rewind(s) {
  const snap = s.snaps.length >= 5 ? s.snaps[s.snaps.length - 5] : s.snaps[0];
  if (!snap) return false;
  const keep = { patrol: s.patrol, frames: s.frames, snaps: [], skids: s.skids, events: s.events };
  for (const k of Object.keys(s)) if (!SKIP.has(k)) delete s[k];
  Object.assign(s, JSON.parse(JSON.stringify(snap)), keep);
  s.over = null; s.rewinds = (s.rewinds || 0) + 1;
  addEvent(s, 'rewind');
  updateVision(s);
  return true;
}
export { PERIOD };
/* 검증 · 시험용: 수배 단계를 바로 올림 */
export function forceWanted(s, w) { s.notice = 1; s.lastSeen = { x: s.p.x, y: s.p.y }; while (s.wanted < w) setWanted(s, s.wanted + 1); s.wantedAt = s.t; }
