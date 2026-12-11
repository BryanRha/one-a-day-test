// 봇 — 순찰 생성기(시작 순찰) · 도둑 봇(계획 따라가기 · 사람처럼 · 무작위 · 수배 탈출)
// 도둑 봇은 화면에 보이는 것(경찰 위치 · 시야 · 털 곳 · 탈출선)만 쓴다.
import * as M from './map.js?v=777828d376';
import { walkField, flowNext, flowField, nearLoot, nearKeyCar, allBars, inShade, taken, bagHas, phaseAt, crowdsAt } from './sim.js?v=777828d376';
import { PERIOD, HZ, LIMITS, snapBarricade, snapCamera, barRect } from './patrol.js?v=777828d376';
import { inPoly } from './vision.js?v=777828d376';

export function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

/* ── 순찰 생성(봇) ─────────────────────────────── */
/* 순찰차 네모 길(교차로 격자 LANES × ROADS 에서 고른 직사각형) · 경비 들를 자리(지도 데이터 bot) — 지도가 바뀌면 다시 */
let RECTS, GUARD_SPOTS;
M.onLevel(() => {
  const nx = M.LANES.length, ny = M.ROADS.length; RECTS = [];
  for (let c0 = 0; c0 < nx; c0++) for (let c1 = c0 + 1; c1 < nx; c1++) for (let r0 = 0; r0 < ny; r0++) for (let r1 = r0 + 1; r1 < ny; r1++) RECTS.push([r0 * nx + c0, r0 * nx + c1, r1 * nx + c1, r1 * nx + c0]);
  GUARD_SPOTS = M.BOT ? M.BOT.guardSpots : [];
});
export function walkPath(from, to, speed) {
  const f = walkField(to[0], to[1]); const out = []; let x = from[0], y = from[1], a = 0;
  for (let i = 0; i < 600; i++) {
    const n = flowNext(f, x, y, 1); if (!n) break; /* 한 칸 앞만 봄: 두 칸 앞을 보면 건물 모서리를 가로질러 벽 속을 걷는 길이 생김 */
    const tx = n.d <= 1 ? to[0] : n.x, ty = n.d <= 1 ? to[1] : n.y, d = Math.hypot(tx - x, ty - y);
    if (Math.hypot(to[0] - x, to[1] - y) < speed / HZ) { x = to[0]; y = to[1]; out.push([x, y, a]); break; }
    a = Math.atan2(ty - y, tx - x); const st = Math.min(d, speed / HZ); x += Math.cos(a) * st; y += Math.sin(a) * st; out.push([x, y, a]);
  }
  return out;
}
export function genGuard(R, around, lv = 1, inner = null) {
  let spots = GUARD_SPOTS.filter(s => !around || Math.hypot(s[0] - around[0], s[1] - around[1]) < 520);
  if (inner) spots = spots.filter(s => Math.hypot(s[0] - inner[0][0], s[1] - inner[0][1]) < 420);
  for (let tries = 0; tries < 20; tries++) {
    const k = 2 + Math.floor(R() * 3), wp = [];
    for (let i = 0; i < k; i++) wp.push(spots[Math.floor(R() * spots.length)]);
    if (inner) wp[Math.floor(R() * k)] = inner[Math.floor(R() * inner.length)];
    /* 단계: 0 느리고 오래 섬 · 3 빠르고 짧게 섬 */
    const speed = [44, 50, 58, 66][lv] + R() * 14, path = [];
    let a = R() * 6.28;
    for (let i = 0; i < k; i++) {
      const seg = walkPath(wp[i], wp[(i + 1) % k], speed);
      /* 서서 둘러보기 */
      const stand = Math.floor(([2.2, 1, 0.8, 0.5][lv] + R() * [3, 2.5, 2, 1.5][lv]) * HZ), turn = (R() - 0.5) * 3;
      const last = path.length ? path[path.length - 1] : [wp[i][0], wp[i][1], a];
      for (let j = 0; j < stand; j++) path.push([last[0], last[1], last[2] + turn * Math.sin(j / stand * Math.PI)]);
      path.push(...seg);
    }
    if (path.length > PERIOD * HZ || path.length < 60) continue;
    while (path.length < PERIOD * HZ) { const l = path[path.length - 1]; path.push([l[0], l[1], l[2] + 0.04]); }
    return { path: path.map(p => [Math.round(p[0]), Math.round(p[1]), Math.round(p[2] * 100) / 100]) };
  }
  return null;
}
const ADJ = ['기우뚱한', '느긋한', '깐깐한', '졸린', '꼼꼼한', '변덕스런', '늦깎이', '부지런한', '조용한', '수상한'];
const NOUN = ['야간조', '순찰대', '경비반', '골목지기', '부엉이', '등대지기', '초병', '문지기', '파수꾼', '밤손님 사냥꾼'];
export function patrolName(R) { return ADJ[Math.floor(R() * ADJ.length)] + ' ' + NOUN[Math.floor(R() * NOUN.length)]; }
/* lv: 0 입문(경비 하나 · 느림 · 카메라 드묾) ~ 3 어려움(경비 둘이 털 곳 안을 들름 · 빠름 · 카메라가 털 곳 곁) */
export function genPatrol(seed, lv = 1) {
  if (M.GUARD_DOORS.length) return genPatrolDoors(seed, lv); /* 경비 문 · 카메라 후보가 정해진 지도(파리) */
  const R = rng(seed), B = M.BOT; /* 털 곳 안쪽 자리(단계 2~3 경비가 들름) · 둘레 · 카메라 자리는 지도 데이터 */
  let route = RECTS[Math.floor(R() * RECTS.length)].slice(); if (R() < 0.5) route.reverse();
  const guards = [];
  const g1 = genGuard(R, B.guard1.around, lv, lv >= 2 ? B.guard1.inner : null); if (g1) guards.push(g1);
  if (R() < [0, 0.6, 0.9, 1][lv]) { const off = lv >= 3 || R() < 0.5; const g2 = genGuard(R, off ? B.guard2.off : B.guard2.open, lv, lv >= 3 && off ? B.guard2.inner : null); if (g2) guards.push(g2); }
  const cams = [];
  if (R() < [0.3, 0.8, 0.95, 1][lv]) for (let t = 0; t < 40; t++) { const near = lv >= 2 ? (R() < 0.5 ? B.cams.hard[0] : B.cams.hard[1]) : B.cams.easy; const c = snapCamera(near[0] + R() * near[2], near[1] + R() * near[3]); if (c) { cams.push(c); break; } }
  const bars = [];
  const nb = Math.floor(R() * 3);
  for (let t = 0; t < 40 && bars.length < nb; t++) { const b = snapBarricade(R() * M.W, R() * M.H); if (b && !bars.some(o => Math.hypot(o.x - b.x, o.y - b.y) < 200)) bars.push(b); }
  return { id: 'bot' + seed, name: patrolName(R), author: 'bot', block: M.LEVEL.id, car: { route }, guards, cams, bars, seed, lv };
}

