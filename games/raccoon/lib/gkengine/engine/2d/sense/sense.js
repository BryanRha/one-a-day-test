// engine/2d/sense — 게임 판정 층 (2026-12-08) · 게임 무관 공용
// 잠행 · 디펜스 · 액션 게임이 같이 쓰는 '보이나 · 들리나 · 부딪히나 · 어디로 가나'. 화면과 판정이 같은 기하를 쓰게(그림 = 판정):
//   시야 원뿔 = visionPolygon(가림막에서 끊긴 정확한 다각형) ↔ canSee(같은 선분-사각형 판정) — 다각형 안이면 보임
//   소리 = noiseRadius(걸음 · 바닥 재질 · 짐) → 바닥 위 고리(ground.js 가 같은 반지름으로 그림)
//   빛 = lightAt(R, 점) — 맵 렌더러와 같은 감쇠 · 스포트 · 점광원 그림자 판정(R.lightVis) → '그림자에 숨음'
//   충돌 = moveCircle(원 미끄러짐) · 길 = navFromRects → map_nav A*(맵 엔진과 같은 격자)
// 좌표: 판정은 게임 2D 평면(x, y) — 위에서 본 게임은 맵의 (x, z) 와 짝(게임이 바꿈 함수를 줌). 사각형 = { x, y, w, h }
import { createNav } from '../map/map_nav.js';
import { rleEncode } from '../map/map_format.js';

const TAU = Math.PI * 2;
export const angleDiff = (a, b) => { let d = (b - a + Math.PI) % TAU; if (d < 0) d += TAU; return d - Math.PI; };

/** 광선(x, y) + t(dx, dy) 이 사각형에 처음 닿는 t(안 닿으면 −1) — slab */
export function rayRect(x, y, dx, dy, r) {
  let t0 = 0, t1 = Infinity;
  if (Math.abs(dx) < 1e-12) { if (x < r.x || x > r.x + r.w) return -1; } else { let a = (r.x - x) / dx, b = (r.x + r.w - x) / dx; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
  if (Math.abs(dy) < 1e-12) { if (y < r.y || y > r.y + r.h) return -1; } else { let a = (r.y - y) / dy, b = (r.y + r.h - y) / dy; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
  return t0 <= t1 ? t0 : -1;
}
/** 선분이 사각형에 닿나(판정 쪽 — 게임 규칙의 가림과 같은 식) */
export function segHitsRect(x0, y0, x1, y1, r) {
  const dx = x1 - x0, dy = y1 - y0; let a0 = 0, a1 = 1;
  if (Math.abs(dx) < 1e-8) { if (x0 < r.x || x0 > r.x + r.w) return false; } else { let t1 = (r.x - x0) / dx, t2 = (r.x + r.w - x0) / dx; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > a0) a0 = t1; if (t2 < a1) a1 = t2; if (a0 > a1) return false; }
  if (Math.abs(dy) < 1e-8) { if (y0 < r.y || y0 > r.y + r.h) return false; } else { let t1 = (r.y - y0) / dy, t2 = (r.y + r.h - y0) / dy; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > a0) a0 = t1; if (t2 < a1) a1 = t2; if (a0 > a1) return false; }
  return true;
}
export function clearLine(x0, y0, x1, y1, occ) { for (let i = 0; i < occ.length; i++) if (segHitsRect(x0, y0, x1, y1, occ[i])) return false; return true; }

/** 부채꼴 안 + 가림 없음 → 거리(안 보이면 −1). fov = 전체 각(라디안) · 너구리 규칙(geom.seeDist)과 같은 식 */
export function canSee(cx, cy, ang, fov, range, tx, ty, occ) {
  const dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy);
  if (d > range) return -1;
  if (d > 1e-3 && Math.abs(angleDiff(ang, Math.atan2(dy, dx))) > fov / 2) return -1;
  if (!clearLine(cx, cy, tx, ty, occ)) return -1;
  return d;
}

/**
 * 시야 다각형 — 가림막 사각형 모서리마다 광선을 쏘아(±아주 작은 각) 정확히 끊고, 사거리 원호는 step 간격으로.
 * 같은 사각형 · 같은 선분 판정이라 '다각형 안 = canSee 참'(원호 현 오차 · 경계 1e-3 안쪽 제외).
 * @returns Float64Array [ox, oy, x1, y1, …] 첫 점 = 눈(부채꼴) · fov ≥ 2π 면 눈 없이 둘레만
 */
