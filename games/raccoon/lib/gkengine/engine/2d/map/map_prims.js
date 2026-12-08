// engine/2d/map — 코드로 만드는 맵(상자 · 바닥) (2026-12-08)
// 원작 메시 묶음(meshes.bin) 없이 게임 데이터(방 사각형 · 가구 높이)만으로 맵 v1 을 만든다 — 너구리 방처럼 '위에서 본 사각형 + 높이'인 게임용.
// 만든 맵은 R.render 에 그대로 넣는다(점광원 · 스포트 · 그림자 · 후처리 모두 같은 길). 바이너리는 map._bin 에 메모리로만(저장하려면 serializeMap + bin 을 따로)
//   const map = boxMap({ size: [9.6, 16], floor: { mat: 'room' }, boxes: [{ min: [x0, 0, z0], max: [x1, h, z1], mat: 'room' }], mats: { room: { kind: 'lit', tex: 'canvas:room', uv: 'xz' } } });
//   R.setTexture('canvas:room', 구운캔버스) — 바닥 · 상자 윗면이 같은 그림을 위에서 붙인 것처럼(uv 'xz' = 월드 x · z 로 그림 좌표)
// 상자마다 서브메시 하나 → 그리기는 재질 · 칸마다 한 번으로 묶이고(정적 배칭 길), 빛 막는 상자(R.casterBoxes)는 상자마다 따로 잡힌다
import { createMap } from './map_format.js';

/* 상자들 → 한 메시(위 · 옆 4면 · 바닥면 없음). uvOf(x, y, z, 법선) → [u, v] */
function boxVerts(boxes, uvOf, col) {
  const P = [], N = [], U = [], C = [], subs = []; let I = [];
  const quad = (a, b, c, d, n, cl) => { const i0 = P.length / 3; for (const v of [a, b, c, d]) { P.push(...v); N.push(...n); U.push(...uvOf(v[0], v[1], v[2], n)); C.push(...cl); } I.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); };   /* 맵 렌더러는 유니티처럼 시계 방향이 앞면(gl.frontFace CW) — 뒤면이면 법선이 뒤집혀 빛을 못 받음 */
  for (const b of boxes) {
    const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max; const cl = b.color || col || [1, 1, 1, 1]; const s0 = I.length;
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], cl);
    if (y1 > y0 + 1e-6 && !b.flat) {
      quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], cl);
      quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [0, 0, 1], cl);
      quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0], cl);
      quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], cl);
    }
    subs.push([s0, I.length - s0]);
  }
  return { P, N, U, C, I, subs };
}
/* 여러 메시 → 한 ArrayBuffer(맵 v1 palette.meshes 꼴: off · len · nv · attr · sub · idx · bmin · bmax) */
function packMeshes(list) {
  let size = 0; const lay = [];
  for (const m of list) { const nv = m.P.length / 3, big = nv > 65535; const a = { pos: 0 }; let o = nv * 12; a.nrm = o; o += nv * 12; a.uv0 = o; o += nv * 8; a.col = o; o += nv * 16; const io = o; o += m.I.length * (big ? 4 : 2); o = (o + 3) & ~3;
    lay.push({ m, nv, big, a, io, len: o, off: size }); size += o; }
  const buf = new ArrayBuffer(size); const out = {};
  for (const L of lay) { const { m, nv } = L, base = L.off;
    new Float32Array(buf, base + L.a.pos, nv * 3).set(m.P); new Float32Array(buf, base + L.a.nrm, nv * 3).set(m.N); new Float32Array(buf, base + L.a.uv0, nv * 2).set(m.U); new Float32Array(buf, base + L.a.col, nv * 4).set(m.C);
    (L.big ? new Uint32Array(buf, base + L.io, m.I.length) : new Uint16Array(buf, base + L.io, m.I.length)).set(m.I);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.P.length; i++) { const c = i % 3; if (m.P[i] < lo[c]) lo[c] = m.P[i]; if (m.P[i] > hi[c]) hi[c] = m.P[i]; }
    out[m.id] = { off: base, len: L.len, nv, attr: { pos: [L.a.pos, 3], nrm: [L.a.nrm, 3], uv0: [L.a.uv0, 2], col: [L.a.col, 4] }, idx: L.big ? 'u32' : 'u16',
      sub: m.subs.map(([s, n]) => [L.io + s * (L.big ? 4 : 2), n]), bmin: lo, bmax: hi }; }
  return { buf, meshes: out };
}

/**
 * 사각형 방 맵 만들기.
 * @param o.size [가로 x, 세로 z] (m) · o.view 'top'|'oblique' · o.ppu
 * @param o.floor { mat, y?: 0 } 바닥 판(그림자를 받기만 · 안 드리움)
 * @param o.boxes [{ id?, min: [x,y,z], max: [x,y,z], mat, color?, shadow?: 'off'|'only' }] 가구 · 벽
 * @param o.mats { id: { kind: 'lit'|'unlit', tex?, color?, uv?: 'xz' | [축척] } } — uv 'xz' = 바닥 그림 좌표(0~1 = 방 전체)
 * @param o.env · o.lights 맵 v1 그대로(밤 조명 등)
 */
export function boxMap(o) {
  const [W, D] = o.size; const map = createMap({ name: o.name || 'boxmap', view: o.view || 'top', cols: Math.ceil(W), rows: Math.ceil(D), cell: 1, ppu: o.ppu || 32 });
  map.bounds = { min: [0, 0, 0], max: [W, o.height || 3, D] };
  const uvXZ = (x, y, z) => [x / W, z / D];   /* 텍스처는 올릴 때 위아래가 뒤집힘(FLIP_Y) → v = z/D 가 그림 아래 = 화면 아래(z 작은 쪽) */
  const mats = {}; for (const [k, m] of Object.entries(o.mats || {})) mats[k] = { kind: 'lit', cull: 'none', ...m };
  const fm = (o.floor && o.floor.mat) || Object.keys(mats)[0];
  const floor = { id: 'floor', ...boxVerts([{ min: [0, (o.floor && o.floor.y) || 0, 0], max: [W, (o.floor && o.floor.y) || 0, D], flat: true }], uvXZ) };
  const boxes = o.boxes || [];
  const props = { id: 'props', ...boxVerts(boxes, uvXZ) };
  const pk = packMeshes(boxes.length ? [floor, props] : [floor]);
  map.palette.mats = mats; map.palette.meshes = pk.meshes; map._bin = pk.buf; map._base = '';
  map.objects = [{ id: 'floor', kind: 'mesh', mesh: 'floor', mats: [fm], sub: [0, 1], m: null, shadow: 'off' }];
  if (boxes.length) {
    /* 그림자 설정이 다른 상자는 물체를 나눠야 함(물체 단위 설정) — 같은 설정끼리 서브메시 구간으로 */
    let i = 0; while (i < boxes.length) { const sh = boxes[i].shadow || ''; let j = i; while (j < boxes.length && (boxes[j].shadow || '') === sh) j++;
      map.objects.push({ id: 'props' + i, kind: 'mesh', mesh: 'props', mats: boxes.slice(i, j).map((b) => b.mat || fm), sub: [i, j - i], m: null, ...(sh ? { shadow: sh } : {}) }); i = j; }
  }
  if (o.env) map.env = { ...map.env, ...o.env };
  if (o.lights) map.lights = o.lights;
  map.collision = null;
  return map;
}
