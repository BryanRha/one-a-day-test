/* 판정 수학 — 각도 · 부채꼴 · 가림(선분 vs 사각형) · 사각형 안 · 원-사각형 이동
   매 프레임 부르는 함수는 객체를 새로 만들지 않는다(스칼라로 계산) */

export const TAU = Math.PI * 2;
export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

/** a → b 각도 차(−π ~ π) */
export function angleDiff(a, b) {
  let d = (b - a + Math.PI) % TAU;
  if (d < 0) d += TAU;
  return d - Math.PI;
}
/** a 에서 b 쪽으로 최대 step 만큼 돌림 */
export function turnToward(a, b, step) {
  const d = angleDiff(a, b);
  return Math.abs(d) <= step ? b : a + Math.sign(d) * step;
}

export function inRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}
export function inAnyRect(x, y, rs, pad = 0) {
  for (let i = 0; i < rs.length; i++) if (inRect(x, y, rs[i], pad)) return i;
  return -1;
}

/** 선분(x0,y0)-(x1,y1) 이 사각형과 닿나 (slab) */
export function segHitsRect(x0, y0, x1, y1, r) {
  const dx = x1 - x0, dy = y1 - y0;
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-8) { if (x0 < r.x || x0 > r.x + r.w) return false; }
  else {
    let t1 = (r.x - x0) / dx, t2 = (r.x + r.w - x0) / dx;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  if (Math.abs(dy) < 1e-8) { if (y0 < r.y || y0 > r.y + r.h) return false; }
  else {
    let t1 = (r.y - y0) / dy, t2 = (r.y + r.h - y0) / dy;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  return true;
}
/** 둘 사이에 가림막이 없나 */
export function clearLine(x0, y0, x1, y1, occ) {
  for (let i = 0; i < occ.length; i++) if (segHitsRect(x0, y0, x1, y1, occ[i])) return false;
  return true;
}

/** 부채꼴(위치 · 각도 · 시야각 · 사거리) 안 + 가림 없음 → 거리(안 보이면 −1) */
export function seeDist(cx, cy, ang, fov, range, tx, ty, occ) {
  const dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy);
  if (d > range) return -1;
  if (d > 1e-3 && Math.abs(angleDiff(ang, Math.atan2(dy, dx))) > fov / 2) return -1;
  if (!clearLine(cx, cy, tx, ty, occ)) return -1;
  return d;
}

/** 원(반지름 rad)을 사각형들에서 밀어냄(축 분리) — p = {x, y} 를 고침 · 막혔으면 true */
export function moveCircle(p, vx, vy, dt, radius, solids, W, H) {
  let hit = false;
  const ox = p.x, oy = p.y;
  p.x = clamp(p.x + vx * dt, radius, W - radius);
  if (p.x !== ox + vx * dt) hit = true;
  for (let i = 0; i < solids.length; i++) {
    const r = solids[i];
    if (p.y + radius <= r.y || p.y - radius >= r.y + r.h) continue;
    const nx = clamp(p.x, r.x, r.x + r.w), ny = clamp(p.y, r.y, r.y + r.h);
    const dx = p.x - nx, dy = p.y - ny;
    if (dx * dx + dy * dy < radius * radius) {
      /* x 축으로만 밀어냄(이전 x 쪽으로) */
      if (ox <= r.x) p.x = r.x - Math.sqrt(Math.max(0, radius * radius - dy * dy)) - 0.01;
      else if (ox >= r.x + r.w) p.x = r.x + r.w + Math.sqrt(Math.max(0, radius * radius - dy * dy)) + 0.01;
      else p.x = ox;
      hit = true;
    }
  }
  const py0 = p.y;
  p.y = clamp(p.y + vy * dt, radius, H - radius);
  if (p.y !== py0 + vy * dt) hit = true;
  for (let i = 0; i < solids.length; i++) {
    const r = solids[i];
    if (p.x + radius <= r.x || p.x - radius >= r.x + r.w) continue;
    const nx = clamp(p.x, r.x, r.x + r.w), ny = clamp(p.y, r.y, r.y + r.h);
    const dx = p.x - nx, dy = p.y - ny;
    if (dx * dx + dy * dy < radius * radius) {
      if (py0 <= r.y) p.y = r.y - Math.sqrt(Math.max(0, radius * radius - dx * dx)) - 0.01;
      else if (py0 >= r.y + r.h) p.y = r.y + r.h + Math.sqrt(Math.max(0, radius * radius - dx * dx)) + 0.01;
      else p.y = py0;
      hit = true;
    }
  }
  return hit;
}

/** 원이 어떤 사각형과 겹치나 */
export function circleHitsRects(x, y, radius, rs) {
  for (let i = 0; i < rs.length; i++) {
    const r = rs[i], nx = clamp(x, r.x, r.x + r.w), ny = clamp(y, r.y, r.y + r.h);
    if ((x - nx) ** 2 + (y - ny) ** 2 < radius * radius) return true;
  }
  return false;
}

/** 씨앗 난수 (판마다 같은 씨앗 → 같은 방) */
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296);
  f.pick = (a) => a[Math.floor(f() * a.length)];
  f.range = (a, b) => a + (b - a) * f();
  f.int = (n) => Math.floor(f() * n);
  f.shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  return f;
}
