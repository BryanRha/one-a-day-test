// 시야 — 벽에 잘린 부채꼴 다각형. 화면에 그리는 다각형과 판정 다각형은 이 함수 하나에서 나온다(그림 = 판정).
import { T, COLS, ROWS, GRID, BLOCK_VIEW, onLevel } from './map.js?v=777828d376';

/* 시야 막는 칸 — 지도가 바뀌면 다시 */
let VB;
onLevel(() => { VB = new Uint8Array(COLS * ROWS); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) VB[r * COLS + c] = BLOCK_VIEW.has(GRID[r][c]) ? 1 : 0; });
const blocked = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS) ? false : VB[r * COLS + c] === 1;

/* 칸 단위 광선 — 벽까지 거리 (max 까지) */
export function ray(x, y, a, max) {
  const dx = Math.cos(a), dy = Math.sin(a);
  let c = Math.floor(x / T), r = Math.floor(y / T);
  if (blocked(c, r)) return 0;
  const sc = dx > 0 ? 1 : -1, sr = dy > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(T / dx) : 1e9, tdy = dy !== 0 ? Math.abs(T / dy) : 1e9;
  let tmx = dx !== 0 ? ((dx > 0 ? (c + 1) * T - x : x - c * T) / Math.abs(dx)) : 1e9;
  let tmy = dy !== 0 ? ((dy > 0 ? (r + 1) * T - y : y - r * T) / Math.abs(dy)) : 1e9;
  for (let i = 0; i < 64; i++) {
    let d;
    if (tmx < tmy) { d = tmx; tmx += tdx; c += sc; } else { d = tmy; tmy += tdy; r += sr; }
    if (d >= max) return max;
    if (blocked(c, r)) return d;
  }
  return max;
}
export function los(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  return ray(x0, y0, Math.atan2(y1 - y0, x1 - x0), d) >= d - 0.5;
}
/* 부채꼴: [x0,y0, x1,y1, ...] 꼭짓점이 처음 */
export function cone(x, y, a, fov, range, n) {
  const p = [x, y];
  for (let i = 0; i <= n; i++) {
    const aa = a - fov / 2 + fov * i / n, d = ray(x, y, aa, range);
    p.push(x + Math.cos(aa) * d, y + Math.sin(aa) * d);
  }
  return p;
}
export function inPoly(p, x, y) {
  let ins = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export function polyBox(p) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  return [x0, y0, x1, y1];
}
/* 시야 종류별 크기 */
export const VIEW = {
  guard: { fov: 1.22, range: 150, n: 22 },
  car: { fov: 0.86, range: 210, n: 18 },
  cam: { fov: 0.9, range: 165, n: 18 },
};
/* 낮 시야(장소 시간표가 있는 지도의 낮 · 해 질 녘): 경비 · 순찰차 100° · 240px · 카메라는 밤 값 ×1.3 */
export const VIEW_DAY = {
  guard: { fov: 1.745, range: 240, n: 26 },
  car: { fov: 1.745, range: 240, n: 26 },
  cam: { fov: VIEW.cam.fov, range: VIEW.cam.range * 1.3, n: 20 },
};