/* 경비 문 지도(파리): 경비는 문(G1~G3)에서 나와 들를 자리를 돌고 문으로 돌아옴(40초 고리) · 카메라는 후보 K 자리 + 보는 방향 넷 중 · 바리케이드는 B3 만(B1 은 차 탈출선 하나를 막아 ㉢ 에 걸림)
   lv 0 입문(경비 하나 · 느림 · 털 곳 방 안 안 들름) ~ 3 어려움(경비 셋 · 둘이 방 안을 들름 · 빠름 · 카메라 둘이 방 곁) · 불 켜지는 순서 A/B/C 무작위 */
function doorGuard(R, door, lv, inner) {
  const B = M.BOT, near = B.guardSpots.filter(q => Math.hypot(q[0] - door[0], q[1] - door[1]) < [520, 640, 760, 900][lv]);
  for (let tries = 0; tries < 30; tries++) {
    const k = 1 + Math.floor(R() * (lv >= 2 ? 3 : 2)), wp = [];
    for (let i = 0; i < k; i++) wp.push(near[Math.floor(R() * near.length)]);
    if (inner) wp[Math.floor(R() * k)] = inner[Math.floor(R() * inner.length)];
    const speed = [52, 60, 68, 76][lv] + R() * 12, pts = [door, ...wp, door], path = [];
    for (let i = 0; i < pts.length - 1; i++) {
      path.push(...walkPath(pts[i], pts[i + 1], speed));
      if (i >= wp.length) break;
      const last = path.length ? path[path.length - 1] : [door[0], door[1], R() * 6.28], n = Math.floor(([2.4, 1.6, 1.1, 0.7][lv] + R() * [2.5, 2, 1.6, 1.2][lv]) * HZ), sw = 0.8 + R() * 1.2;
      for (let j = 0; j < n; j++) path.push([last[0], last[1], last[2] + sw * Math.sin(j / n * Math.PI * 2)]);
    }
    if (path.length > PERIOD * HZ || path.length < 80) continue;
    const end = path[path.length - 1];
    if (Math.hypot(end[0] - door[0], end[1] - door[1]) > 4) continue;
    while (path.length < PERIOD * HZ) { const l = path[path.length - 1]; path.push([l[0], l[1], l[2] + 0.03]); }
    return { path: path.map(q => [Math.round(q[0]), Math.round(q[1]), Math.round(q[2] * 100) / 100]) };
  }
  return null;
}
export function genPatrolDoors(seed, lv = 1) {
  const R = rng(seed), B = M.BOT, doors = M.GUARD_DOORS.map(d => [d.x, d.y]);
  const ng = [1, 2, 2 + (R() < 0.5 ? 1 : 0), 3][lv], order = [0, 1, 2].sort(() => R() - 0.5), guards = [];
  for (let g = 0; g < ng && g < doors.length; g++) { const gg = doorGuard(R, doors[order[g]], lv, (lv >= 2 && g === 0) || (lv >= 3 && g === 1) ? B.inner : null); if (gg) guards.push(gg); }
  const cams = [], nc = [R() < 0.4 ? 1 : 0, 1, 1 + (R() < 0.5 ? 1 : 0), 2][lv];
  for (let c = 0; c < nc && c < M.CAM_SPOTS.length; c++) {
    const pool = (lv >= 2 && c === 0 ? B.camsHard : B.camsEasy).filter(id => !cams.some(o => o.id === id)), id = pool[Math.floor(R() * pool.length)], k = M.CAM_SPOTS.find(q => q.id === id);
    if (!k) continue; const turn = R() < 0.7 ? 0 : (R() < 0.5 ? 1 : -1) * Math.PI / 2; cams.push({ id, x: k.x, y: k.y, a: Math.round((k.a + turn) * 1e4) / 1e4 });
  }
  const routes = [[0, 4], [0, 4], [1, 4], [0, 3], [1, 3], [2, 4]], route = routes[Math.floor(R() * routes.length)].slice(); if (R() < 0.5) route.reverse();
  const bars = R() < [0.1, 0.3, 0.5, 0.7][lv] ? (M.BAR_SPOTS || []).filter(b => b.id === 'B3').map(b => ({ x: b.x, y: b.y, horiz: b.horiz })) : [];
  return { id: M.LEVEL.id + 'b' + seed, name: patrolName(R), author: 'bot', block: M.LEVEL.id, lightOrder: 'ABC'[Math.floor(R() * 3)], car: { route }, guards, cams: cams.map(({ id, ...c }) => c), bars, seed, lv };
}

