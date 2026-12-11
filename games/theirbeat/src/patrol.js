// 순찰 — 사람이 짠 배치(순찰차 경로 · 도보 경비 녹화 · 카메라 · 바리케이드). 40초마다 똑같이 되풀이(결정적).
import { NODES, nodeNeighbors, T, tileAtPx, SOLID_WALK, LANES, ROADS, onLevel, BAR_SPOTS, CAM_SPOTS, LIMITS_LV } from './map.js?v=777828d376';

export const PERIOD = 40;
export const HZ = 10;
export const LIMITS = { car: 1, guards: 2, cams: 1, bars: 2 };
/* 지금 지도의 한도(지도에 limits 가 있으면 그것 · 파리는 경비 3 · 카메라 2) */
export const limits = () => LIMITS_LV || LIMITS;

/* 교차로 목록 사이를 도로 마디 그래프 최단 길로 이음 */
export function nodePath(a, b) {
  if (a === b) return [a];
  const prev = new Map([[a, -1]]), q = [a];
  while (q.length) { const n = q.shift(); if (n === b) break; for (const m of nodeNeighbors(n)) if (!prev.has(m)) { prev.set(m, n); q.push(m); } }
  const out = []; for (let n = b; n !== -1; n = prev.get(n)) out.unshift(n);
  return out;
}
export function expandRoute(route) {
  if (!route || route.length < 2) return null;
  const full = [route[0]];
  for (let i = 0; i < route.length; i++) { const p = nodePath(route[i], route[(i + 1) % route.length]); full.push(...p.slice(1)); }
  full.pop();
  return full;
}

/* 순찰차 길: 오른쪽 차선(중앙에서 32px) · 모서리를 부드럽게 · 길이로 매개 */
let cache = new WeakMap();
onLevel(() => { cache = new WeakMap(); }); /* 교차로 자리가 바뀌므로 */
export function carPath(car) {
  if (cache.has(car)) return cache.get(car);
  const nodes = expandRoute(car.route);
  if (!nodes) return null;
  const P = nodes.map(i => NODES[i]), n = P.length, pts = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n];
    const n1 = norm(b.x - a.x, b.y - a.y), n2 = norm(c.x - b.x, c.y - b.y);
    const mx = -n1[1] - n2[1], my = n1[0] + n2[0], l2 = mx * mx + my * my;
    if (l2 < 0.25) pts.push([b.x, b.y]); else pts.push([b.x + mx * 64 / l2, b.y + my * 64 / l2]);
  }
  /* 4px 간격으로 촘촘히 → 이동 평균으로 모서리 둥글게 */
  const dense = [];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / 4)); for (let j = 0; j < k; j++) dense.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
  const m = dense.length, W = 9, sm = [];
  for (let i = 0; i < m; i++) { let sx = 0, sy = 0; for (let j = -W; j <= W; j++) { const q = dense[(i + j + m) % m]; sx += q[0]; sy += q[1]; } sm.push([sx / (2 * W + 1), sy / (2 * W + 1)]); }
  const cum = [0];
  for (let i = 1; i <= m; i++) { const a = sm[i - 1], b = sm[i % m]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = cum[m];
  /* 40초에 몇 바퀴: 빠르기 80~170 사이 */
  let laps = 1; while (len * laps / PERIOD < 80) laps++;
  const speed = len * laps / PERIOD;
  const res = { pts: sm, cum, len, laps, speed, nodes };
  cache.set(car, res);
  return res;
}
function norm(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
export function carAt(car, t) {
  const cp = carPath(car); if (!cp) return null;
  const s = ((t % PERIOD + PERIOD) % PERIOD) * cp.speed % cp.len;
  let lo = 0, hi = cp.pts.length;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cp.cum[mid] <= s) lo = mid; else hi = mid; }
  const a = cp.pts[lo], b = cp.pts[(lo + 1) % cp.pts.length], f = (s - cp.cum[lo]) / Math.max(0.001, cp.cum[lo + 1] - cp.cum[lo]);
  const c = cp.pts[(lo + 3) % cp.pts.length], z = cp.pts[(lo - 3 + cp.pts.length) % cp.pts.length];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: Math.atan2(c[1] - z[1], c[0] - z[0]) };
}
/* 도보 경비: 10Hz 녹화 [x, y, 각도] */
export function guardAt(g, t) {
  const p = g.path, n = p.length; if (!n) return null;
  const u = ((t % PERIOD + PERIOD) % PERIOD) * HZ, i = Math.floor(u) % n, j = (i + 1) % n, f = u - Math.floor(u);
  let da = p[j][2] - p[i][2]; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  return { x: p[i][0] + (p[j][0] - p[i][0]) * f, y: p[i][1] + (p[j][1] - p[i][1]) * f, a: p[i][2] + da * f };
}
export const CAM_SWEEP = 0.62, CAM_PERIOD = 8;
export const camAngle = (c, t) => c.a + Math.sin(t / CAM_PERIOD * Math.PI * 2) * CAM_SWEEP;

/* 바리케이드 사각형 (차만 막음) */
export function barRect(b) { return b.horiz ? { x: b.x - 64, y: b.y - 7, w: 128, h: 14 } : { x: b.x - 7, y: b.y - 64, w: 14, h: 128 }; }
/* 도로 위 한 점에서 바리케이드 자리 잡기 — 직선 구간만(교차로 X) */
export function snapBarricade(x, y) {
  /* 후보 자리가 정해진 지도(파리 B1 · B3): 가장 가까운 후보(96px 안) */
  if (BAR_SPOTS) { let b = null, bd = 96; for (const q of BAR_SPOTS) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } return b && { x: b.x, y: b.y, horiz: b.horiz }; }
  const lanes = LANES, rows = ROADS;
  for (const cx of lanes) if (Math.abs(x - cx) < 64) { if (rows.some(ry => Math.abs(y - ry) < 100)) return null; if (tileAtPx(cx, y) !== '=') return null; return { x: cx, y: Math.round(y / 16) * 16, horiz: true }; }
  for (const ry of rows) if (Math.abs(y - ry) < 64) { if (lanes.some(cx => Math.abs(x - cx) < 100)) return null; if (tileAtPx(x, ry) !== '=') return null; return { x: Math.round(x / 16) * 16, y: ry, horiz: false }; }
  return null;
}
/* 카메라: 벽에 붙은 걷는 칸에서 벽 반대쪽을 봄 */
export function snapCamera(x, y) {
  /* 후보 자리가 정해진 지도(파리 K1~K5): 가장 가까운 후보(80px 안) · 기본 방향 */
  if (CAM_SPOTS) { let b = null, bd = 80; for (const q of CAM_SPOTS) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } return b && { x: b.x, y: b.y, a: b.a }; }
  const c = Math.floor(x / T), r = Math.floor(y / T);
  if (SOLID_WALK.has(tileAtPx(x, y))) return null;
  const dirs = [[0, -1, Math.PI / 2], [0, 1, -Math.PI / 2], [-1, 0, 0], [1, 0, Math.PI]];
  for (const [dc, dr, a] of dirs) {
    const tt = tileAtPx((c + dc) * T + 16, (r + dr) * T + 16);
    if (tt === '#' || tt === 'w') return { x: c * T + 16 + dc * 12, y: r * T + 16 + dr * 12, a };
  }
  return null;
}
