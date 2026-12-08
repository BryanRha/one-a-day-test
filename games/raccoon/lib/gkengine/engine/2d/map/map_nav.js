// engine/2d/map — 통행 격자 · 길찾기 (A* 8방향 · 모서리 끼임 금지 · 시야 직선 다듬기)
// 격자: map.collision = { plane:'xz'|'xy', x0, z0, cell, w, h, rle:[값,개수…], heightRle? } — 1 = 걷기, 0 = 막힘, 2 이상 = 게임이 정하는 칸(물 · 사다리 등)
// 원작 맵은 Detour 내비 메시를 칸으로 칠한 것(_scripts/dkb_map/nav_decode.py), 우리 맵은 편집기로 칠한 것 — 같은 코드로 길을 찾는다.
import { rleDecode, rleEncode } from './map_format.js';

export function createNav(map, { walkable = (v) => v === 1 } = {}) {
  const c = map.collision; if (!c) return null;
  const W = c.w, H = c.h, n = W * H;
  const cells = rleDecode(c.rle, n);
  let heights = null;
  if (c.heightRle) { heights = new Float32Array(n); let p = 0; const r = c.heightRle; for (let i = 0; i < r.length; i += 2) { heights.fill(r[i] === -32768 ? NaN : r[i] * (c.heightScale || 0.1), p, Math.min(n, p + r[i + 1])); p += r[i + 1]; } }
  const nav = { c, W, H, cells, heights };
  nav.cellOf = (x, a) => [Math.floor((x - c.x0) / c.cell), Math.floor((a - c.z0) / c.cell)];   // a = z(바닥) 또는 y(옆 보기)
  nav.center = (i, j) => [c.x0 + (i + 0.5) * c.cell, c.z0 + (j + 0.5) * c.cell];
  nav.get = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : cells[j * W + i]);
  nav.set = (i, j, v) => { if (i < 0 || j < 0 || i >= W || j >= H) return false; if (cells[j * W + i] === v) return false; cells[j * W + i] = v; return true; };
  nav.ok = (i, j) => walkable(nav.get(i, j));
  nav.heightAt = (x, a) => { if (!heights) return 0; const [i, j] = nav.cellOf(x, a); if (i < 0 || j < 0 || i >= W || j >= H) return NaN; return heights[j * W + i]; };
  nav.commit = () => { c.rle = rleEncode(cells); return c; };   // 칠한 결과를 맵에 되돌려 씀
  // 두 칸 사이 직선이 막힘 없이 지나가나(브레젠험)
  nav.lineOk = (i0, j0, i1, j1) => {
    let dx = Math.abs(i1 - i0), dy = -Math.abs(j1 - j0), sx = i0 < i1 ? 1 : -1, sy = j0 < j1 ? 1 : -1, e = dx + dy, i = i0, j = j0;
    for (;;) { if (!nav.ok(i, j)) return false; if (i === i1 && j === j1) return true; const e2 = 2 * e;
      if (e2 >= dy) { e += dy; i += sx; } if (e2 <= dx) { e += dx; j += sy; } if (e2 >= dy && e2 <= dx && !(nav.ok(i - sx, j) && nav.ok(i, j - sy))) return false; }
  };
  // A* — 월드 좌표 두 점 → 월드 좌표 점 목록(시작 칸 · 끝 칸 중심 제외 없이 다듬은 꺾은선). 길이 없으면 null
  nav.findPath = (fx, fa, tx, ta, { maxNodes = 200000, smooth = true } = {}) => {
    let [si, sj] = nav.cellOf(fx, fa), [gi, gj] = nav.cellOf(tx, ta);
    if (!nav.ok(gi, gj)) { const q = nav.nearestOk(gi, gj); if (!q) return null; [gi, gj] = q; }
    if (!nav.ok(si, sj)) { const q = nav.nearestOk(si, sj); if (!q) return null; [si, sj] = q; }
    const g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
    const heap = []; const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const h = (i, j) => { const dx = Math.abs(i - gi), dy = Math.abs(j - gj); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy); };
    const s = sj * W + si, goal = gj * W + gi; g[s] = 0; push(s, h(si, sj)); let seen = 0;
    while (heap.length) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === goal) break; if (++seen > maxNodes) return null;
      const i = k % W, j = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (!nav.ok(ni, nj)) continue;
        if (di && dj && !(nav.ok(i + di, j) && nav.ok(i, j + dj))) continue;
        const nk = nj * W + ni, ng = g[k] + (di && dj ? 1.41421 : 1); if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + h(ni, nj)); }
      }
    }
    if (from[goal] < 0 && goal !== s) return null;
    const cellsPath = []; for (let k = goal; k >= 0; k = k === s ? -1 : from[k]) cellsPath.push([k % W, (k / W) | 0]); cellsPath.reverse();
    let pts = cellsPath;
    if (smooth && pts.length > 2) { const out = [pts[0]]; let a = 0; for (let b = 2; b < pts.length; b++) if (!nav.lineOk(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) { out.push(pts[b - 1]); a = b - 1; } out.push(pts[pts.length - 1]); pts = out; }
    return pts.map(([i, j]) => nav.center(i, j));
  };
  nav.nearestOk = (i, j, R = 40) => { for (let r = 1; r <= R; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if ((Math.abs(di) === r || Math.abs(dj) === r) && nav.ok(i + di, j + dj)) return [i + di, j + dj]; return null; };
  return nav;
}
