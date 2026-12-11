/* 공용 격자 길찾기 — 적(조사 · 추적 · 덮치기 · 복귀) · 봇 · room_check 가 같이 씀
   격자 칸 가운데에 반지름 clr 원을 놓아 가림막 · 벽과 겹치면 막힘. 8방향(대각은 양옆이 다 열렸을 때만) */
import { circleHitsRects, clearLine } from './geom.js?v=28aad55267';

export function makeGrid(room, cell, clr) {
  const cols = Math.ceil(room.W / cell), rows = Math.ceil(room.H / cell);
  const free = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i + 0.5) * cell, y = (j + 0.5) * cell;
    const ok = x >= clr && x <= room.W - clr && y >= clr && y <= room.H - clr && !circleHitsRects(x, y, clr, room.occ);
    free[j * cols + i] = ok ? 1 : 0;
  }
  const G = {
    cell, clr, cols, rows, free, room,
    idx: (x, y) => { const i = Math.floor(x / cell), j = Math.floor(y / cell); return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : j * cols + i; },
    cx: (k) => ((k % cols) + 0.5) * cell,
    cy: (k) => (Math.floor(k / cols) + 0.5) * cell,
    isFree: (k) => k >= 0 && free[k] === 1,
    /** 가장 가까운 열린 칸(반경 maxR 안) */
    nearest(x, y, maxR = 400) {
      const k0 = G.idx(x, y);
      if (G.isFree(k0)) return k0;
      let best = -1, bd = 1e9;
      const r = Math.ceil(maxR / cell), i0 = Math.floor(x / cell), j0 = Math.floor(y / cell);
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const k = j * cols + i; if (!free[k]) continue;
        const d = (G.cx(k) - x) ** 2 + (G.cy(k) - y) ** 2; if (d < bd) { bd = d; best = k; }
      }
      return best;
    },
  };
  return G;
}

const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/** 한 점에서 모든 칸까지 길 거리(세계 u) — Dijkstra. block(k) 가 참인 칸은 못 지남 */
export function distField(G, x, y, block = null) {
  const N = G.cols * G.rows, D = new Float64Array(N).fill(Infinity);
  const s = G.nearest(x, y); if (s < 0) return D;
  D[s] = 0;
  const heap = new MinHeap(); heap.push(s, 0);
  while (heap.size) {
    const [k, d] = heap.pop(); if (d > D[k]) continue;
    const i = k % G.cols, j = (k - i) / G.cols;
    for (const [di, dj, c] of NB) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= G.cols || nj >= G.rows) continue;
      const nk = nj * G.cols + ni; if (!G.free[nk] || (block && block(nk))) continue;
      if (di && dj && (!G.free[j * G.cols + ni] || !G.free[nj * G.cols + i])) continue;
      const nd = d + c * G.cell; if (nd < D[nk]) { D[nk] = nd; heap.push(nk, nd); }
    }
  }
  return D;
}

/** A* — cost(k) 는 칸마다 더하는 값(세계 u · 없으면 0). 길이 없으면 null. 돌려주는 길은 세계 좌표 점(줄인 것) */
export function findPath(G, sx, sy, tx, ty, cost = null, maxIter = 6000) {
  const s = G.nearest(sx, sy), t = G.nearest(tx, ty);
  if (s < 0 || t < 0) return null;
  if (s === t) return [circleHitsRects(tx, ty, G.clr, G.room.occ) ? { x: G.cx(t), y: G.cy(t) } : { x: tx, y: ty }];
  const N = G.cols * G.rows, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1);
  const hx = G.cx(t), hy = G.cy(t);
  g[s] = 0;
  const heap = new MinHeap(); heap.push(s, Math.hypot(G.cx(s) - hx, G.cy(s) - hy));
  let it = 0;
  while (heap.size && it++ < maxIter) {
    const [k] = heap.pop();
    if (k === t) break;
    const i = k % G.cols, j = (k - i) / G.cols;
    for (const [di, dj, c] of NB) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= G.cols || nj >= G.rows) continue;
      const nk = nj * G.cols + ni; if (!G.free[nk]) continue;
      if (di && dj && (!G.free[j * G.cols + ni] || !G.free[nj * G.cols + i])) continue;
      const ng = g[k] + c * G.cell + (cost ? cost(nk) : 0);
      if (ng < g[nk]) { g[nk] = ng; from[nk] = k; heap.push(nk, ng + Math.hypot(G.cx(nk) - hx, G.cy(nk) - hy)); }
    }
  }
  if (from[t] < 0) return null;
  const cells = [];
  for (let k = t; k !== s && k >= 0; k = from[k]) cells.push(k);
  cells.reverse();
  /* 줄이기: 앞 점에서 가림막 없이 바로 보이면 건너뜀(몸 반지름만큼은 격자가 이미 지킴 — 선은 넓혀서 검사) */
  const pts = cells.map((k) => ({ x: G.cx(k), y: G.cy(k) }));
  /* 마지막 점: 목표가 몸 반지름만큼 비어 있을 때만 그 자리, 아니면 그 칸 가운데 */
  if (!circleHitsRects(tx, ty, G.clr, G.room.occ) && tx >= G.clr && ty >= G.clr && tx <= G.room.W - G.clr && ty <= G.room.H - G.clr) pts[pts.length - 1] = { x: tx, y: ty };
  return smooth(G, { x: sx, y: sy }, pts);
}

function smooth(G, start, pts) {
  const out = []; let cur = start, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !wideClear(G, cur, pts[j])) j--;
    out.push(pts[j]); cur = pts[j]; i = j + 1;
  }
  return out;
}
/** 몸 반지름만큼 넓힌 선(가운데 + 양옆 두 줄)이 가림막을 안 지나나 */
export function wideClear(G, a, b) {
  const occ = G.room.occ, r = G.clr * 0.9, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * r, ny = dx / L * r;
  if (!(clearLine(a.x, a.y, b.x, b.y, occ) && clearLine(a.x + nx, a.y + ny, b.x + nx, b.y + ny, occ) && clearLine(a.x - nx, a.y - ny, b.x - nx, b.y - ny, occ))) return false;
  /* 선 세 줄 사이로 모서리가 파고드는 것까지 막음: 몸 원을 짧은 간격으로 놓아 봄 */
  const n = Math.ceil(L / (G.cell * 0.25));
  for (let i = 1; i < n; i++) { const t = i / n; if (circleHitsRects(a.x + dx * t, a.y + dy * t, r, occ)) return false; }
  return true;
}

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) {
    const K = this.k, V = this.v; K.push(k); V.push(v);
    let i = K.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (V[p] <= V[i]) break; [K[p], K[i]] = [K[i], K[p]]; [V[p], V[i]] = [V[i], V[p]]; i = p; }
  }
  pop() {
    const K = this.k, V = this.v, top = [K[0], V[0]], lk = K.pop(), lv = V.pop();
    if (K.length) {
      K[0] = lk; V[0] = lv; let i = 0;
      for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < K.length && V[l] < V[m]) m = l; if (r < K.length && V[r] < V[m]) m = r; if (m === i) break; [K[m], K[i]] = [K[i], K[m]]; [V[m], V[i]] = [V[i], V[m]]; i = m; }
    }
    return top;
  }
}
