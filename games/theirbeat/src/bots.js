// 봇 — 순찰 생성기(시작 순찰) · 도둑 봇(계획 따라가기 · 사람처럼 · 무작위 · 수배 탈출)
// 도둑 봇은 화면에 보이는 것(경찰 위치 · 시야 · 털 곳 · 탈출선)만 쓴다.
import * as M from './map.js?v=0.99.139';
import { walkField, flowNext, flowField, nearLoot, nearKeyCar, allBars, inShade } from './sim.js?v=0.99.139';
import { PERIOD, HZ, LIMITS, snapBarricade, snapCamera, barRect } from './patrol.js?v=0.99.139';
import { inPoly } from './vision.js?v=0.99.139';

export function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

/* ── 순찰 생성(봇) ─────────────────────────────── */
const RECTS = []; for (let c0 = 0; c0 < 3; c0++) for (let c1 = c0 + 1; c1 < 3; c1++) for (let r0 = 0; r0 < 3; r0++) for (let r1 = r0 + 1; r1 < 3; r1++) RECTS.push([r0 * 3 + c0, r0 * 3 + c1, r1 * 3 + c1, r1 * 3 + c0]);
const GUARD_SPOTS = [
  [272, 400], [272, 620], [300, 720], [420, 720], [380, 560], [440, 520], [560, 720], [272, 760],
  [480, 1040], [420, 1150], [272, 1100], [272, 1340], [300, 1040], [560, 1160], [200, 500], [560, 400],
  [900, 560], [740, 560], [1000, 1100], [976, 1300], [780, 1010], [976, 1000], [720, 1440], [440, 1440]];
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
/* 털 곳 안쪽 자리(단계 2~3 경비가 들름) — 보석상 바닥 · 사무실 바닥 */
const INNER = { store: [[352, 600], [460, 520], [400, 640], [340, 488]], office: [[400, 1110], [440, 1230], [380, 1236], [500, 1180]] };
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
  const R = rng(seed);
  let route = RECTS[Math.floor(R() * RECTS.length)].slice(); if (R() < 0.5) route.reverse();
  const guards = [];
  const g1 = genGuard(R, [400, 600], lv, lv >= 2 ? INNER.store : null); if (g1) guards.push(g1);
  if (R() < [0, 0.6, 0.9, 1][lv]) { const off = lv >= 3 || R() < 0.5; const g2 = genGuard(R, off ? [440, 1150] : [700, 900], lv, lv >= 3 && off ? INNER.office : null); if (g2) guards.push(g2); }
  const cams = [];
  if (R() < [0.3, 0.8, 0.95, 1][lv]) for (let t = 0; t < 40; t++) { const near = lv >= 2 ? (R() < 0.5 ? [320, 470, 180, 230] : [340, 1060, 200, 220]) : [250, 380, 400, 900]; const c = snapCamera(near[0] + R() * near[2], near[1] + R() * near[3]); if (c) { cams.push(c); break; } }
  const bars = [];
  const nb = Math.floor(R() * 3);
  for (let t = 0; t < 40 && bars.length < nb; t++) { const b = snapBarricade(R() * M.W, R() * M.H); if (b && !bars.some(o => Math.hypot(o.x - b.x, o.y - b.y) < 200)) bars.push(b); }
  return { id: 'bot' + seed, name: patrolName(R), author: 'bot', car: { route }, guards, cams, bars, seed, lv };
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
function steerTo(s, f, look, careful, R) {
  const p = s.p;
  const here = flowNext(f, p.x, p.y, 0); if (!here) return null;
  const nx = flowNext(f, p.x, p.y, 2); if (!nx) return null;
  const tx = nx.d <= 1 ? f.tx : nx.x, ty = nx.d <= 1 ? f.ty : nx.y;
  const main = Math.atan2(ty - p.y, tx - p.x);
  const dAhead = danger(s, p.x + Math.cos(main) * 24, p.y + Math.sin(main) * 24, look) * careful;
  if (dAhead < 60) return { a: main };
  /* 앞이 위험: 기다릴지, 옆으로 돌지 */
  const dHere = danger(s, p.x, p.y, look) * careful;
  if (dHere < 60 && careful > 0.5) return { wait: true };
  let best = main, bs = 1e18;
  for (const a of DIRS) {
    const qx = p.x + Math.cos(a) * 24, qy = p.y + Math.sin(a) * 24;
    if (M.SOLID_WALK.has(M.tileAtPx(qx, qy))) continue;
    const n = flowNext(f, qx, qy, 0); if (!n) continue;
    const sc = (n.d - here.d) * 30 + danger(s, qx, qy, look) * careful + (R ? R() * 10 : 0);
    if (sc < bs) { bs = sc; best = a; }
  }
  return { a: best };
}
/* 사람처럼: 털 곳 → 탈출선. 시야가 다가오면 기다리거나 돌아감. 실수(R)도 함 */
export function humanBot(seed, opts = {}) {
  const R = rng(seed), greed = opts.greed ?? (0.4 + R() * 0.6), careful = opts.careful ?? (0.3 + R() * 0.8);
  let goal = null, f = null, fT = -9, hes = 0;
  return (s) => {
    const p = s.p;
    if (p.mode === 'car') return carDrive(s, opts);
    const loot = nearLoot(s);
    if (loot && (!s.seenNow || R() < 0.5)) return { act: true };
    const left = M.LOOT.filter(l => !p.bag.includes(l.id));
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
/* 차 몰기: 차가 갈 수 있는 칸 흐름장 → 탈출선(차) */
const CARG = new Uint8Array(M.COLS * M.ROWS);
for (let r = 0; r < M.ROWS; r++) for (let c = 0; c < M.COLS; c++) CARG[r * M.COLS + c] = M.SOLID_CAR.has(M.GRID[r][c]) ? 0 : 1;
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
