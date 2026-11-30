// 도둑 판 시뮬레이션 — 결정적(같은 입력 = 같은 결과). 게임 화면 · 검증 봇 · 회귀 봇이 모두 이 코드를 쓴다.
import * as M from './map.js?v=0.99.138';
import { cone, inPoly, los, ray, VIEW } from './vision.js?v=0.99.138';
import { carAt, guardAt, camAngle, barRect, PERIOD } from './patrol.js?v=0.99.138';

export const DT = 1 / 60;
/* 판정 버전: sim · 지도 · 순찰 규칙이 바뀌면 올림 — 서버가 다른 버전의 기록은 받지 않음(다시 돌리면 결과가 달라지므로) */
export const SIM_VER = 2;
export const TUNE = {
  walk: 80, run: 132, crouch: 44, bagSlow: 0.07, bodyR: 8,
  carMax: 262, carBoost: 410, boostTime: 1.3, boosts: 3,
  notice: { near: 2.3, far: 0.75, lamp: 0.5, decay: 0.5 }, /* 11-30 처음 하는 사람 손맛: 가장자리를 스칠 때 덜 억울하게(2.6 · 0.9 · 0.42 → ) */
  oosDown: 4, seenUp: 3, lampSee: 260,
  guardChase: 104, guardSearch: 82, copCar: [0, 175, 218, 238],
  par: 150,
};
/* 도둑 도구(판 시작 전에 하나 고름 · 걸어 다닐 때만 씀) — 남이 짠 순찰을 '잠깐' 흔드는 것까지만, 판정은 그대로 그려 보임
   jam  전파 방해기: 가까운(300px) 카메라를 8초 끔(시야가 사라짐) · 1번
   lure 소리 미끼: 바라보는 쪽 140px(벽에서 멈춤)에 동전을 던짐 → 260px 안에서 그 자리가 보이는(벽에 안 막힌) 경비가 가 보고 2초 둘러본 뒤 제 순찰로 돌아감 · 2번 */
export const TOOLS = {
  jam: { name: '전파 방해기', uses: 1, range: 300, time: 8 },
  lure: { name: '소리 미끼', uses: 2, throw: 140, hear: 260, time: 7 },
};

/* 걷기 칸 · 경찰 도로 칸(흐름장 길찾기) */
const WALK = M.buildWalkGrid();
const RG = new Uint8Array(M.COLS * M.ROWS);
for (let r = 0; r < M.ROWS; r++) for (let c = 0; c < M.COLS; c++) RG[r * M.COLS + c] = M.POLICE_ROAD.has(M.GRID[r][c]) ? 1 : 0;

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

/* ── 상태 ─────────────────────────────── */
export function createSim(patrol, opts = {}) {
  const s = {
    t: 0, patrol, over: null, overT: 0,
    p: { x: M.START.x, y: M.START.y, a: -Math.PI / 2, mode: 'foot', car: -1, crouch: false, bag: [], rob: {}, speed: 0, auto: null, moving: false },
    cars: [], cops: [], bars: (patrol.bars || []).map(b => ({ ...b })), extraBar: null,
    notice: 0, wanted: 0, seenT: 0, oos: 0, lastSeen: null, maxWanted: 0, seenNow: false, seenBy: [], exposed: false, hidden: false,
    caughtT: 0, boosts: TUNE.boosts, boostT: 0, events: [], skids: [], frames: [], frameT: 0, snaps: [], snapT: 0,
    reinf: 0, rewinds: 0, firstSeenAt: -1,
    tool: TOOLS[opts.tool] ? opts.tool : null, toolLeft: TOOLS[opts.tool] ? TOOLS[opts.tool].uses : 0, lure: null,
  };
  M.KEY_CARS.forEach((k, i) => s.cars.push({ id: i, kind: 'key', x: k.x, y: k.y, a: k.a, v: 0, vl: 0, stuck: 0, rev: 0, last: [k.x, k.y] }));
  M.PARKED.forEach((k, i) => s.cars.push({ id: 100 + i, kind: 'parked', x: k.x, y: k.y, a: k.a, v: 0, vl: 0, look: k.kind }));
  if (patrol.car && patrol.car.route && patrol.car.route.length >= 2) s.cops.push({ type: 'car', i: 0, mode: 'patrol', x: 0, y: 0, a: 0, v: 0, vl: 0, stuck: 0, rev: 0, last: [0, 0] });
  (patrol.guards || []).forEach((g, i) => { if (g.path && g.path.length) s.cops.push({ type: 'guard', i, mode: 'patrol', x: g.path[0][0], y: g.path[0][1], a: g.path[0][2] }); });
  (patrol.cams || []).forEach((c, i) => s.cops.push({ type: 'cam', i, mode: 'patrol', x: c.x, y: c.y, a: c.a }));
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
  if (inp.sec) secondary(s);
  if (inp.tool) useTool(s);
  if (p.mode === 'foot') footStep(s, mx, my, inp.act); else carStep(s, s.cars[p.car], mx, my, !!inp.boost);
  copsStep(s);
  updateVision(s);
  detect(s);
  checkEnd(s);
  record(s);
}