export function visionPolygon(x, y, ang, fov, range, occ, { bounds = null, arcStep = Math.PI / 90 } = {}) {
  const full = fov >= TAU - 1e-6, a0 = full ? -Math.PI : ang - fov / 2, span = full ? TAU : fov;
  const angs = [];
  const add = (a) => { const r = angleDiff(a0, a); const k = r < 0 ? r + TAU : r; if (k >= -1e-9 && k <= span + 1e-9) angs.push(Math.min(span, Math.max(0, k))); };
  const n = Math.max(2, Math.ceil(span / arcStep)); for (let i = 0; i <= n; i++) angs.push(span * i / n);
  const corners = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
  const rects = bounds ? [...occ] : occ;
  for (const r of occ) { const cx = Math.max(r.x, Math.min(x, r.x + r.w)), cy = Math.max(r.y, Math.min(y, r.y + r.h)); if (Math.hypot(cx - x, cy - y) > range) continue;
    for (const [px, py] of corners(r)) { const a = Math.atan2(py - y, px - x); add(a - 1e-5); add(a); add(a + 1e-5); } }
  if (bounds) for (const [px, py] of corners(bounds)) { const a = Math.atan2(py - y, px - x); add(a - 1e-5); add(a); add(a + 1e-5); }
  /* 사거리 원이 가림막 · 벽 변을 가르는 곳도 꺾이는 점(모서리가 아닌데 '변 ↔ 원호'가 바뀜) */
  const cut = (r) => { for (const [X, lo, hi, vert] of [[r.x, r.y, r.y + r.h, 1], [r.x + r.w, r.y, r.y + r.h, 1], [r.y, r.x, r.x + r.w, 0], [r.y + r.h, r.x, r.x + r.w, 0]]) {
    const d = vert ? X - x : X - y; if (Math.abs(d) > range) continue; const h = Math.sqrt(range * range - d * d);
    for (const q of [-h, h]) { const c = (vert ? y : x) + q; if (c < lo || c > hi) continue; const a = vert ? Math.atan2(c - y, X - x) : Math.atan2(X - y, c - x); add(a - 1e-5); add(a); add(a + 1e-5); } } };
  for (const r of occ) cut(r); if (bounds) cut(bounds);
  angs.sort((p, q) => p - q);
  const out = []; if (!full) out.push(x, y); let prev = -1;
  for (const k of angs) { if (k - prev < 1e-7) continue; prev = k; const a = a0 + k, dx = Math.cos(a), dy = Math.sin(a); let t = range;
    for (let i = 0; i < rects.length; i++) { const h = rayRect(x, y, dx, dy, rects[i]); if (h >= 0 && h < t) t = h; }
    if (bounds) { const bx = dx > 0 ? (bounds.x + bounds.w - x) / dx : dx < 0 ? (bounds.x - x) / dx : Infinity, by = dy > 0 ? (bounds.y + bounds.h - y) / dy : dy < 0 ? (bounds.y - y) / dy : Infinity; t = Math.min(t, bx, by); }
    out.push(x + dx * t, y + dy * t); }
  return Float64Array.from(out);
}
/** 점이 다각형 안인가(짝홀 규칙) */
export function pointInPolygon(poly, px, py) {
  let inside = false; const n = poly.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) { const xi = poly[i * 2], yi = poly[i * 2 + 1], xj = poly[j * 2], yj = poly[j * 2 + 1];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside; }
  return inside;
}
/** 점에서 다각형 둘레까지 거리(그림=판정 검사에서 '경계 위' 점을 빼는 데 씀) */
export function polygonEdgeDist(poly, px, py) {
  let best = Infinity; const n = poly.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) { const ax = poly[j * 2], ay = poly[j * 2 + 1], bx = poly[i * 2], by = poly[i * 2 + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; const d = Math.hypot(px - ax - dx * t, py - ay - dy * t); if (d < best) best = d; }
  return best;
}

/** 소리 반지름 = 걸음 기본값 × 바닥 재질 배수 + 짐 × 개당 (게임 수치는 게임이 줌) */
export function noiseRadius(base, surfaceMul = 1, load = 0, perLoad = 0) { return base > 0 ? base * surfaceMul + load * perLoad : 0; }
/** 소리가 듣는 이에게 닿나(듣는 이 귀 배수 · 거리) */
export const hears = (sx, sy, radius, lx, ly, ear = 1) => radius > 0 && Math.hypot(lx - sx, ly - sy) < radius * ear;

/**
 * 빛 밝기(0~) — 맵 렌더러와 같은 점광원 감쇠 × 스포트 × 점광원 그림자(R.lightVis). 해 · 주변광은 more.base 로 더함.
 * p = 맵 좌표 [x, y, z]. 반환 { lum, best }: 사람 눈 밝기 근사(선형 색 × 세기 · 0.3/0.6/0.1) · 가장 센 빛
 */