/* ── 도둑 봇 ─────────────────────────────── */
/* 계획 따라가기: 검증 봇이 찾은 칸 · 시각 목록을 실제 게임에서 그대로 걸음 */
export function planBot(plan) {
  return (s) => {
    const k = Math.floor(s.t / 0.25 + 1e-6), cur = plan[Math.min(plan.length - 1, k)], nxt = plan[Math.min(plan.length - 1, k + 1)];
    if (!cur) return {};
    if (cur.rob) return { act: true };
    const tx = nxt.x, ty = nxt.y, dx = tx - s.p.x, dy = ty - s.p.y, d = Math.hypot(dx, dy);
    if (d < 2) return {};
    const need = d / Math.max(0.05, (k + 1) * 0.25 - s.t + 0.25);
    const mag = Math.min(0.8, Math.max(0.36, need / 80 * 0.82));
    return { mx: dx / d * mag, my: dy / d * mag };
  };
}
/* 위험도: 경찰 시야 안 · 가까움 */
function danger(s, x, y, look) {
  let v = 0;
  for (const c of s.cops) {
    if (c.poly && inPoly(c.poly, x, y)) v += 400;
    if (c.type !== 'cam') { const d = Math.hypot(c.x - x, c.y - y); if (d < look) v += (look - d) * (c.type === 'guard' ? 2.4 : 1.6); }
  }
  return v;
}
const DIRS = Array.from({ length: 12 }, (_, i) => i / 12 * Math.PI * 2);
function steerTo(s, f, look, careful, R, dz = danger) {
  const p = s.p;
  const here = flowNext(f, p.x, p.y, 0); if (!here) return null;
  const nx = flowNext(f, p.x, p.y, 2); if (!nx) return null;
  const tx = nx.d <= 1 ? f.tx : nx.x, ty = nx.d <= 1 ? f.ty : nx.y;
  const main = Math.atan2(ty - p.y, tx - p.x);
  const dAhead = dz(s, p.x + Math.cos(main) * 24, p.y + Math.sin(main) * 24, look) * careful;
  if (dAhead < 60) return { a: main };
  /* 앞이 위험: 기다릴지, 옆으로 돌지 */
  const dHere = dz(s, p.x, p.y, look) * careful;
  if (dHere < 60 && careful > 0.5) return { wait: true };
  let best = main, bs = 1e18;
  for (const a of DIRS) {
    const qx = p.x + Math.cos(a) * 24, qy = p.y + Math.sin(a) * 24;
    if (M.SOLID_WALK.has(M.tileAtPx(qx, qy))) continue;
    const n = flowNext(f, qx, qy, 0); if (!n) continue;
    const sc = (n.d - here.d) * 30 + dz(s, qx, qy, look) * careful + (R ? R() * 10 : 0);
    if (sc < bs) { bs = sc; best = a; }
  }
  return { a: best };
}
/* 사람처럼: 털 곳 → 탈출선. 시야가 다가오면 기다리거나 돌아감. 실수(R)도 함 */
export function humanBot(seed, opts = {}) {
  const R = rng(seed), greed = opts.greed ?? (0.4 + R() * 0.6), careful = opts.careful ?? (0.3 + R() * 0.8);
  let goal = null, f = null, fT = -9, hes = 0, city = null;
  return (s) => {
    /* 장소 시간표 지도(파리): 낮 규칙을 아는 사람 봇(첫 걸음에 정함 — 블록 1 은 아래 예전 길 그대로) */
    if (city === null) city = M.SCHED ? cityBot(R, greed, careful, opts) : false;
    if (city) return city(s);
    const p = s.p;
    if (p.mode === 'car') return carDrive(s, opts);
    const loot = nearLoot(s);
    if (loot && (!s.seenNow || R() < 0.5)) return { act: true };
    const left = M.LOOT.filter(l => !taken(s, l.id));
    const wantMore = left.length && (p.bag.length === 0 || (s.wanted === 0 && R() < greed + 0.5) || greed > 0.8);
    let tgt;
    if (wantMore) { left.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); tgt = [left[0].x, left[0].y]; }
    else {
      if (s.wanted >= 2 && opts.useCar !== false) { const k = s.cars.filter(c => c.kind === 'key').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (k && Math.hypot(k.x - p.x, k.y - p.y) < 320) { if (nearKeyCar(s) >= 0) return { sec: true }; tgt = [k.x, k.y + 30]; } }
      if (!tgt) { const e = M.ESCAPES.map(e => [e, Math.hypot(e.x + e.w / 2 - p.x, e.y + e.h / 2 - p.y)]).sort((a, b) => a[1] - b[1])[opts.escapePick ?? 0]?.[0] || M.ESCAPES[0]; tgt = [e.x + e.w / 2, e.y + e.h / 2]; }
    }
    if (!goal || goal[0] !== tgt[0] || goal[1] !== tgt[1] || s.t - fT > 3) { goal = tgt; f = walkField(tgt[0], tgt[1]); fT = s.t; }
    if (hes > 0) { hes -= 1 / 60; return {}; }
    if (R() < 0.002) hes = R() * 0.8;
    const st = steerTo(s, f, s.wanted ? 170 : 120, s.wanted ? 1 : careful, R);
    if (!st) return { mx: R() - 0.5, my: R() - 0.5 };
    if (st.wait) return inShade(p.x, p.y) && !p.crouch && R() < 0.02 ? { sec: true } : {};
    const run = s.wanted > 0 || (opts.run ?? R() < 0.25);
    const m = run ? 1 : 0.7;
    return { mx: Math.cos(st.a) * m, my: Math.sin(st.a) * m };
  };
}
/* 낮 규칙을 아는 사람(처음 하는 사람 수준): 낮엔 공개 구역 눈길 띠를 그냥 걸어 지나감(뛰지 · 숙이지 않음) · 닫힌 구역에서만 눈길을 피함 ·
   인파 흐름을 거스르지 않음 · 수배 중 낮엔 가까운 무리에 들어가 흐름 따라 걸음 · 밤엔 시야를 피하고 경비 곁 시끄러운 바닥에선 (조심성 높으면) 숙임 · 의뢰 필수 물건부터 */