function useTool(s) {
  const p = s.p, T = TOOLS[s.tool];
  if (!T || s.toolLeft <= 0 || p.mode !== 'foot') { addEvent(s, 'toolNo'); return; }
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
  for (const l of M.LOOT) if (!s.p.bag.includes(l.id) && Math.hypot(l.x - s.p.x, l.y - s.p.y) < l.r) return l;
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

function footStep(s, mx, my, act) {
  const p = s.p, mag = Math.min(1, Math.hypot(mx, my));
  const loot = nearLoot(s);
  if (act && loot && mag < 0.35) {
    p.rob[loot.id] = (p.rob[loot.id] || 0) + DT; p.moving = false; p.speed = 0;
    p.a = Math.atan2(loot.y - p.y, loot.x - p.x);
    if (p.rob[loot.id] >= loot.hold) { p.bag.push(loot.id); addEvent(s, 'loot', { id: loot.id }); }
    return;
  }
  if (mag < 0.12) { p.speed = 0; p.moving = false; return; }
  let sp = p.crouch ? TUNE.crouch : mag > 0.82 ? TUNE.run * (1 - TUNE.bagSlow * p.bag.length) : TUNE.walk * Math.max(0.35, mag / 0.82);
  if (mag > 0.82 && p.crouch) { p.crouch = false; sp = TUNE.run * (1 - TUNE.bagSlow * p.bag.length); }
  const vx = mx / mag * sp, vy = my / mag * sp;
  const o = { x: p.x + vx * DT, y: p.y + vy * DT };
  footCollide(s, o);
  p.speed = Math.hypot(o.x - p.x, o.y - p.y) / DT;
  p.moving = p.speed > 4;
  p.x = o.x; p.y = o.y; p.a = Math.atan2(vy, vx);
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
      cop.x = q.x; cop.y = q.y; cop.a = q.a; continue;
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
    for (const cop of s.cops) if (cop.type !== 'cam' && cop.mode !== 'leave') cop.mode = 'chase';
    if (s.wanted >= 2 && s.reinf < s.wanted - 1) spawnReinf(s);
    if (s.wanted >= 3 && s.reinf < 2) spawnReinf(s);
    if (s.wanted >= 3 && !s.extraBar) s.extraBar = { x: 640, y: 228 - 64, horiz: true, extra: true };
  } else if (s.wanted < prev) {
    addEvent(s, 'wantedDown', { w: s.wanted });
    if (s.wanted === 0) {
      s.notice = 0.35; s.extraBar = null;
      for (const cop of s.cops) { if (cop.type === 'reinf') cop.mode = 'leave'; else if (cop.type !== 'cam') cop.mode = 'return'; cop.f = null; }
    }
  }
}
function spawnReinf(s) {
  const sp = M.SPAWNS.map((q, i) => [i, Math.hypot(q.x - s.p.x, q.y - s.p.y)]).sort((a, b) => b[1] - a[1])[s.reinf % 2][0];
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
export function updateVision(s) {
  for (const cop of s.cops) { if (cop.off > s.t) { cop.poly = []; continue; } const v = copView(cop); cop.poly = cone(v.x, v.y, cop.a, v.fov, v.range, v.n); }
}
export function inShade(x, y) { return M.SHADE.some(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h); }
export function inLamp(x, y) { return M.LAMPS.some(l => Math.hypot(l.x - x, l.y - y) < M.LAMP_R); }
function detect(s) {
  const p = s.p;
  const pts = p.mode === 'car' ? carCircles(s.cars[p.car]) : [{ x: p.x, y: p.y }];
  const tile = M.tileAtPx(p.x, p.y);
  s.hidden = p.mode === 'foot' ? inShade(p.x, p.y) && (p.crouch || !p.moving) : tile === 'g' && Math.abs(s.cars[p.car].v) < 20;
  s.seenBy = [];
  let rate = 0;
  if (!s.hidden) for (const cop of s.cops) {
    if (pts.some(q => inPoly(cop.poly, q.x, q.y))) {
      const v = copView(cop), d = Math.hypot(p.x - v.x, p.y - v.y);
      rate = Math.max(rate, TUNE.notice.near + (TUNE.notice.far - TUNE.notice.near) * Math.min(1, d / v.range));
      s.seenBy.push(cop);
    }
  }
  s.exposed = !s.hidden && inLamp(p.x, p.y);
  if (s.exposed && !s.seenBy.length) for (const cop of s.cops) {
    if (cop.type === 'cam') continue;
    if (Math.hypot(cop.x - p.x, cop.y - p.y) < TUNE.lampSee && los(cop.x, cop.y, p.x, p.y)) { rate = Math.max(rate, TUNE.notice.lamp); s.seenBy.push(cop); break; }
  }
  /* 몸이 닿음 */
  let touch = false;
  for (const cop of s.cops) {
    if (cop.type === 'guard') { if (Math.hypot(cop.x - p.x, cop.y - p.y) < (p.mode === 'car' ? 30 : 17)) touch = true; }
    else if (cop.type !== 'cam' && p.mode === 'foot') { if (carCircles(cop).some(q => Math.hypot(q.x - p.x, q.y - p.y) < CAR_R + TUNE.bodyR + 2)) touch = true; }
  }
  if (touch && p.mode === 'foot') { if (s.wanted >= 1 && s.t - (s.wantedAt || 0) > 1.3) return caught(s); s.seenBy.push(null); rate = 99; }
  s.seenNow = s.seenBy.length > 0;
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
      if (!p.bag.length) { if (!s.noLootWarn || s.t - s.noLootWarn > 3) { s.noLootWarn = s.t; addEvent(s, 'needLoot'); } return; }
      if (!e.car && p.mode === 'car') return;
      s.over = 'escaped'; s.escape = e.id; addEvent(s, 'escaped', { id: e.id }); recordFrame(s); return;
    }
  }
}
export function score(s) {
  const loot = s.p.bag.reduce((a, id) => a + M.LOOT[id].value, 0);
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
  s.frames.push([Math.round(s.t * 10) / 10, r(p.x), r(p.y), Math.round(p.a * 100) / 100, p.mode === 'car' ? 1 : 0, s.wanted, Math.round(s.notice * 100), s.cops.map(c => [CODE[c.type], r(c.x), r(c.y), Math.round(c.a * 100) / 100])]);
}
const CODE = { car: 'v', guard: 'g', cam: 'm', reinf: 'r' };
const SKIP = new Set(['patrol', 'frames', 'snaps', 'skids', 'events']);
export function snapshot(s) {
  const o = {};
  for (const k in s) if (!SKIP.has(k)) o[k] = s[k];
  return JSON.parse(JSON.stringify(o, (k, v) => (k === 'f' || k === 'poly' ? undefined : v)));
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