export function lightAt(R, map, p, more = {}) {
  const g = (v) => Math.pow(Math.max(v, 0), 2.2); let lum = more.base || 0, best = null, bl = 0;
  const list = (R && R.pointLightList ? R.pointLightList(map) : (map.lights || []).filter((l) => !l.off));
  for (const l of list) { const r = l.range || 5, dx = l.pos[0] - p[0], dy = l.pos[1] - p[1], dz = l.pos[2] - p[2], d2 = dx * dx + dy * dy + dz * dz, f = d2 / (r * r); if (f >= 1) continue;
    const s = 1 - f * f; const at = s * s / Math.max(d2, more.minD2 ?? 0.25); const vis = R && R.lightVis ? R.lightVis(l, p, more.extra) : 1; if (vis <= 0) continue;
    const c = l.color || [1, 1, 1]; const v = (l.intensity ?? 1) * (l._f ?? 1) * at * vis * (0.3 * g(c[0]) + 0.6 * g(c[1]) + 0.1 * g(c[2]));
    lum += v; if (v > bl) { bl = v; best = l; } }
  return { lum, best };
}

/** 원(반지름 rad)을 사각형들에서 밀어냄(축 분리 · 벽 따라 미끄러짐) — p = { x, y } 를 고침 · 막혔으면 true */
export function moveCircle(p, vx, vy, dt, radius, solids, W, H) {
  let hit = false; const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ox = p.x, oy = p.y; p.x = cl(p.x + vx * dt, radius, W - radius); if (p.x !== ox + vx * dt) hit = true;
  for (const r of solids) { if (p.y + radius <= r.y || p.y - radius >= r.y + r.h) continue; const nx = cl(p.x, r.x, r.x + r.w), ny = cl(p.y, r.y, r.y + r.h), dx = p.x - nx, dy = p.y - ny;
    if (dx * dx + dy * dy < radius * radius) { if (ox <= r.x) p.x = r.x - Math.sqrt(Math.max(0, radius * radius - dy * dy)) - 0.01; else if (ox >= r.x + r.w) p.x = r.x + r.w + Math.sqrt(Math.max(0, radius * radius - dy * dy)) + 0.01; else p.x = ox; hit = true; } }
  const py0 = p.y; p.y = cl(p.y + vy * dt, radius, H - radius); if (p.y !== py0 + vy * dt) hit = true;
  for (const r of solids) { if (p.x + radius <= r.x || p.x - radius >= r.x + r.w) continue; const nx = cl(p.x, r.x, r.x + r.w), ny = cl(p.y, r.y, r.y + r.h), dx = p.x - nx, dy = p.y - ny;
    if (dx * dx + dy * dy < radius * radius) { if (py0 <= r.y) p.y = r.y - Math.sqrt(Math.max(0, radius * radius - dx * dx)) - 0.01; else if (py0 >= r.y + r.h) p.y = r.y + r.h + Math.sqrt(Math.max(0, radius * radius - dx * dx)) + 0.01; else p.y = py0; hit = true; } }
  return hit;
}

/**
 * 사각형 막힘 → 맵 통행 격자(map.collision) + map_nav A*. 판정 평면 (x, y) = 격자 (x, z)
 * @param o.size [W, H] · o.cell 칸 크기 · o.solids 사각형 · o.pad 몸 반지름만큼 넓힘
 * @returns nav(createNav) — nav.findPath(x0, y0, x1, y1) → [[x, y]…]
 */
export function navFromRects({ size, cell = 1, solids = [], pad = 0 }) {
  const w = Math.ceil(size[0] / cell), h = Math.ceil(size[1] / cell); const a = new Uint8Array(w * h).fill(1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const cx = (i + 0.5) * cell, cy = (j + 0.5) * cell;
    if (cx < pad || cy < pad || cx > size[0] - pad || cy > size[1] - pad) { a[j * w + i] = 0; continue; }
    for (const r of solids) if (cx > r.x - pad && cx < r.x + r.w + pad && cy > r.y - pad && cy < r.y + r.h + pad) { a[j * w + i] = 0; break; } }
  const fake = { collision: { plane: 'xz', x0: 0, z0: 0, cell, w, h, rle: rleEncode(a), value: '1=걷기 · 0=막힘' } };
  return createNav(fake);
}

/** 맵 렌더러의 빛 막는 상자(R.casterBoxes) → 판정 사각형(높이 minH 이상만) · toGame(x, z) → [gx, gy] */
export function occludersFromMap(R, { minH = 0.3, toGame = (x, z) => [x, z] } = {}) {
  const out = []; for (const b of (R.casterBoxes ? R.casterBoxes() : [])) { if (b[4] - b[1] < minH) continue; const [ax, ay] = toGame(b[0], b[2]), [bx, by] = toGame(b[3], b[5]);
    out.push({ x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) }); }
  return out;
}
