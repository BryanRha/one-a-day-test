// engine/2d/map — 통행 격자 굽기(내비 데이터가 없는 맵 → 메시에서 걷는 바닥 · 막힘을 계산)
// 원작 내비 메시가 없는 씬(캐릭터 생성 마당 등)이나 편집기로 놓은 소품 맵에서 '시험 플레이' 길찾기를 하려고 만든 것.
// 방법(Recast 를 아주 줄인 꼴):
//   1) 맵의 메시 삼각형을 CPU 에서 월드 좌표로(정적 배칭 조각은 이미 월드 · 인스턴스는 행렬 곱). 잎 · 풀 · 반투명 · 이펙트 · '그림자만' 물체는 뺌
//   2) 위를 보는 면(정점 법선 평균 y ≥ cos 경사) → 칸 가운데 높이를 '바닥 후보'로 · 나머지 면 → 표면을 촘촘히 찍어 칸마다 높이 칸(0.25m)에 '막힘' 표시
//   3) 시작점(등장 지점)에서 넓이 우선 탐색: 이웃 칸 바닥과 높이 차 ≤ 오를 높이, 바닥 위 (0.35 ~ 키) 사이에 막힘이 없으면 걷기
//   4) 요원 반지름만큼 가장자리 깎기 → map.collision 형식(1 걷기 · 0 막힘 · 높이 0.1m 정수 RLE) — 원작 내비 격자와 같은 꼴이라 map_nav 가 그대로 씀
import { objectMatrix, rleEncode } from './map_format.js';