function dangerCity(s, x, y, look) {
  const ph = phaseAt(s.t), day = ph === 'day' && !s.wanted;
  let v = 0;
  for (const c of s.cops) {
    if (c.poly && c.poly.length && inPoly(c.poly, x, y) && (!day || M.closedAt(x, y, s.t))) v += 400;
    if (c.type !== 'cam') { const d = Math.hypot(c.x - x, c.y - y), L = day && !M.closedAt(x, y, s.t) ? 40 : look; if (d < L) v += (L - d) * (c.type === 'guard' ? 2.4 : 1.6); }
  }
  return v;
}
function cityBot(R, greed, careful, opts) {
  let goal = null, f = null, fT = -9, hes = 0, waitT = 0, bagN = -1, more = false;
  return (s) => {
    const p = s.p, ph = phaseAt(s.t), day = ph === 'day';
    if (p.mode === 'car') return carDrive(s, opts);
    if (s.rope) return {};
    const seen = s.visBy ? s.visBy.length > 0 : s.seenNow;
    /* 털기: 아무도 안 볼 때(낮엔 털기 자체가 수상) · 조급하면 가끔 그냥 */
    const loot = nearLoot(s);
    if (loot && (!seen || R() < 0.04) && (s.wanted === 0 || M.NEED.includes(loot.id))) return { act: true };
    if (p.bag.length !== bagN) { bagN = p.bag.length; more = R() < greed * 0.7; }
    /* 눈치가 차오르면(눈 표시) 보는 쪽에서 물러남 — 사람처럼(아슬아슬) · 낮엔 걷기(뛰면 더 수상) · 밤엔 숙이지 않고 빠르게 걷기 */
    if (s.wanted === 0 && s.notice > 0.3 && s.seenNow && !nearLoot(s)) {
      const c = s.seenBy.find(Boolean) || s.cops[0];
      if (c) { const away = Math.atan2(p.y - c.y, p.x - c.x); let best = away, bs = 1e18; for (const a of DIRS) { const qx = p.x + Math.cos(a) * 24, qy = p.y + Math.sin(a) * 24; if (M.SOLID_WALK.has(M.tileAtPx(qx, qy))) continue; const sc = -Math.cos(a - away) * 120 + dangerCity(s, qx, qy, 80); if (sc < bs) { bs = sc; best = a; } } if (p.crouch && nearKeyCar(s) < 0) return { sec: true }; return { mx: Math.cos(best) * 0.75, my: Math.sin(best) * 0.75 }; }
    }
    /* 수배 중 밤: 안 보일 때 그늘에 들면 숙여 숨음(시야 밖 회복 ×2) */
    if (s.wanted && !day && !s.seenNow && inShade(p.x, p.y) && !s.cops.some(c => c.type !== 'cam' && Math.hypot(c.x - p.x, c.y - p.y) < 90)) { if (!p.crouch && nearKeyCar(s) < 0) return { sec: true }; return {}; }
    const need = M.NEED.filter(id => !bagHas(p, id)).map(id => M.LOOT[id]), left = M.LOOT.filter(l => !taken(s, l.id));
    const near = a => a.slice().sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))[0];
    let tgt = null, walkOnly = false;
    /* 수배 중 낮(또는 밤 무리): 가까운 무리로 — 안에선 흐름 따라 걷기(뛰면 수상해서 안 숨음) */
    if (s.wanted) {
      const g = crowdsAt(s.t).filter(q => day || q.night).map(q => [q, Math.hypot(q.x - p.x, q.y - p.y)]).filter(q => q[1] < 220).sort((a, b) => a[1] - b[1])[0];
      if (g && !s.cops.some(c => c.type === 'guard' && Math.hypot(c.x - p.x, c.y - p.y) < 50)) { if (g[1] < g[0].r * 0.7) return { mx: g[0].dx * 0.6, my: g[0].dy * 0.6 }; tgt = [g[0].x + g[0].dx * 20, g[0].y + g[0].dy * 20]; }
    }
    if (!tgt && s.wanted === 0 && need.length) tgt = [near(need).x, near(need).y];
    else if (!tgt && s.wanted === 0 && left.length && more) tgt = [near(left).x, near(left).y];
    if (!tgt && s.wanted >= 2 && opts.useCar !== false) { const k = s.cars.filter(c => c.kind === 'key').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (k && Math.hypot(k.x - p.x, k.y - p.y) < 320) { if (nearKeyCar(s) >= 0) return { sec: true }; tgt = [k.x, k.y + 30]; } }
    if (!tgt) { const e = M.ESCAPES.map(e => [e, Math.hypot(e.x + e.w / 2 - p.x, e.y + e.h / 2 - p.y)]).sort((a, b) => a[1] - b[1])[opts.escapePick ?? 0]?.[0] || M.ESCAPES[0]; tgt = [e.x + e.w / 2, e.y + e.h / 2]; }
    if (!goal || goal[0] !== tgt[0] || goal[1] !== tgt[1] || s.t - fT > 3) { goal = tgt; f = walkField(tgt[0], tgt[1]); fT = s.t; }
    if (hes > 0) { hes -= 1 / 60; return {}; }
    if (R() < 0.002) hes = R() * 0.8;
    /* 낮에 숙여 있으면 일어섬(숙여 걷기는 수상) · 밤엔 경비가 시끄러운 바닥 소리 반경 곁이면 숙임 */
    const kc = nearKeyCar(s) >= 0, noisy = M.floorNoise(p.x, p.y, false) * 1.3, gNear = s.cops.some(c => c.type === 'guard' && Math.hypot(c.x - p.x, c.y - p.y) < Math.max(70, noisy));
    if (!kc && s.wanted === 0) { if (p.crouch && (day || !gNear)) return { sec: true }; if (!p.crouch && !day && gNear && careful > 0.7 && noisy > 40) return { sec: true }; }
    const st = steerTo(s, f, s.wanted ? 170 : 120, s.wanted ? 1 : careful, R, dangerCity);
    if (!st) return { mx: R() - 0.5, my: R() - 0.5 };
    if (st.wait) { waitT += 1 / 60; if (waitT < 6) return {}; } else waitT = 0;
    let a = st.wait ? Math.atan2(goal[1] - p.y, goal[0] - p.x) : st.a;
    /* 무리 흐름 거스르지 않기(낮 · 수배 없음): 흐름과 반대로 가려면 옆으로 비켜 나감 */
    if (day && s.wanted === 0) for (const g of crowdsAt(s.t)) if (Math.hypot(g.x - p.x, g.y - p.y) < g.r + 6 && Math.cos(a) * g.dx + Math.sin(a) * g.dy < -0.2) { const u = [-g.dy, g.dx], v = [g.dy, -g.dx], c = [Math.cos(a), Math.sin(a)], w = u[0] * c[0] + u[1] * c[1] >= v[0] * c[0] + v[1] * c[1] ? u : v; a = Math.atan2(w[1] + g.dy * 0.2, w[0] + g.dx * 0.2); break; }
    const run = s.wanted > 0 && !walkOnly && !(day && crowdsAt(s.t).some(g => Math.hypot(g.x - p.x, g.y - p.y) < g.r));
    const m = run ? 1 : 0.7;
    return { mx: Math.cos(a) * m, my: Math.sin(a) * m };
  };
}
/* 차 몰기: 차가 갈 수 있는 칸 흐름장 → 탈출선(차) */
let CARG;
M.onLevel(() => { CARG = new Uint8Array(M.COLS * M.ROWS); for (let r = 0; r < M.ROWS; r++) for (let c = 0; c < M.COLS; c++) CARG[r * M.COLS + c] = M.SOLID_CAR.has(M.GRID[r][c]) ? 0 : 1; });
export function barBlock(bars) {
  const b = new Uint8Array(M.COLS * M.ROWS);
  for (const bar of bars) { const r = barRect(bar); for (let rr = Math.floor(r.y / M.T); rr <= Math.floor((r.y + r.h) / M.T); rr++) for (let cc = Math.floor(r.x / M.T); cc <= Math.floor((r.x + r.w - 1) / M.T); cc++) if (rr >= 0 && cc >= 0 && rr < M.ROWS && cc < M.COLS) b[rr * M.COLS + cc] = 1; }
  return b;
}
export const carField = (tx, ty, bars) => flowField(CARG, M.COLS, M.ROWS, M.T, tx, ty, barBlock(bars));
function carDrive(s, opts) {
  const c = s.cars[s.p.car];
  if (!s._cf || s.t - s._cfT > 2 || s._cfBars !== allBars(s).length) {
    const es = M.ESCAPES.filter(e => e.car);
    let best = null, bd = 1e9;
    for (const e of es) { const f = carField(e.x + e.w / 2, e.y + e.h / 2, allBars(s)); const n = f && flowNext(f, c.x, c.y, 0); if (n && n.d < bd) { bd = n.d; best = { f, e }; } }
    s._cf = best; s._cfT = s.t; s._cfBars = allBars(s).length;
  }
  if (!s._cf) return { sec: true };
  const n = flowNext(s._cf.f, c.x, c.y, 3);
  if (!n) return { sec: true };
  const tx = n.d <= 1 ? s._cf.e.x + s._cf.e.w / 2 : n.x, ty = n.d <= 1 ? s._cf.e.y + s._cf.e.h / 2 : n.y;
  const a = Math.atan2(ty - c.y, tx - c.x), diff = Math.abs(((a - c.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return { mx: Math.cos(a), my: Math.sin(a), boost: s.wanted >= 2 && diff < 0.2 && Math.abs(c.v) > 150 && s.t % 4 < 0.02 };
}
/* 무작위: 스틱 · 탭 · 버튼을 아무렇게나(순간 이동 없음) — 막힘 · 오류 찾기 */
export function randomBot(seed) {
  const R = rng(seed); let mx = 0, my = 0, until = 0, act = false;
  return (s) => {
    const out = {};
    if (s.t > until) { const a = R() * 6.28, m = R() < 0.15 ? 0 : 0.3 + R() * 0.7; mx = Math.cos(a) * m; my = Math.sin(a) * m; until = s.t + 0.2 + R() * 1.5; act = R() < 0.25; }
    if (R() < 0.004) out.sec = true;
    if (R() < 0.003) out.boost = true;
    if (R() < 0.002) out.tap = { x: R() * M.W, y: R() * M.H };
    return { mx, my, act, ...out };
  };
}
/* 수배 3단계 탈출 시험용: 걸어서(escape 고정) 또는 차로 */
export function escapeBot(mode, escId, seed) {
  const R = rng(seed); let f = null;
  const e = M.ESCAPES.find(x => x.id === escId);
  return (s) => {
    const p = s.p;
    if (mode === 'car') {
      if (p.mode === 'car') return carDrive(s, {});
      if (nearKeyCar(s) >= 0) return { sec: true };
      const k = s.cars.filter(c => c.kind === 'key').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[s._carPick || 0];
      if (!f || f.k !== k.id) { f = walkField(k.x - Math.sin(k.a) * 30, k.y + Math.cos(k.a) * 30); f.k = k.id; }
    } else if (!f) f = walkField(e.x + e.w / 2, e.y + e.h / 2);
    const st = steerTo(s, f, 150, 1, R);
    if (!st || st.wait) return { mx: R() - 0.5, my: R() - 0.5 };
    return { mx: Math.cos(st.a), my: Math.sin(st.a) };
  };
}
export { LIMITS };