const SKIP = new Set(['leaf', 'grass', 'alpha', 'fx', 'decal', 'sprite', 'water', 'flag']);
export function bakeNav(map, packs = {}, opt = {}) {
  const cell = opt.cell || 0.5, agentH = opt.height || 1.8, climb = opt.climb ?? 0.45, slope = Math.cos((opt.slope ?? 45) * Math.PI / 180), radius = opt.radius ?? 1;
  const b = map.bounds; const x0 = Math.floor(b.min[0]), z0 = Math.floor(b.min[2]);
  const W = Math.ceil((b.max[0] - x0) / cell) + 1, H = Math.ceil((b.max[2] - z0) / cell) + 1, N = W * H;
  const y0 = b.min[1] - 1, BIN = 0.25, NB = Math.min(256, Math.ceil((b.max[1] - y0 + 3) / BIN)), WORDS = Math.ceil(NB / 32);
  const block = new Uint32Array(N * WORDS);
  const floors = new Float32Array(N * 4).fill(NaN);   /* 칸마다 바닥 높이 최대 4개 */
  const t0 = performance.now(); let tris = 0, walkTris = 0;
  const mark = (i, j, y) => { if (i < 0 || j < 0 || i >= W || j >= H) return; const k = Math.floor((y - y0) / BIN); if (k < 0 || k >= NB) return; block[(j * W + i) * WORDS + (k >> 5)] |= 1 << (k & 31); };
  const addFloor = (i, j, y) => { if (i < 0 || j < 0 || i >= W || j >= H) return; const o = (j * W + i) * 4;
    for (let s = 0; s < 4; s++) { const v = floors[o + s]; if (Number.isNaN(v)) { floors[o + s] = y; return; } if (Math.abs(v - y) < 0.15) { if (y > v) floors[o + s] = y; return; } }
    let lo = 0; for (let s = 1; s < 4; s++) if (floors[o + s] < floors[o + lo]) lo = s; if (y > floors[o + lo]) floors[o + lo] = y; };
  const A = [0, 0, 0], Bv = [0, 0, 0], C = [0, 0, 0];
  function tri(a, bb, c, ny) {
    tris++;
    if (ny >= slope) {
      walkTris++;
      const minx = Math.min(a[0], bb[0], c[0]), maxx = Math.max(a[0], bb[0], c[0]), minz = Math.min(a[2], bb[2], c[2]), maxz = Math.max(a[2], bb[2], c[2]);
      const i0 = Math.max(0, Math.floor((minx - x0) / cell)), i1 = Math.min(W - 1, Math.floor((maxx - x0) / cell)), j0 = Math.max(0, Math.floor((minz - z0) / cell)), j1 = Math.min(H - 1, Math.floor((maxz - z0) / cell));
      const d = (bb[2] - c[2]) * (a[0] - c[0]) + (c[0] - bb[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) return;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) * cell, pz = z0 + (j + 0.5) * cell;
        const l1 = ((bb[2] - c[2]) * (px - c[0]) + (c[0] - bb[0]) * (pz - c[2])) / d, l2 = ((c[2] - a[2]) * (px - c[0]) + (a[0] - c[0]) * (pz - c[2])) / d, l3 = 1 - l1 - l2;
        if (l1 < -0.02 || l2 < -0.02 || l3 < -0.02) continue;
        const y = l1 * a[1] + l2 * bb[1] + l3 * c[1]; addFloor(i, j, y); mark(i, j, y);
      }
    } else {
      /* 벽 · 옆면: 표면을 칸 크기 절반 간격으로 찍어 막힘 표시 */
      const e1 = Math.hypot(bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]), e2 = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      const n1 = Math.min(200, Math.ceil(e1 / (cell * 0.5))), n2 = Math.min(200, Math.ceil(e2 / (cell * 0.5)));
      for (let u = 0; u <= n1; u++) for (let v = 0; v <= n2 - Math.floor(u * n2 / Math.max(1, n1)); v++) {
        const s = u / Math.max(1, n1), t = v / Math.max(1, n2); if (s + t > 1.0001) continue;
        const x = a[0] + (bb[0] - a[0]) * s + (c[0] - a[0]) * t, y = a[1] + (bb[1] - a[1]) * s + (c[1] - a[1]) * t, z = a[2] + (bb[2] - a[2]) * s + (c[2] - a[2]) * t;
        mark(Math.floor((x - x0) / cell), Math.floor((z - z0) / cell), y);
      }
    }
  }
  for (const o of map.objects) {
    if (o.hidden || o.kind !== 'mesh' || o.shadow === 'only') continue;
    const pack = o.pack ? packs[o.pack] : null; if (o.pack && !pack) continue;
    const pal = pack ? pack.palette : map.palette; const m = pal.meshes[o.mesh]; const bin = pack ? pack._bin : map._bin; if (!m || !bin || !m.attr.pos) continue;
    const P = new Float32Array(bin, m.off + m.attr.pos[0], m.nv * 3); const Nr = m.attr.nrm ? new Float32Array(bin, m.off + m.attr.nrm[0], m.nv * 3) : null;
    const IA = m.idx === 'u32' ? Uint32Array : Uint16Array;
    const world = !!(o.sub && !o.m); const M = world ? null : objectMatrix(o);
    const subs = world ? Array.from({ length: o.sub[1] }, (_, s) => o.sub[0] + s) : m.sub.map((_, s) => s);
    subs.forEach((si, n) => {
      const mid = o.mats[Math.min(world ? n : si, o.mats.length - 1)]; const mt = pal.mats[mid]; if (!mt || SKIP.has(mt.kind)) return;
      const [off, cnt] = m.sub[si]; const I = new IA(bin, m.off + off, cnt);
      for (let k = 0; k + 2 < cnt; k += 3) {
        const v = [I[k], I[k + 1], I[k + 2]]; const out = [A, Bv, C]; let ny = 0;
        for (let q = 0; q < 3; q++) { const p = v[q] * 3; const X = P[p], Y = P[p + 1], Z = P[p + 2]; const T = out[q];
          if (M) { T[0] = M[0] * X + M[4] * Y + M[8] * Z + M[12]; T[1] = M[1] * X + M[5] * Y + M[9] * Z + M[13]; T[2] = M[2] * X + M[6] * Y + M[10] * Z + M[14]; } else { T[0] = X; T[1] = Y; T[2] = Z; }
          if (Nr) { const nx = Nr[p], nyy = Nr[p + 1], nz = Nr[p + 2]; if (M) { const wx = M[0] * nx + M[4] * nyy + M[8] * nz, wy = M[1] * nx + M[5] * nyy + M[9] * nz, wz = M[2] * nx + M[6] * nyy + M[10] * nz; ny += wy / (Math.hypot(wx, wy, wz) || 1); } else ny += nyy; } }
        if (!Nr) { const ux = Bv[0] - A[0], uy = Bv[1] - A[1], uz = Bv[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2]; const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx; ny = 3 * Math.abs(cy) / (Math.hypot(cx, cy, cz) || 1); }
        tri(A, Bv, C, ny / 3);
      }
    });
  }
  /* 바닥 위가 비었나(키 높이 안에 막힘 없음) */
  const clear = (k, y) => { const a = Math.floor((y + 0.35 - y0) / BIN), z = Math.min(NB - 1, Math.floor((y + agentH - y0) / BIN)); for (let q = Math.max(0, a); q <= z; q++) if (block[k * WORDS + (q >> 5)] & (1 << (q & 31))) return false; return true; };
  /* 넓이 우선 탐색(시작 = 등장 지점 또는 가운데) */
  const sp = opt.seed || (map.events.find((e) => e.kind === 'spawn') || {}).pos || [(b.min[0] + b.max[0]) / 2, b.max[1], (b.min[2] + b.max[2]) / 2];
  const hgt = new Float32Array(N).fill(NaN); const walk = new Uint8Array(N);
  const pickFloor = (k, ref) => { let best = NaN, bd = Infinity; for (let s = 0; s < 4; s++) { const v = floors[k * 4 + s]; if (Number.isNaN(v)) continue; const d = Math.abs(v - ref); if (d < bd && clear(k, v)) { bd = d; best = v; } } return [best, bd]; };
  let si = Math.floor((sp[0] - x0) / cell), sj = Math.floor((sp[2] - z0) / cell); let start = -1;
  for (let r = 0; r < 20 && start < 0; r++) for (let dj = -r; dj <= r && start < 0; dj++) for (let di = -r; di <= r && start < 0; di++) { const i = si + di, j = sj + dj; if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = j * W + i; const [f, d] = pickFloor(k, sp[1]); if (!Number.isNaN(f) && d < 3) { start = k; hgt[k] = f; } }
  if (start < 0) return null;
  const Q = new Int32Array(N); let qh = 0, qt = 0; Q[qt++] = start; walk[start] = 1;
  while (qh < qt) {
    const k = Q[qh++]; const i = k % W, j = (k / W) | 0; const h = hgt[k];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= W || c >= H) continue; const n = c * W + a; if (walk[n]) continue;
      const [f, d] = pickFloor(n, h); if (Number.isNaN(f) || d > climb) continue;
      walk[n] = 1; hgt[n] = f; Q[qt++] = n;
    }
  }
  /* 요원 반지름(칸 수)만큼 가장자리 깎기 */
  let cur = walk;
  for (let r = 0; r < radius; r++) { const nx = cur.slice(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (!cur[k]) continue;
    if (i === 0 || j === 0 || i === W - 1 || j === H - 1 || !cur[k - 1] || !cur[k + 1] || !cur[k - W] || !cur[k + W]) nx[k] = 0; } cur = nx; }
  const hq = new Int16Array(N); for (let k = 0; k < N; k++) hq[k] = Number.isNaN(hgt[k]) ? -32768 : Math.round(hgt[k] * 10);
  const heightRle = []; { let k = 0; while (k < N) { let e = k; while (e < N && hq[e] === hq[k]) e++; heightRle.push(hq[k], e - k); k = e; } }
  let nw = 0; for (let k = 0; k < N; k++) nw += cur[k];
  return { source: 'bake', x0, z0, cell, w: W, h: H, heightScale: 0.1, rle: rleEncode(cur), heightRle, value: '1=걷기',
    bake: { tris, walkTris, walkCells: nw, ms: Math.round(performance.now() - t0), agent: { height: agentH, climb, slope: opt.slope ?? 45, radius: radius * cell } } };
}
